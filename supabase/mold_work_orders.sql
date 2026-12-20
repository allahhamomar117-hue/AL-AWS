begin;

create table if not exists public.mold_work_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  work_type text not null
    check (work_type in ('manufacturing', 'maintenance', 'modification')),
  customer_name text not null,
  mold_name text not null,
  invoice_date date not null default current_date,
  items jsonb not null
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  total_amount numeric(14, 2) not null check (total_amount >= 0),
  created_at timestamptz not null default now(),
  unique (id, company_id)
);

create index if not exists mold_work_orders_company_date_idx
  on public.mold_work_orders(company_id, invoice_date desc, created_at desc);

alter table public.mold_work_orders enable row level security;

drop policy if exists mold_work_orders_tenant_select on public.mold_work_orders;
create policy mold_work_orders_tenant_select
  on public.mold_work_orders for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );

drop policy if exists mold_work_orders_tenant_insert on public.mold_work_orders;
create policy mold_work_orders_tenant_insert
  on public.mold_work_orders for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );

drop policy if exists mold_work_orders_demo_public_select on public.mold_work_orders;
create policy mold_work_orders_demo_public_select
  on public.mold_work_orders for select to anon
  using (company_id = public.get_demo_company_id());

commit;