begin;

create table if not exists public.product_stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  product_id text not null,
  quantity numeric(14, 3) not null,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.product_stock_adjustments
  add column if not exists invoice_item_id text;

grant select on public.product_stock_adjustments to authenticated;

create index if not exists product_stock_adjustments_product_date_idx
  on public.product_stock_adjustments(company_id, product_id, created_at desc);

alter table public.product_stock_adjustments enable row level security;

drop policy if exists product_stock_adjustments_tenant_select
  on public.product_stock_adjustments;
create policy product_stock_adjustments_tenant_select
  on public.product_stock_adjustments for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );

create or replace function public.record_product_stock_adjustment(
  p_company_id uuid,
  p_product_id text,
  p_new_stock numeric,
  p_notes text,
  p_delta numeric,
  p_invoice_item_id text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  previous_stock numeric;
  next_stock numeric;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or public.is_my_company_active() is not true
    or coalesce(public.get_my_role(), '') not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (
      select 1 from public.companies c
      where c.id = p_company_id and c.is_demo
    )
  then
    raise exception 'غير مصرح بتعديل مخزون المنتج لهذه الشركة.';
  end if;

  if num_nonnulls(p_new_stock, p_delta) <> 1 or p_delta = 0 then
    raise exception 'يجب تحديد رصيد أو كمية حركة صالحة.';
  end if;

  select coalesce(p.stock, 0)
    into previous_stock
    from public.products p
    where p.company_id = p_company_id
      and p.id::text = p_product_id
    for update;

  if not found then
    raise exception 'المنتج غير موجود في مخزون الشركة.';
  end if;

  next_stock := coalesce(p_new_stock, previous_stock + p_delta);
  if next_stock < 0 or next_stock <> trunc(next_stock) then
    raise exception 'رصيد المنتج يجب أن يكون عدداً صحيحاً غير سالب.';
  end if;

  update public.products
    set stock = next_stock
    where company_id = p_company_id
      and id::text = p_product_id;

  if next_stock <> previous_stock then
    insert into public.product_stock_adjustments (
      company_id, product_id, invoice_item_id, quantity, notes
    ) values (
      p_company_id,
      p_product_id,
      p_invoice_item_id,
      next_stock - previous_stock,
      nullif(trim(p_notes), '')
    );
  end if;
end;
$$;

revoke all on function public.record_product_stock_adjustment(uuid, text, numeric, text, numeric, text)
  from public;
grant execute on function public.record_product_stock_adjustment(uuid, text, numeric, text, numeric, text)
  to authenticated;

-- Keep absolute stock edits and older clients compatible.
create or replace function public.record_product_stock_adjustment(
  p_company_id uuid, p_product_id text, p_new_stock numeric, p_notes text default null
)
returns void language sql
set search_path = public, pg_temp
as $$
  select public.record_product_stock_adjustment(
    p_company_id, p_product_id, p_new_stock, p_notes, null, null
  );
$$;

revoke all on function public.record_product_stock_adjustment(uuid, text, numeric, text)
  from public;
grant execute on function public.record_product_stock_adjustment(uuid, text, numeric, text)
  to authenticated;

notify pgrst, 'reload schema';
commit;
