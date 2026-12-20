begin;

alter table public.expenses
  add column if not exists supplier_name text,
  add column if not exists purchase_invoice_number text;

alter table public.inventory_stock_adjustments
  add column if not exists movement_type text not null default 'adjustment',
  add column if not exists supplier_name text,
  add column if not exists purchase_invoice_number text,
  add column if not exists transaction_date date,
  add column if not exists purchase_cost numeric(14, 2);

create or replace function public.record_inventory_material_purchase(
  p_company_id uuid,
  p_table_name text,
  p_item_id text,
  p_quantity numeric,
  p_notes text default null,
  p_supplier_name text default null,
  p_purchase_invoice_number text default null,
  p_transaction_date date default null,
  p_purchase_cost numeric default null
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
    raise exception 'غير مصرح بتسجيل شراء مواد لهذه الشركة.';
  end if;

  if p_table_name not in ('materials', 'dyes')
    or p_quantity is null
    or p_quantity <= 0
    or (p_purchase_cost is not null and p_purchase_cost < 0)
  then
    raise exception 'بيانات شراء المواد غير صحيحة.';
  end if;

  execute format(
    'select name from public.%I where company_id = $1 and id::text = $2 for update',
    p_table_name
  ) into item_name_value using p_company_id, p_item_id;

  if not found then
    raise exception 'عنصر المستودع غير موجود في الشركة.';
  end if;

  execute format(
    'update public.%I set amount = amount + $1 where company_id = $2 and id::text = $3',
    p_table_name
  ) using p_quantity, p_company_id, p_item_id;

  insert into public.inventory_stock_adjustments (
    company_id, table_name, item_id, item_name, quantity, notes,
    movement_type, supplier_name, purchase_invoice_number,
    transaction_date, purchase_cost
  ) values (
    p_company_id, p_table_name, p_item_id, item_name_value, p_quantity,
    nullif(trim(p_notes), ''), 'purchase', nullif(trim(p_supplier_name), ''),
    nullif(trim(p_purchase_invoice_number), ''),
    coalesce(p_transaction_date, current_date), p_purchase_cost
  );
end;
$$;

revoke all on function public.record_inventory_material_purchase(
  uuid, text, text, numeric, text, text, text, date, numeric
) from public;
grant execute on function public.record_inventory_material_purchase(
  uuid, text, text, numeric, text, text, text, date, numeric
) to authenticated;

notify pgrst, 'reload schema';
commit;