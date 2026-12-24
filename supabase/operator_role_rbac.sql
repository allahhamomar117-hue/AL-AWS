-- Apply last, after multi_tenant_upgrade, price_quotes_machines_trials, customer custody,
-- consumption, delivery notes (including signatures, numbering and packaging).
-- Run as the table owner in Supabase SQL Editor. Reapply after replacing these RPCs.
begin;

alter table public.company_users drop constraint if exists company_users_role_check;
alter table public.company_users add constraint company_users_role_check
  check (role in ('SUPER_ADMIN', 'ADMIN', 'STAFF', 'OPERATOR'));

create or replace function public.get_my_company_id()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select cu.company_id
  from public.company_users cu
  where cu.user_id = auth.uid()
    and cu.is_active
    and cu.company_id is not null
    and cu.role in ('ADMIN', 'STAFF', 'SUPER_ADMIN', 'OPERATOR')
  order by (cu.role = 'SUPER_ADMIN') desc, cu.created_at
  limit 1
$$;

alter policy company_users_admin_manage on public.company_users
  using (company_id = public.get_my_company_id() and public.get_my_role() = 'ADMIN'
    and role in ('ADMIN', 'STAFF', 'OPERATOR'))
  with check (company_id = public.get_my_company_id() and public.get_my_role() = 'ADMIN'
    and role in ('ADMIN', 'STAFF', 'OPERATOR'));

-- Keep existing membership/self and company read policies. Restrict base tables
-- even when an older permissive policy checks only company_id (e.g. returns).
-- Limit the migration to tenant tables, including invoices, invoice_items,
-- app_settings, invoice_settings, expenses and customer_transactions.
-- Reapply after adding new business tables.
do $policy$
declare
  t record;
begin
  for t in
    select c.relname, c.relrowsecurity
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and c.relname not in ('companies', 'company_users')
      and exists (select from pg_attribute a where a.attrelid = c.oid
                  and a.attname = 'company_id' and not a.attisdropped)
  loop
    if not t.relrowsecurity then
      execute format('alter table public.%I enable row level security', t.relname);
      execute format('create policy tenant_member_access on public.%I
        for all to authenticated
        using (company_id = public.get_my_company_id() and public.is_my_company_active())
        with check (company_id = public.get_my_company_id() and public.is_my_company_active())', t.relname);
      execute format('create policy tenant_guest_read on public.%I
        for select to anon using (company_id = public.get_demo_company_id())', t.relname);
    end if;
    execute format('drop policy if exists operator_deny_base on public.%I', t.relname);
    execute format('create policy operator_deny_base on public.%I as restrictive
      for all to authenticated
      using ((select public.get_my_role()) in (''ADMIN'', ''STAFF'', ''SUPER_ADMIN''))
      with check ((select public.get_my_role()) in (''ADMIN'', ''STAFF'', ''SUPER_ADMIN''))',
      t.relname);
  end loop;
end
$policy$;

-- Owner-rights views are intentional. The explicit predicate limits rows and
-- the column lists exclude billing, costs, stock valuations and internal notes.
create or replace function public.operator_company_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select c.id from public.companies c
  where c.id = public.get_my_company_id() and c.is_active and not c.is_demo
    and public.get_my_role() = 'OPERATOR'
$$;
revoke all on function public.operator_company_id() from public, anon;
grant execute on function public.operator_company_id() to authenticated;

create or replace view public.operator_customers with (security_barrier = true) as
select company_id, name
from public.customers
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_customers from public, anon, authenticated;
grant select on public.operator_customers to authenticated;

create or replace view public.operator_materials with (security_barrier = true) as
select company_id, id, name, amount, unit
from public.materials
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_materials from public, anon, authenticated;
grant select on public.operator_materials to authenticated;

create or replace view public.operator_products with (security_barrier = true) as
select company_id, id, name, stock
from public.products
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_products from public, anon, authenticated;
grant select on public.operator_products to authenticated;

create or replace view public.operator_machines with (security_barrier = true) as
select company_id, id, name, tonnage
from public.machines
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_machines from public, anon, authenticated;
grant select on public.operator_machines to authenticated;

create or replace view public.operator_customer_material_deposits with (security_barrier = true) as
select company_id, id, customer_name, material_name, movement_type, quantity_kg, movement_date
from public.customer_material_deposits
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_customer_material_deposits from public, anon, authenticated;
grant select on public.operator_customer_material_deposits to authenticated;

create or replace view public.operator_production_runs with (security_barrier = true) as
select company_id, id, process_type, customer_name, material_name, input_kg,
       product_name, produced_quantity, delivered_quantity, machine_name, machine_hours, run_date
from public.production_runs
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_production_runs from public, anon, authenticated;
grant select on public.operator_production_runs to authenticated;

create or replace view public.operator_delivery_notes with (security_barrier = true) as
select company_id, id, document_number, customer_name, product_name, production_run_id,
       batch_number, packaging_details, quantity_kg, quantity_pieces, driver_name,
       vehicle_number, delivery_date, signature_data_url, signature_name, signature_signed_at
from public.delivery_notes
where company_id = (select public.operator_company_id())
with local check option;
revoke all on public.operator_delivery_notes from public, anon, authenticated;
grant select on public.operator_delivery_notes to authenticated;

grant update (signature_data_url, signature_name, signature_signed_at)
  on public.operator_delivery_notes to authenticated;

create or replace function public.operator_receive_deposit(
  company_id uuid, customer_name text, material_name text,
  quantity_kg numeric, movement_date date, notes text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if company_id is null or company_id is distinct from public.operator_company_id()
    or nullif(trim(customer_name), '') is null or nullif(trim(material_name), '') is null
    or quantity_kg is null or quantity_kg <= 0 or quantity_kg = 'NaN'::numeric then
    raise exception 'Invalid operator deposit';
  end if;
  insert into public.customer_material_deposits
    (company_id, customer_name, material_name, movement_type, quantity_kg, movement_date, notes)
  values ($1, trim($2), trim($3), 'received', $4, $5, $6);
end;
$$;
revoke all on function public.operator_receive_deposit(uuid,text,text,numeric,date,text) from public, anon;
grant execute on function public.operator_receive_deposit(uuid,text,text,numeric,date,text) to authenticated;

-- Preserve existing RPC signatures, transaction logic and grants. Only these
-- operations gain OPERATOR access. Other SECURITY DEFINER RPCs retain their role checks.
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
    or coalesce(public.get_my_role(), '') not in ('ADMIN', 'STAFF', 'SUPER_ADMIN', 'OPERATOR')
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

create or replace function public.record_customer_material_consumption(
  p_company_id uuid,
  p_customer_name text,
  p_material_name text,
  p_quantity_kg numeric,
  p_movement_date date default null,
  p_notes text default null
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
    or coalesce(public.get_my_role(), '') not in ('ADMIN', 'STAFF', 'SUPER_ADMIN', 'OPERATOR')
    or exists (
      select 1 from public.companies c
      where c.id = p_company_id and c.is_demo
    )
  then
    raise exception 'غير مصرح بتسجيل استهلاك مواد هذه الشركة.';
  end if;

  if p_quantity_kg is null or p_quantity_kg <= 0
    or nullif(trim(p_customer_name), '') is null
    or nullif(trim(p_material_name), '') is null
  then
    raise exception 'بيانات استهلاك المواد غير صحيحة.';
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
    raise exception 'كمية الاستهلاك أكبر من الرصيد المتبقي (% كغ).', available_kg;
  end if;

  insert into public.customer_material_deposits (
    company_id, customer_name, material_name, movement_type,
    quantity_kg, movement_date, notes
  ) values (
    p_company_id, trim(p_customer_name), trim(p_material_name), 'consumed',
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
    or coalesce(public.get_my_role(), '') not in ('ADMIN', 'STAFF', 'SUPER_ADMIN', 'OPERATOR')
    or exists (select 1 from public.companies c where c.id = p_company_id and c.is_demo)
  then
    raise exception 'غير مصرح بتسجيل أمر التشغيل لهذه الشركة.';
  end if;
  -- The operator form records factory production only, with no financial inputs.
  if public.get_my_role() = 'OPERATOR' and (
    p_process_type is distinct from 'own_stock' or p_customer_name is not null
    or p_delivered_quantity is distinct from 0 or p_machine_hours is distinct from 0
    or p_machine_charge is distinct from 0 or p_material_cost is distinct from 0
  ) then
    raise exception 'Invalid operator production parameters';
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

create or replace function public.create_packaged_delivery_note(
  p_company_id uuid,
  p_customer_name text,
  p_product_name text,
  p_production_run_id uuid,
  p_batch_number integer,
  p_quantity_kg numeric,
  p_quantity_pieces integer,
  p_driver_name text,
  p_vehicle_number text,
  p_delivery_date date,
  p_packaging_details jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  run_row public.production_runs%rowtype;
  inserted_id uuid;
  item jsonb;
  bag jsonb;
  multiplier numeric;
  weight numeric;
  pieces numeric;
  total_kg numeric := 0;
  total_pieces numeric := 0;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or coalesce(public.get_my_role(), '') not in ('ADMIN', 'STAFF', 'SUPER_ADMIN', 'OPERATOR')
    or exists (
      select 1 from public.companies c
      where c.id = p_company_id and c.is_demo
    )
  then
    raise exception 'غير مصرح بتسجيل إشعار التسليم لهذه الشركة.';
  end if;

  if nullif(trim(p_customer_name), '') is null
    or nullif(trim(p_product_name), '') is null
    or nullif(trim(p_driver_name), '') is null
    or nullif(trim(p_vehicle_number), '') is null
    or p_batch_number <= 0
    or p_quantity_kg <= 0
    or p_quantity_pieces < 0
    or jsonb_typeof(p_packaging_details->'items') is distinct from 'array'
    or jsonb_array_length(p_packaging_details->'items') = 0
    or (p_production_run_id is not null and jsonb_array_length(p_packaging_details->'items') <> 1)
  then
    raise exception 'بيانات إشعار التسليم غير صحيحة.';
  end if;

  for item in select value from jsonb_array_elements(p_packaging_details->'items') loop
    if nullif(trim(item->>'name'), '') is null
      or jsonb_typeof(item->'bags') is distinct from 'boolean'
      or jsonb_typeof(item->'groups') is distinct from 'array'
      or jsonb_array_length(item->'groups') = 0
      or (not (item->>'bags')::boolean and jsonb_array_length(item->'groups') <> 1)
    then
      raise exception 'بيانات البند غير صالحة.';
    end if;
    for bag in select value from jsonb_array_elements(item->'groups') loop
      multiplier := nullif(bag->>'count', '')::numeric;
      weight := (bag->>'kg')::numeric;
      pieces := nullif(bag->>'pieces', '')::numeric;
      if ((item->>'bags')::boolean and multiplier is null)
        or multiplier <= 0 or multiplier <> trunc(multiplier)
        or weight is null or weight <= 0 or weight <> round(weight, 3)
        or pieces <= 0 or pieces <> trunc(pieces)
      then
        raise exception 'تحقق من عدد الأكياس والوزن والقطع.';
      end if;
      if not (item->>'bags')::boolean then
        multiplier := 1;
      end if;
      total_kg := total_kg + multiplier * weight;
      total_pieces := total_pieces + multiplier * coalesce(pieces, 0);
    end loop;
  end loop;
  if total_kg is distinct from p_quantity_kg or total_pieces is distinct from p_quantity_pieces then
    raise exception 'الإجماليات لا تطابق تفاصيل الإشعار.';
  end if;

  perform pg_advisory_xact_lock(
    hashtext(p_company_id::text),
    hashtext(trim(p_customer_name))
  );

  if p_production_run_id is not null then
    select * into run_row
    from public.production_runs
    where id = p_production_run_id
      and company_id = p_company_id
    for update;

    if not found
      or run_row.process_type = 'own_stock'
      or run_row.customer_name is distinct from trim(p_customer_name)
    then
      raise exception 'التشغيل المحدد لا يخص هذا الزبون أو غير قابل للتسليم.';
    end if;
  end if;

  if exists (
    select 1 from public.delivery_notes
    where company_id = p_company_id
      and customer_name = trim(p_customer_name)
      and batch_number = p_batch_number
  ) then
    raise exception 'رقم الدفعة مستخدم لهذا الزبون بالفعل.';
  end if;

  if p_production_run_id is not null and p_quantity_pieces > 0 then
    update public.production_runs
    set delivered_quantity = delivered_quantity + p_quantity_pieces
    where id = p_production_run_id
      and company_id = p_company_id;
  end if;

  insert into public.delivery_notes (
    company_id, customer_name, product_name, production_run_id, batch_number,
    quantity_kg, quantity_pieces, driver_name, vehicle_number, delivery_date, packaging_details
  ) values (
    p_company_id, trim(p_customer_name), trim(p_product_name),
    p_production_run_id, p_batch_number, p_quantity_kg, p_quantity_pieces,
    trim(p_driver_name), trim(p_vehicle_number),
    coalesce(p_delivery_date, current_date), p_packaging_details
  ) returning id into inserted_id;

  return inserted_id;
end;
$$;

notify pgrst, 'reload schema';
commit;

-- إنشاء حساب عامل المعمل بعد نجاح الترحيل
-- 1. من Supabase > Authentication > Users أنشئ مستخدماً جديداً وأكّد بريده وانسخ UID.
-- 2. استعمل حساباً مستقلاً بلا عضويات أخرى. لا تعد تشغيل multi_tenant_upgrade.sql.
-- 3. في SQL Editor استبدل USER_UID بمعرّف العامل وعدّل اسم العامل وslug الشركة عند الحاجة.
--    نفّذ الاستعلام التالي بعد إزالة علامات التعليق وتحقق من رجوع صف واحد بدور OPERATOR.
-- insert into public.company_users (user_id, company_id, role, full_name, email, is_active)
-- select u.id, c.id, 'OPERATOR', 'عامل المعمل', u.email, true
-- from auth.users u cross join public.companies c
-- where u.id = 'USER_UID'::uuid and c.slug = 'al-aws' and c.is_active and not c.is_demo
--   and not exists (select 1 from public.company_users m where m.user_id = u.id)
-- returning user_id, company_id, role;
-- 4. سجّل الدخول بحساب العامل. عند تغيير الدور لحساب موجود أعد تسجيل الدخول.
