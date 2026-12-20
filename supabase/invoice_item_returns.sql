begin;

create table if not exists public.invoice_item_returns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  invoice_item_id text not null,
  product_id text,
  quantity numeric(14, 3) not null check (quantity > 0),
  amount numeric(14, 2) not null check (amount >= 0),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists invoice_item_returns_invoice_idx
  on public.invoice_item_returns(company_id, invoice_id, created_at);

alter table public.invoice_item_returns enable row level security;

drop policy if exists invoice_item_returns_tenant_select
  on public.invoice_item_returns;
create policy invoice_item_returns_tenant_select
  on public.invoice_item_returns for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
  );

create or replace function public.process_invoice_item_return(
  p_company_id uuid,
  p_invoice_id uuid,
  p_items jsonb,
  p_note text default null,
  p_return_title text default 'Invoice return'
)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invoice_row public.invoices%rowtype;
  item_entry jsonb;
  item_id text;
  return_quantity numeric;
  sold_quantity numeric;
  unit_price numeric;
  product_key text;
  product_stock numeric;
  prior_quantity numeric;
  gross_total numeric;
  prior_return_total numeric;
  original_invoice_total numeric;
  return_ratio numeric;
  item_return_amount numeric;
  total_return_amount numeric := 0;
  customer_key uuid;
  invoice_label text;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (
      select 1 from public.companies c
      where c.id = p_company_id and c.is_demo
    )
  then
    raise exception 'غير مصرح بتسجيل مرتجع لهذه الشركة.';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array'
    or jsonb_array_length(p_items) = 0
  then
    raise exception 'حدد صنفاً واحداً على الأقل للإرجاع.';
  end if;

  select * into invoice_row
    from public.invoices i
    where i.id = p_invoice_id and i.company_id = p_company_id
    for update;
  if not found then
    raise exception 'الفاتورة غير موجودة.';
  end if;

  select coalesce(sum(ii.item_quantity * ii.item_price), 0)
    into gross_total
    from public.invoice_items ii
    where ii.invoice_id = p_invoice_id and ii.company_id = p_company_id;

  if gross_total = 0 then
    gross_total := coalesce(invoice_row.item_quantity, 0)
      * coalesce(invoice_row.item_price, 0);
  end if;
  if gross_total <= 0 then
    raise exception 'تعذر حساب قيمة أصناف الفاتورة.';
  end if;

  select coalesce(sum(r.amount), 0)
    into prior_return_total
    from public.invoice_item_returns r
    where r.invoice_id = p_invoice_id and r.company_id = p_company_id;

  original_invoice_total := coalesce(invoice_row.amount, 0) + prior_return_total;
  return_ratio := greatest(0, original_invoice_total) / gross_total;
  invoice_label := coalesce(nullif(trim(p_return_title), ''), 'Invoice return');

  for item_entry in select value from jsonb_array_elements(p_items)
  loop
    item_id := nullif(item_entry ->> 'item_id', '');
    return_quantity := (item_entry ->> 'quantity')::numeric;
    if item_id is null or return_quantity is null or return_quantity <= 0 then
      raise exception 'بيانات الصنف أو الكمية غير صالحة.';
    end if;

    if exists (
      select 1 from public.invoice_items ii
      where ii.invoice_id = p_invoice_id and ii.company_id = p_company_id
    ) then
      select ii.item_quantity, ii.item_price, ii.product_id::text
        into sold_quantity, unit_price, product_key
        from public.invoice_items ii
        where ii.id::text = item_id
          and ii.invoice_id = p_invoice_id
          and ii.company_id = p_company_id
        for update;
      if not found then
        raise exception 'أحد أصناف الفاتورة غير موجود.';
      end if;
    elsif item_id = '1' or item_id = 'legacy' then
      sold_quantity := coalesce(invoice_row.item_quantity, 0);
      unit_price := coalesce(invoice_row.item_price, 0);
      product_key := null;
    else
      raise exception 'أحد أصناف الفاتورة غير موجود.';
    end if;

    select coalesce(sum(r.quantity), 0)
      into prior_quantity
      from public.invoice_item_returns r
      where r.invoice_id = p_invoice_id
        and r.company_id = p_company_id
        and r.invoice_item_id = item_id;

    if return_quantity + prior_quantity > sold_quantity then
      raise exception 'الكمية المرجعة تتجاوز الكمية المباعة للصنف.';
    end if;

    item_return_amount := round(return_quantity * unit_price * return_ratio, 2);
    insert into public.invoice_item_returns (
      company_id, invoice_id, invoice_item_id, product_id,
      quantity, amount, note
    ) values (
      p_company_id, p_invoice_id, item_id, product_key,
      return_quantity, item_return_amount, nullif(trim(p_note), '')
    );
    total_return_amount := total_return_amount + item_return_amount;

    if product_key is not null then
      update public.products p
        set stock = coalesce(p.stock, 0) + return_quantity
        where p.company_id = p_company_id and p.id::text = product_key
        returning p.stock into product_stock;
      if not found then
        raise exception 'المنتج المرتجع غير موجود في مخزون الشركة.';
      end if;

      insert into public.product_stock_adjustments (
        company_id, product_id, quantity, notes
      ) values (
        p_company_id,
        product_key,
        return_quantity,
        'مرتجع فاتورة ' || coalesce(invoice_row.invoice_number::text, p_invoice_id::text)
      );
    end if;
  end loop;

  update public.invoices
    set amount = greatest(0, coalesce(amount, 0) - total_return_amount)
    where id = p_invoice_id and company_id = p_company_id;

  select ct.customer_id into customer_key
    from public.customer_transactions ct
    where ct.company_id = p_company_id
      and ct.linked_invoice_id = p_invoice_id
      and ct.type = 'purchase'
    order by ct.date asc
    limit 1
    for update;

  if customer_key is not null then
    update public.customers
      set balance = coalesce(balance, 0) - total_return_amount
      where id = customer_key and company_id = p_company_id;

    insert into public.customer_transactions (
      company_id, customer_id, type, title, amount, date, status,
      linked_invoice_id, paid_amount
    ) values (
      p_company_id, customer_key, 'purchase', invoice_label,
      -total_return_amount, current_date, 'completed', p_invoice_id, 0
    );
  end if;

  return total_return_amount;
end;
$$;

revoke all on function public.process_invoice_item_return(uuid, uuid, jsonb, text, text)
  from public;
grant execute on function public.process_invoice_item_return(uuid, uuid, jsonb, text, text)
  to authenticated;

commit;