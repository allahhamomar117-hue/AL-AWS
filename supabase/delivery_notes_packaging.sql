begin;

alter table public.delivery_notes
  add column if not exists packaging_details jsonb,
  drop constraint if exists delivery_notes_quantity_pieces_check;

alter table public.delivery_notes
  add constraint delivery_notes_quantity_pieces_check
  check (quantity_pieces > 0 or (quantity_pieces = 0 and packaging_details is not null));

-- Keep the original RPC available for older clients.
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

revoke all on function public.create_packaged_delivery_note(
  uuid, text, text, uuid, integer, numeric, integer, text, text, date, jsonb
) from public;
grant execute on function public.create_packaged_delivery_note(
  uuid, text, text, uuid, integer, numeric, integer, text, text, date, jsonb
) to authenticated;

commit;
