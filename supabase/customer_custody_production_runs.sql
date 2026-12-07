begin;

create table if not exists public.customer_material_deposits (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_name text not null,
  material_name text not null,
  movement_type text not null check (movement_type in ('received', 'consumed', 'returned')),
  quantity_kg numeric(14, 3) not null check (quantity_kg > 0),
  movement_date date not null default current_date,
  production_run_id uuid,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.production_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  process_type text not null check (
    process_type in ('own_stock', 'customer_material', 'factory_material_for_client')
  ),
  customer_name text,
  material_name text not null,
  input_kg numeric(14, 3) not null check (input_kg > 0),
  product_name text not null,
  produced_quantity integer not null check (produced_quantity > 0),
  delivered_quantity integer not null default 0 check (
    delivered_quantity >= 0 and delivered_quantity <= produced_quantity
  ),
  machine_name text not null,
  machine_hours numeric(12, 3) not null default 0 check (machine_hours >= 0),
  machine_charge numeric(14, 2) not null default 0 check (machine_charge >= 0),
  material_cost numeric(14, 2) not null default 0 check (material_cost >= 0),
  run_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  constraint production_runs_customer_required check (
    process_type = 'own_stock' or nullif(trim(customer_name), '') is not null
  )
);

create index if not exists customer_material_deposits_company_balance_idx
  on public.customer_material_deposits(company_id, customer_name, material_name, movement_date);
create index if not exists production_runs_company_date_idx
  on public.production_runs(company_id, run_date desc);
create index if not exists customer_material_deposits_run_idx
  on public.customer_material_deposits(production_run_id);

alter table public.customer_material_deposits enable row level security;
alter table public.production_runs enable row level security;

drop policy if exists customer_material_deposits_tenant_select
  on public.customer_material_deposits;
create policy customer_material_deposits_tenant_select
  on public.customer_material_deposits for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists customer_material_deposits_received_insert
  on public.customer_material_deposits;
create policy customer_material_deposits_received_insert
  on public.customer_material_deposits for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and movement_type = 'received'
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists customer_material_deposits_demo_select
  on public.customer_material_deposits;
create policy customer_material_deposits_demo_select
  on public.customer_material_deposits for select to anon
  using (company_id = public.get_demo_company_id());

drop policy if exists production_runs_tenant_select on public.production_runs;
create policy production_runs_tenant_select
  on public.production_runs for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists production_runs_tenant_insert on public.production_runs;
create policy production_runs_tenant_insert
  on public.production_runs for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists production_runs_demo_select on public.production_runs;
create policy production_runs_demo_select
  on public.production_runs for select to anon
  using (company_id = public.get_demo_company_id());

create or replace function public.record_customer_material_return(
  p_company_id uuid,
  p_customer_name text,
  p_material_name text,
  p_quantity_kg numeric,
  p_movement_date date,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  available_kg numeric(14, 3);
  inserted_id uuid;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (select 1 from public.companies c where c.id = p_company_id and c.is_demo)
  then
    raise exception 'غير مصرح بتسجيل إعادة المواد لهذه الشركة.';
  end if;
  if p_quantity_kg <= 0 or nullif(trim(p_customer_name), '') is null
    or nullif(trim(p_material_name), '') is null
  then
    raise exception 'بيانات إعادة المواد غير صحيحة.';
  end if;

  perform pg_advisory_xact_lock(
    hashtext(p_company_id::text),
    hashtext(trim(p_customer_name) || ':' || trim(p_material_name))
  );
  select coalesce(sum(case movement_type
    when 'received' then quantity_kg
    when 'consumed' then -quantity_kg
    when 'returned' then -quantity_kg
  end), 0)
  into available_kg
  from public.customer_material_deposits
  where company_id = p_company_id
    and customer_name = trim(p_customer_name)
    and material_name = trim(p_material_name);
  if p_quantity_kg > available_kg then
    raise exception 'كمية الإعادة أكبر من الرصيد المتبقي (% كغ).', available_kg;
  end if;

  insert into public.customer_material_deposits (
    company_id, customer_name, material_name, movement_type,
    quantity_kg, movement_date, notes
  ) values (
    p_company_id, trim(p_customer_name), trim(p_material_name), 'returned',
    p_quantity_kg, coalesce(p_movement_date, current_date), nullif(trim(p_notes), '')
  ) returning id into inserted_id;
  return inserted_id;
end;
$$;

create or replace function public.create_production_run(
  p_company_id uuid,
  p_process_type text,
  p_customer_name text,
  p_material_name text,
  p_input_kg numeric,
  p_product_name text,
  p_produced_quantity integer,
  p_delivered_quantity integer,
  p_machine_name text,
  p_machine_hours numeric,
  p_machine_charge numeric,
  p_material_cost numeric,
  p_run_date date,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  available_kg numeric(14, 3);
  affected_rows integer;
  inserted_id uuid;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    or exists (select 1 from public.companies c where c.id = p_company_id and c.is_demo)
  then
    raise exception 'غير مصرح بتسجيل أمر التشغيل لهذه الشركة.';
  end if;
  if p_process_type not in ('own_stock', 'customer_material', 'factory_material_for_client')
    or p_input_kg <= 0
    or p_produced_quantity <= 0
    or p_delivered_quantity < 0
    or p_delivered_quantity > p_produced_quantity
    or p_machine_hours < 0
    or p_machine_charge < 0
    or p_material_cost < 0
    or nullif(trim(p_material_name), '') is null
    or nullif(trim(p_product_name), '') is null
    or nullif(trim(p_machine_name), '') is null
    or (p_process_type <> 'own_stock' and nullif(trim(p_customer_name), '') is null)
  then
    raise exception 'بيانات أمر التشغيل غير صحيحة.';
  end if;

  if p_process_type in ('own_stock', 'factory_material_for_client') then
    update public.materials
    set amount = amount - p_input_kg
    where company_id = p_company_id
      and name = trim(p_material_name)
      and amount >= p_input_kg;
    get diagnostics affected_rows = row_count;
    if affected_rows = 0 then
      raise exception 'المادة غير موجودة أو رصيدها لا يكفي.';
    end if;
  elsif p_process_type = 'customer_material' then
    perform pg_advisory_xact_lock(
      hashtext(p_company_id::text),
      hashtext(trim(p_customer_name) || ':' || trim(p_material_name))
    );
    select coalesce(sum(case movement_type
      when 'received' then quantity_kg
      when 'consumed' then -quantity_kg
      when 'returned' then -quantity_kg
    end), 0)
    into available_kg
    from public.customer_material_deposits
    where company_id = p_company_id
      and customer_name = trim(p_customer_name)
      and material_name = trim(p_material_name);
    if p_input_kg > available_kg then
      raise exception 'أمانة الزبون لا تكفي. الرصيد المتبقي: % كغ.', available_kg;
    end if;
  end if;

  if p_process_type = 'own_stock' then
    update public.products
    set stock = stock + p_produced_quantity
    where company_id = p_company_id
      and name = trim(p_product_name);
    get diagnostics affected_rows = row_count;
    if affected_rows = 0 then
      raise exception 'المنتج غير موجود في مخزون الشركة.';
    end if;
  end if;

  insert into public.production_runs (
    company_id, process_type, customer_name, material_name, input_kg,
    product_name, produced_quantity, delivered_quantity, machine_name,
    machine_hours, machine_charge, material_cost, run_date, notes
  ) values (
    p_company_id, p_process_type, nullif(trim(p_customer_name), ''),
    trim(p_material_name), p_input_kg, trim(p_product_name),
    p_produced_quantity, p_delivered_quantity, trim(p_machine_name),
    p_machine_hours, p_machine_charge, p_material_cost,
    coalesce(p_run_date, current_date), nullif(trim(p_notes), '')
  ) returning id into inserted_id;

  if p_process_type = 'customer_material' then
    insert into public.customer_material_deposits (
      company_id, customer_name, material_name, movement_type,
      quantity_kg, movement_date, production_run_id, notes
    ) values (
      p_company_id, trim(p_customer_name), trim(p_material_name), 'consumed',
      p_input_kg, coalesce(p_run_date, current_date), inserted_id,
      nullif(trim(p_notes), '')
    );
  end if;
  return inserted_id;
end;
$$;

revoke all on function public.record_customer_material_return(uuid, text, text, numeric, date, text) from public;
revoke all on function public.create_production_run(uuid, text, text, text, numeric, text, integer, integer, text, numeric, numeric, numeric, date, text) from public;
grant execute on function public.record_customer_material_return(uuid, text, text, numeric, date, text) to authenticated;
grant execute on function public.create_production_run(uuid, text, text, text, numeric, text, integer, integer, text, numeric, numeric, numeric, date, text) to authenticated;

commit;