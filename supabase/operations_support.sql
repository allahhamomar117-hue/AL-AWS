-- Run after multi_tenant_upgrade.sql and the feature migrations in supabase/.
-- Adds employee tables and optional warehouse audit records; safe to rerun.
begin;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  full_name text not null,
  phone text,
  base_salary numeric(14, 2) not null default 0 check (base_salary >= 0),
  hire_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists employees_id_company_unique_idx
  on public.employees(id, company_id);

create table if not exists public.employee_transactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employee_id uuid not null,
  type text not null check (type in ('salary', 'advance', 'repayment', 'bonus', 'deduction')),
  amount numeric(14, 2) not null check (amount > 0),
  transaction_date date not null default current_date,
  note text,
  created_at timestamptz not null default now(),
  constraint employee_transactions_employee_company_fkey
    foreign key (employee_id, company_id)
    references public.employees(id, company_id) on delete cascade
);

create index if not exists employees_company_name_idx
  on public.employees(company_id, full_name);
create index if not exists employee_transactions_company_date_idx
  on public.employee_transactions(company_id, created_at desc);
create index if not exists employee_transactions_employee_date_idx
  on public.employee_transactions(company_id, employee_id, transaction_date desc);

alter table public.employees enable row level security;
alter table public.employee_transactions enable row level security;

drop policy if exists employees_tenant_select on public.employees;
create policy employees_tenant_select
  on public.employees for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists employees_tenant_insert on public.employees;
create policy employees_tenant_insert
  on public.employees for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  );
drop policy if exists employees_tenant_update on public.employees;
create policy employees_tenant_update
  on public.employees for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  );
drop policy if exists employees_tenant_delete on public.employees;
create policy employees_tenant_delete
  on public.employees for delete to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  );
drop policy if exists employees_demo_select on public.employees;
create policy employees_demo_select
  on public.employees for select to anon
  using (company_id = public.get_demo_company_id());

drop policy if exists employee_transactions_tenant_select on public.employee_transactions;
create policy employee_transactions_tenant_select
  on public.employee_transactions for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists employee_transactions_tenant_insert on public.employee_transactions;
create policy employee_transactions_tenant_insert
  on public.employee_transactions for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  );
drop policy if exists employee_transactions_tenant_update on public.employee_transactions;
create policy employee_transactions_tenant_update
  on public.employee_transactions for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  );
drop policy if exists employee_transactions_tenant_delete on public.employee_transactions;
create policy employee_transactions_tenant_delete
  on public.employee_transactions for delete to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)
  );
drop policy if exists employee_transactions_demo_select on public.employee_transactions;
create policy employee_transactions_demo_select
  on public.employee_transactions for select to anon
  using (company_id = public.get_demo_company_id());

grant select, insert, update, delete on public.employees to authenticated;
grant select, insert, update, delete on public.employee_transactions to authenticated;
grant select on public.employees to anon;
grant select on public.employee_transactions to anon;

create table if not exists public.inventory_stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  table_name text not null check (table_name in ('materials', 'dyes')),
  item_id text not null,
  item_name text not null,
  quantity numeric(14, 3) not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists inventory_stock_adjustments_company_date_idx
  on public.inventory_stock_adjustments(company_id, created_at desc);

alter table public.inventory_stock_adjustments enable row level security;
drop policy if exists inventory_stock_adjustments_tenant_select
  on public.inventory_stock_adjustments;
create policy inventory_stock_adjustments_tenant_select
  on public.inventory_stock_adjustments for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists inventory_stock_adjustments_demo_select
  on public.inventory_stock_adjustments;
create policy inventory_stock_adjustments_demo_select
  on public.inventory_stock_adjustments for select to anon
  using (company_id = public.get_demo_company_id());
grant select on public.inventory_stock_adjustments to authenticated, anon;

create or replace function public.record_inventory_stock_adjustment(
  p_company_id uuid,
  p_table_name text,
  p_item_id text,
  p_new_amount numeric,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  previous_amount numeric;
  item_name_value text;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (select 1 from public.companies c where c.id = p_company_id and c.is_demo)
  then
    raise exception 'غير مصرح بتعديل رصيد المستودع لهذه الشركة.';
  end if;

  if p_table_name not in ('materials', 'dyes')
    or p_new_amount is null
    or p_new_amount < 0
  then
    raise exception 'بيانات تعديل رصيد المستودع غير صحيحة.';
  end if;

  execute format(
    'select name, amount from public.%I where company_id = $1 and id::text = $2 for update',
    p_table_name
  ) into item_name_value, previous_amount using p_company_id, p_item_id;

  if not found then
    raise exception 'عنصر المستودع غير موجود في الشركة.';
  end if;

  execute format(
    'update public.%I set amount = $1 where company_id = $2 and id::text = $3',
    p_table_name
  ) using p_new_amount, p_company_id, p_item_id;

  if p_new_amount <> previous_amount then
    insert into public.inventory_stock_adjustments (
      company_id, table_name, item_id, item_name, quantity, notes
    ) values (
      p_company_id, p_table_name, p_item_id, item_name_value,
      p_new_amount - previous_amount, nullif(trim(p_notes), '')
    );
  end if;
end;
$$;

create or replace function public.record_inventory_stock_receipt(
  p_company_id uuid,
  p_table_name text,
  p_item_id text,
  p_quantity numeric,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  item_name_value text;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (select 1 from public.companies c where c.id = p_company_id and c.is_demo)
  then
    raise exception 'غير مصرح بتسجيل توريد المستودع لهذه الشركة.';
  end if;

  if p_table_name not in ('materials', 'dyes')
    or p_quantity is null
    or p_quantity <= 0
  then
    raise exception 'بيانات توريد المستودع غير صحيحة.';
  end if;

  execute format(
    'select name from public.%I where company_id = $1 and id::text = $2',
    p_table_name
  ) into item_name_value using p_company_id, p_item_id;

  if not found then
    raise exception 'عنصر المستودع غير موجود في الشركة.';
  end if;

  insert into public.inventory_stock_adjustments (
    company_id, table_name, item_id, item_name, quantity, notes
  ) values (
    p_company_id, p_table_name, p_item_id, item_name_value,
    p_quantity, nullif(trim(p_notes), '')
  );
end;
$$;

revoke all on function public.record_inventory_stock_adjustment(uuid, text, text, numeric, text)
  from public;
grant execute on function public.record_inventory_stock_adjustment(uuid, text, text, numeric, text)
  to authenticated;
revoke all on function public.record_inventory_stock_receipt(uuid, text, text, numeric, text)
  from public;
grant execute on function public.record_inventory_stock_receipt(uuid, text, text, numeric, text)
  to authenticated;

notify pgrst, 'reload schema';
commit;