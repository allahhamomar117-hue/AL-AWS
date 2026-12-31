-- Run after customer_custody_production_runs.sql and custom_user_permissions.sql.
begin;

create table if not exists public.customer_other_material_deposits (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_name text not null check (btrim(customer_name) <> ''),
  material_name text not null check (btrim(material_name) <> ''),
  quantity numeric(14,3) not null check (quantity > 0 and quantity <> 'NaN'::numeric),
  unit text not null check (unit in ('kg','piece','box','meter','bag','roll','other')),
  movement_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists customer_other_material_company_id_idx
  on public.customer_other_material_deposits(company_id, id);

alter table public.customer_other_material_deposits enable row level security;
revoke all on public.customer_other_material_deposits from public, anon, authenticated;
grant select on public.customer_other_material_deposits to authenticated, anon;
grant insert on public.customer_other_material_deposits to authenticated;

drop policy if exists tenant_read on public.customer_other_material_deposits;
create policy tenant_read on public.customer_other_material_deposits
  for select to authenticated using (
    company_id = public.get_my_company_id() and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists demo_read on public.customer_other_material_deposits;
create policy demo_read on public.customer_other_material_deposits
  for select to anon using (company_id = public.get_demo_company_id());

drop policy if exists tenant_receive on public.customer_other_material_deposits;
create policy tenant_receive on public.customer_other_material_deposits
  for insert to authenticated with check (
    company_id = public.get_my_company_id() and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and exists (select from public.companies c
                where c.id = customer_other_material_deposits.company_id and not c.is_demo)
    and exists (select from public.customers c
                where c.company_id = customer_other_material_deposits.company_id
                  and c.name = customer_other_material_deposits.customer_name)
  );

-- Operators see only the balance fields and can receive for their own company.
create or replace view public.operator_other_material_deposits with (security_barrier = true) as
select company_id, id, customer_name, material_name, unit, quantity
from public.customer_other_material_deposits
where company_id = (select public.operator_company_id())
  and (select public.operator_has_permission('consignments'));
revoke all on public.operator_other_material_deposits from public, anon, authenticated;
grant select on public.operator_other_material_deposits to authenticated;

create or replace function public.operator_receive_other_material(
  company_id uuid, customer_name text, material_name text,
  quantity numeric, unit text, movement_date date, notes text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if $1 is null or $1 is distinct from public.operator_company_id()
    or public.operator_has_permission('consignments') is not true
    or not exists (select from public.customers c where c.company_id = $1 and c.name = $2)
  then
    raise exception 'Invalid operator deposit';
  end if;
  insert into public.customer_other_material_deposits
    (company_id, customer_name, material_name, quantity, unit, movement_date, notes)
  values ($1, $2, trim($3), $4, $5, $6, $7);
end;
$$;
revoke all on function public.operator_receive_other_material(uuid,text,text,numeric,text,date,text)
  from public, anon;
grant execute on function public.operator_receive_other_material(uuid,text,text,numeric,text,date,text)
  to authenticated;

commit;
