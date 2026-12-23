begin;

create table if not exists public.delivery_notes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_name text not null,
  product_name text not null,
  production_run_id uuid references public.production_runs(id) on delete set null,
  batch_number integer not null check (batch_number > 0),
  quantity_kg numeric(14, 3) not null check (quantity_kg > 0),
  quantity_pieces integer not null check (quantity_pieces > 0),
  driver_name text not null,
  vehicle_number text not null,
  delivery_date date not null default current_date,
  created_at timestamptz not null default now(),
  constraint delivery_notes_company_customer_batch_key
    unique (company_id, customer_name, batch_number)
);

alter table public.delivery_notes
  add column if not exists signature_data_url text,
  add column if not exists signature_name text,
  add column if not exists signature_signed_at timestamptz;

create index if not exists delivery_notes_company_customer_batch_idx
  on public.delivery_notes(company_id, customer_name, batch_number desc);
create index if not exists delivery_notes_production_run_idx
  on public.delivery_notes(company_id, production_run_id, delivery_date desc);

alter table public.delivery_notes enable row level security;

drop policy if exists delivery_notes_tenant_select on public.delivery_notes;
create policy delivery_notes_tenant_select
  on public.delivery_notes for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );

drop policy if exists delivery_notes_tenant_update on public.delivery_notes;
create policy delivery_notes_tenant_update
  on public.delivery_notes for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );

drop policy if exists delivery_notes_demo_select on public.delivery_notes;
create policy delivery_notes_demo_select
  on public.delivery_notes for select to anon
  using (company_id = public.get_demo_company_id());

create or replace function public.create_delivery_note_and_sync(
  p_company_id uuid,
  p_customer_name text,
  p_product_name text,
  p_production_run_id uuid,
  p_batch_number integer,
  p_quantity_kg numeric,
  p_quantity_pieces integer,
  p_driver_name text,
  p_vehicle_number text,
  p_delivery_date date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  run_row public.production_runs%rowtype;
  inserted_id uuid;
begin
  if p_company_id is distinct from public.get_my_company_id()
    or not public.is_my_company_active()
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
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
    or p_quantity_pieces <= 0
  then
    raise exception 'بيانات إشعار التسليم غير صحيحة.';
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

  if p_production_run_id is not null then
    update public.production_runs
    set delivered_quantity = delivered_quantity + p_quantity_pieces
    where id = p_production_run_id
      and company_id = p_company_id;
  end if;

  insert into public.delivery_notes (
    company_id, customer_name, product_name, production_run_id, batch_number,
    quantity_kg, quantity_pieces, driver_name, vehicle_number, delivery_date
  ) values (
    p_company_id, trim(p_customer_name), trim(p_product_name),
    p_production_run_id, p_batch_number,
    p_quantity_kg, p_quantity_pieces, trim(p_driver_name),
    trim(p_vehicle_number), coalesce(p_delivery_date, current_date)
  ) returning id into inserted_id;

  return inserted_id;
end;
$$;

revoke all on function public.create_delivery_note_and_sync(
  uuid, text, text, uuid, integer, numeric, integer, text, text, date
) from public;
grant execute on function public.create_delivery_note_and_sync(
  uuid, text, text, uuid, integer, numeric, integer, text, text, date
) to authenticated;

commit;