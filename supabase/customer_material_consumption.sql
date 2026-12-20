begin;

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
    or public.get_my_role() not in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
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

revoke all on function public.record_customer_material_consumption(
  uuid, text, text, numeric, date, text
) from public;
grant execute on function public.record_customer_material_consumption(
  uuid, text, text, numeric, date, text
) to authenticated;

notify pgrst, 'reload schema';
commit;