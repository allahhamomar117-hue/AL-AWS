-- Run after multi_tenant_upgrade.sql and operations_support.sql.
begin;

create or replace function public.super_admin_create_company(
  p_name text,
  p_slug text,
  p_user_identifier text default null,
  p_logo_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  created_company_id uuid;
  matched_user_id uuid;
  matched_email text;
  matched_name text;
  cleaned_name text := nullif(trim(p_name), '');
  cleaned_slug text := nullif(trim(p_slug), '');
  cleaned_identifier text := nullif(trim(p_user_identifier), '');
begin
  if public.get_my_role() is distinct from 'SUPER_ADMIN' then
    raise exception 'Only a super admin can create companies';
  end if;

  if cleaned_name is null or cleaned_slug is null
    or cleaned_slug !~ '^[a-z0-9-]+$'
  then
    raise exception 'Company name or slug is invalid';
  end if;

  insert into public.companies (name, slug, logo_url)
  values (cleaned_name, cleaned_slug, nullif(trim(p_logo_url), ''))
  returning id into created_company_id;

  insert into public.app_settings (id, company_id)
  values (1, created_company_id);

  insert into public.invoice_settings (
    id, company_id, title, factory_name, address, phone,
    invoice_counter, invoice_prefix
  ) values (
    1, created_company_id, 'فاتورة مبيعات', cleaned_name, '', '', 1, ''
  );

  if cleaned_identifier is not null then
    if cleaned_identifier ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select u.id, u.email,
        coalesce(
          nullif(u.raw_user_meta_data ->> 'full_name', ''),
          nullif(u.raw_user_meta_data ->> 'name', ''),
          nullif(u.email, ''),
          'مدير المعمل'
        )
      into matched_user_id, matched_email, matched_name
      from auth.users u
      where u.id = cleaned_identifier::uuid;
    else
      select u.id, u.email,
        coalesce(
          nullif(u.raw_user_meta_data ->> 'full_name', ''),
          nullif(u.raw_user_meta_data ->> 'name', ''),
          nullif(u.email, ''),
          'مدير المعمل'
        )
      into matched_user_id, matched_email, matched_name
      from auth.users u
      where lower(u.email) = lower(cleaned_identifier)
      limit 1;
    end if;

    if matched_user_id is null then
      raise exception 'No authentication user matches the supplied email or UUID';
    end if;

    if exists (
      select 1 from public.company_users cu
      where cu.user_id = matched_user_id
        and cu.role = 'SUPER_ADMIN'
    ) then
      raise exception 'A super admin cannot be assigned as a company admin';
    end if;

    insert into public.company_users (
      user_id, company_id, role, full_name, email, is_active
    ) values (
      matched_user_id,
      created_company_id,
      'ADMIN',
      matched_name,
      coalesce(matched_email, 'unknown+' || matched_user_id::text || '@invalid.local'),
      true
    )
    on conflict (user_id, company_id) do update
    set role = 'ADMIN',
        full_name = excluded.full_name,
        email = excluded.email,
        is_active = true;
  end if;

  return created_company_id;
end;
$$;

revoke all on function public.super_admin_create_company(text, text, text, text)
  from public, anon;
grant execute on function public.super_admin_create_company(text, text, text, text)
  to authenticated;

create or replace function public.prevent_demo_company_destruction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
    and old.slug = 'demo-factory'
    and (
      new.is_active is distinct from true
      or new.is_demo is distinct from true
      or new.slug is distinct from old.slug
    ) then
    raise exception 'The public demo company cannot be disabled or renamed';
  end if;

  if tg_op = 'UPDATE'
    and auth.uid() is not null
    and public.get_my_role() is distinct from 'SUPER_ADMIN'
    and (
      old.is_active is distinct from new.is_active
      or old.is_demo is distinct from new.is_demo
      or old.slug is distinct from new.slug
    ) then
    raise exception 'Only a super admin can change company status or slug';
  end if;

  if old.is_demo and (tg_op = 'DELETE' or new.is_demo is distinct from true) then
    raise exception 'Demo company cannot be deleted or converted to a regular company';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

update public.companies
set name = 'معمل النور للصناعات البلاستيكية'
where slug = 'demo-factory' and is_demo;

update public.invoice_settings settings
set factory_name = 'معمل النور للصناعات البلاستيكية',
    invoice_counter = greatest(settings.invoice_counter, 990004)
from public.companies company
where company.id = settings.company_id
  and company.slug = 'demo-factory';

insert into public.invoices (
  company_id, invoice_number, client_name, client_address, discount, notes,
  date, amount, item_title, item_subtitle, item_reference,
  item_material_type, item_material_qty, item_quantity, item_weight,
  item_time, item_total_time, item_price
)
select company.id, seed.invoice_number, seed.client_name, seed.client_address,
  seed.discount, seed.notes, current_date - seed.days_ago, seed.amount,
  seed.item_title, seed.item_subtitle, seed.item_reference,
  seed.item_material_type, seed.item_material_qty, seed.item_quantity,
  seed.item_weight, seed.item_time, seed.item_total_time, seed.item_price
from public.companies company
cross join (values
  (990001, 'شركة الشروق للتجارة', 'دمشق - القابون', 0::numeric,
    'تم التسديد نقداً', 14, 3400000::numeric, 'صندوق تخزين 20 لتر',
    'دفعة إنتاج شهرية', 'NOOR-2401', 'HDPE', '400 كغ', 400::numeric,
    '850 غ', '25 ث', '3 ساعات', 8500::numeric),
  (990002, 'مؤسسة الربيع الصناعية', 'حلب - الشيخ نجار', 50000::numeric,
    'خصم تعاقدي', 8, 1250000::numeric, 'غطاء عبوة 50 مم',
    'طلبية توريد', 'NOOR-2402', 'PP', '90 كغ', 2500::numeric,
    '35 غ', '12 ث', '5 ساعات', 500::numeric),
  (990003, 'متاجر الساحل', 'اللاذقية - المنطقة التجارية', 0::numeric,
    'دفعة جزئية مستحقة', 3, 2100000::numeric, 'كرسي بلاستيكي موديل نور',
    'طلب خاص', 'NOOR-2403', 'PP', '120 كغ', 60::numeric,
    '1900 غ', '40 ث', 'ساعتان', 35000::numeric)
) as seed(invoice_number, client_name, client_address, discount, notes,
  days_ago, amount, item_title, item_subtitle, item_reference,
  item_material_type, item_material_qty, item_quantity, item_weight,
  item_time, item_total_time, item_price)
where company.slug = 'demo-factory'
  and not exists (
    select 1 from public.invoices existing
    where existing.company_id = company.id
      and existing.invoice_number = seed.invoice_number
  );

insert into public.invoice_items (
  company_id, invoice_id, product_id, item_title, item_subtitle,
  item_reference, item_material_type, item_material_qty, item_weight,
  item_time, item_total_time, item_quantity, item_price
)
select company.id, invoice.id, product.id, invoice.item_title,
  invoice.item_subtitle, invoice.item_reference, invoice.item_material_type,
  invoice.item_material_qty, invoice.item_weight, invoice.item_time,
  invoice.item_total_time, invoice.item_quantity, invoice.item_price
from public.companies company
join public.invoices invoice on invoice.company_id = company.id
join public.products product
  on product.company_id = company.id
  and product.name = invoice.item_title
where company.slug = 'demo-factory'
  and invoice.invoice_number between 990001 and 990003
  and not exists (
    select 1 from public.invoice_items existing
    where existing.company_id = company.id
      and existing.invoice_id = invoice.id
      and existing.item_title = invoice.item_title
  );

insert into public.customer_transactions (
  company_id, customer_id, type, title, amount, date, status, paid_amount,
  linked_invoice_id
)
select company.id, customer.id, 'purchase',
  'فاتورة مبيعات رقم #' || invoice.invoice_number,
  invoice.amount, invoice.date, 'completed',
  greatest(invoice.amount - invoice.discount, 0), invoice.id
from public.companies company
join public.invoices invoice on invoice.company_id = company.id
join public.customers customer
  on customer.company_id = company.id
  and customer.name = invoice.client_name
where company.slug = 'demo-factory'
  and invoice.invoice_number between 990001 and 990003
  and not exists (
    select 1 from public.customer_transactions existing
    where existing.company_id = company.id
      and existing.linked_invoice_id = invoice.id
      and existing.type = 'purchase'
  );

insert into public.employees (
  company_id, full_name, phone, base_salary, hire_date, is_active
)
select company.id, seed.full_name, seed.phone, seed.base_salary,
  current_date - seed.days_employed, true
from public.companies company
cross join (values
  ('أحمد الحسن', '0999444551', 520000::numeric, 730),
  ('محمود العلي', '0999444552', 485000::numeric, 510),
  ('سارة الخطيب', '0999444553', 610000::numeric, 390),
  ('خالد إبراهيم', '0999444554', 450000::numeric, 180)
) as seed(full_name, phone, base_salary, days_employed)
where company.slug = 'demo-factory'
  and not exists (
    select 1 from public.employees existing
    where existing.company_id = company.id
      and existing.full_name = seed.full_name
  );

insert into public.employee_transactions (
  company_id, employee_id, type, amount, transaction_date, note
)
select employee.company_id, employee.id, seed.type, seed.amount,
  current_date - seed.days_ago, seed.note
from public.employees employee
join public.companies company on company.id = employee.company_id
cross join (values
  ('أحمد الحسن', 'salary', 520000::numeric, 2, 'راتب الشهر الحالي'),
  ('محمود العلي', 'advance', 90000::numeric, 5, 'سلفة شهرية'),
  ('سارة الخطيب', 'salary', 610000::numeric, 3, 'راتب الشهر الحالي')
) as seed(full_name, type, amount, days_ago, note)
where company.slug = 'demo-factory'
  and employee.full_name = seed.full_name
  and not exists (
    select 1 from public.employee_transactions existing
    where existing.company_id = employee.company_id
      and existing.employee_id = employee.id
      and existing.note = seed.note
      and existing.transaction_date = current_date - seed.days_ago
  );

notify pgrst, 'reload schema';
commit;