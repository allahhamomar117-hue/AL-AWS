begin;

create table if not exists public.product_stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  product_id text not null,
  quantity numeric(14, 3) not null,
  notes text,
  created_at timestamptz not null default now()
);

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
  );

create or replace function public.record_product_stock_adjustment(
  p_company_id uuid,
  p_product_id text,
  p_new_stock numeric,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  previous_stock numeric;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (
      select 1 from public.companies c
      where c.id = p_company_id and c.is_demo
    )
  then
    raise exception 'غير مصرح بتعديل مخزون المنتج لهذه الشركة.';
  end if;

  if p_new_stock is null or p_new_stock < 0 then
    raise exception 'رصيد المنتج يجب ألا يكون سالباً.';
  end if;

  select p.stock
    into previous_stock
    from public.products p
    where p.company_id = p_company_id
      and p.id::text = p_product_id
    for update;

  if not found then
    raise exception 'المنتج غير موجود في مخزون الشركة.';
  end if;

  update public.products
    set stock = p_new_stock
    where company_id = p_company_id
      and id::text = p_product_id;

  if p_new_stock <> previous_stock then
    insert into public.product_stock_adjustments (
      company_id, product_id, quantity, notes
    ) values (
      p_company_id,
      p_product_id,
      p_new_stock - previous_stock,
      nullif(trim(p_notes), '')
    );
  end if;
end;
$$;

revoke all on function public.record_product_stock_adjustment(uuid, text, numeric, text)
  from public;
grant execute on function public.record_product_stock_adjustment(uuid, text, numeric, text)
  to authenticated;

commit;
