begin;

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  logo_url text,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.company_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  role text not null check (role in ('SUPER_ADMIN', 'ADMIN', 'STAFF')),
  full_name text not null,
  email text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, company_id)
);

insert into public.companies (name, slug, is_active, is_demo)
values ('شركة الأوس', 'al-aws', true, false)
on conflict (slug) do update set name = excluded.name;

insert into public.company_users (user_id, company_id, role, full_name, email)
select
  u.id,
  c.id,
  'ADMIN',
  coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    nullif(u.email, ''),
    'مستخدم'
  ),
  coalesce(nullif(u.email, ''), 'unknown+' || u.id::text || '@invalid.local')
from auth.users u
cross join public.companies c
where c.slug = 'al-aws'
on conflict (user_id, company_id) do update
set role = case
      when company_users.role = 'SUPER_ADMIN' then 'SUPER_ADMIN'
      else 'ADMIN'
    end,
    is_active = true;

do $$
declare
  table_name text;
  constraint_name text;
begin
  foreach table_name in array array[
    'customers', 'customer_transactions', 'products', 'materials', 'dyes',
    'expenses', 'molds', 'molds_activation_logs', 'invoices', 'invoice_items',
    'invoice_settings', 'app_settings'
  ] loop
    execute format(
      'alter table public.%I add column if not exists company_id uuid', table_name
    );

    select c.conname into constraint_name
    from pg_constraint c
    where c.conrelid = format('public.%I', table_name)::regclass
      and c.contype = 'f'
      and c.conkey = array[
        (select a.attnum
         from pg_attribute a
         where a.attrelid = c.conrelid and a.attname = 'company_id')
      ]::smallint[]
    limit 1;

    if constraint_name is null then
      execute format(
        'alter table public.%I add constraint %I foreign key (company_id) references public.companies(id) on delete cascade',
        table_name, table_name || '_company_id_fkey'
      );
    end if;
    constraint_name := null;

    execute format(
      'update public.%I set company_id = (select id from public.companies where slug = ''al-aws'') where company_id is null',
      table_name
    );
    execute format('alter table public.%I alter column company_id set not null', table_name);
    execute format(
      'create index if not exists %I on public.%I (company_id)',
      table_name || '_company_id_idx', table_name
    );
  end loop;
end $$;

alter table public.app_settings
  add column if not exists expense_categories jsonb not null default
    '["كهرباء وصيانة", "رواتب وأجور", "مواد أولية", "نقل وشحن", "مصاريف عامة"]'::jsonb,
  add column if not exists payment_methods jsonb not null default
    '["نقدي", "تحويل بنكي", "آجل / ذمم"]'::jsonb,
  add column if not exists currency_symbol text not null default 'ل.س';

alter table public.invoice_settings
  add column if not exists invoice_prefix text not null default '';

alter table public.invoices
  add column if not exists payment_method text;

do $$
declare
  table_name text;
  primary_key_name text;
begin
  foreach table_name in array array['app_settings', 'invoice_settings'] loop
    select c.conname into primary_key_name
    from pg_constraint c
    where c.conrelid = format('public.%I', table_name)::regclass
      and c.contype = 'p';

    if primary_key_name is not null then
      execute format('alter table public.%I drop constraint %I', table_name, primary_key_name);
    end if;

    execute format(
      'alter table public.%I add constraint %I primary key (id, company_id)',
      table_name, table_name || '_pkey'
    );
    primary_key_name := null;
  end loop;
end $$;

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
    and cu.role in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  order by (cu.role = 'SUPER_ADMIN') desc, cu.created_at
  limit 1
$$;

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select cu.role
  from public.company_users cu
  where cu.user_id = auth.uid()
    and cu.is_active
  order by (cu.role = 'SUPER_ADMIN') desc, cu.created_at
  limit 1
$$;

create or replace function public.is_my_company_active()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.companies c
    where c.id = public.get_my_company_id()
      and c.is_active
  )
$$;

create or replace function public.get_demo_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.companies c
  where c.slug = 'demo-factory'
    and c.is_demo
    and c.is_active
  limit 1
$$;

grant execute on function public.get_demo_company_id() to anon, authenticated;

create or replace function public.prevent_demo_company_destruction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
    and auth.uid() is not null
    and public.get_my_role() <> 'SUPER_ADMIN'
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
end
$$;

drop trigger if exists protect_demo_company on public.companies;
create trigger protect_demo_company
before update or delete on public.companies
for each row execute function public.prevent_demo_company_destruction();

alter table public.companies enable row level security;
alter table public.company_users enable row level security;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'companies', 'company_users', 'customers', 'customer_transactions',
        'products', 'materials', 'dyes', 'expenses', 'molds',
        'molds_activation_logs', 'invoices', 'invoice_items',
        'invoice_settings', 'app_settings'
      )
  loop
    execute format(
      'drop policy %I on %I.%I',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename
    );
  end loop;
end $$;

create policy companies_super_admin_all
  on public.companies for all to authenticated
  using (public.get_my_role() = 'SUPER_ADMIN')
  with check (public.get_my_role() = 'SUPER_ADMIN');

create policy companies_member_read
  on public.companies for select to authenticated
  using (id = public.get_my_company_id());

create policy companies_admin_update
  on public.companies for update to authenticated
  using (id = public.get_my_company_id() and public.get_my_role() = 'ADMIN')
  with check (id = public.get_my_company_id() and public.get_my_role() = 'ADMIN');

create policy companies_demo_public_read
  on public.companies for select to anon
  using (slug = 'demo-factory' and is_demo);

create policy company_users_super_admin_all
  on public.company_users for all to authenticated
  using (public.get_my_role() = 'SUPER_ADMIN')
  with check (public.get_my_role() = 'SUPER_ADMIN');

create policy company_users_read_self
  on public.company_users for select to authenticated
  using (user_id = auth.uid());

create policy company_users_admin_manage
  on public.company_users for all to authenticated
  using (company_id = public.get_my_company_id() and public.get_my_role() = 'ADMIN' and role in ('ADMIN', 'STAFF'))
  with check (company_id = public.get_my_company_id() and public.get_my_role() = 'ADMIN' and role in ('ADMIN', 'STAFF'));

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'customers', 'customer_transactions', 'products', 'materials', 'dyes',
    'expenses', 'molds', 'molds_activation_logs', 'invoices', 'invoice_items',
    'invoice_settings', 'app_settings'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);

    execute format(
      'create policy tenant_select on public.%I for select to authenticated using (company_id = public.get_my_company_id() and public.is_my_company_active() and public.get_my_role() in (''ADMIN'', ''STAFF'', ''SUPER_ADMIN''))',
      table_name
    );
    execute format(
      'create policy tenant_insert on public.%I for insert to authenticated with check (company_id = public.get_my_company_id() and public.is_my_company_active() and public.get_my_role() in (''ADMIN'', ''STAFF'', ''SUPER_ADMIN'') and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo))',
      table_name
    );
    execute format(
      'create policy tenant_update on public.%I for update to authenticated using (company_id = public.get_my_company_id() and public.is_my_company_active() and public.get_my_role() in (''ADMIN'', ''STAFF'', ''SUPER_ADMIN'') and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo)) with check (company_id = public.get_my_company_id() and public.is_my_company_active() and public.get_my_role() in (''ADMIN'', ''STAFF'', ''SUPER_ADMIN'') and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo))',
      table_name
    );
    execute format(
      'create policy tenant_delete on public.%I for delete to authenticated using (company_id = public.get_my_company_id() and public.is_my_company_active() and public.get_my_role() in (''ADMIN'', ''SUPER_ADMIN'') and not exists (select 1 from public.companies c where c.id = company_id and c.is_demo))',
      table_name
    );
  end loop;
end $$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'customers', 'customer_transactions', 'products', 'materials', 'dyes',
    'expenses', 'molds', 'molds_activation_logs', 'invoices', 'invoice_items',
    'invoice_settings', 'app_settings'
  ] loop
    execute format(
      'create policy demo_public_select on public.%I for select to anon using (company_id = public.get_demo_company_id())',
      table_name
    );
  end loop;
end $$;

insert into public.companies (name, slug, is_active, is_demo)
values ('معمل النور التجريبي (Demo)', 'demo-factory', true, true)
on conflict (slug) do update set
  name = excluded.name,
  is_demo = true;

insert into public.app_settings (id, company_id)
select 1, id from public.companies where slug = 'demo-factory'
on conflict (id, company_id) do nothing;

insert into public.invoice_settings (id, company_id, title, factory_name, address, phone, invoice_counter)
select 1, id, 'فاتورة مبيعات', 'معمل النور التجريبي', 'دمشق - المنطقة الصناعية', '0999000111', 990003
from public.companies where slug = 'demo-factory'
on conflict (id, company_id) do update set
  title = excluded.title,
  factory_name = excluded.factory_name,
  address = excluded.address,
  phone = excluded.phone,
  invoice_counter = excluded.invoice_counter;

delete from public.customer_transactions
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.invoice_items
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.molds_activation_logs
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.invoices
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.customers
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.molds
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.products
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.materials
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.dyes
where company_id = (select id from public.companies where slug = 'demo-factory');

delete from public.expenses
where company_id = (select id from public.companies where slug = 'demo-factory');

insert into public.customers (company_id, name, initials, location, phone, balance, notes, last_payment)
select c.id, seed.name, seed.initials, seed.location, seed.phone, seed.balance, seed.notes, current_date - seed.days_ago
from public.companies c
cross join (values
  ('شركة الشروق للتجارة', 'ش ت', 'دمشق - القابون', '0999111222', 185000::numeric, 'عميل نشط - مواعيد دفع منتظمة', 3),
  ('مؤسسة الربيع الصناعية', 'م ص', 'حلب - الشيخ نجار', '0999222333', 0::numeric, 'تسديد نقدي عند الاستلام', 8),
  ('متاجر الساحل', 'م س', 'اللاذقية - المنطقة التجارية', '0999333444', -72000::numeric, 'دفعة جزئية على طلبية قائمة', 1)
) as seed(name, initials, location, phone, balance, notes, days_ago)
where c.slug = 'demo-factory';

insert into public.products (company_id, name, stock, image)
select c.id, seed.name, seed.stock, ''
from public.companies c
cross join (values
  ('صندوق تخزين 20 لتر', 420::numeric),
  ('غطاء عبوة 50 مم', 1850::numeric),
  ('كرسي بلاستيكي موديل نور', 96::numeric)
) as seed(name, stock)
where c.slug = 'demo-factory';

insert into public.materials (company_id, name, amount, unit)
select c.id, seed.name, seed.amount, seed.unit
from public.companies c
cross join (values
  ('بولي إيثيلين عالي الكثافة HDPE', 1450::numeric, 'kg'),
  ('بولي بروبيلين PP', 820::numeric, 'kg')
) as seed(name, amount, unit)
where c.slug = 'demo-factory';

insert into public.dyes (company_id, name, amount, unit, color)
select c.id, seed.name, seed.amount, 'kg', seed.color
from public.companies c
cross join (values
  ('صبغة زرقاء', 38::numeric, '#2563eb'),
  ('صبغة سوداء', 54::numeric, '#111827')
) as seed(name, amount, color)
where c.slug = 'demo-factory';

insert into public.expenses (company_id, title, amount, type, initial, date, color)
select c.id, seed.title, seed.amount, seed.type, seed.initial, current_date - seed.days_ago, seed.color
from public.companies c
cross join (values
  ('فاتورة كهرباء - شهر', 980000::numeric, 'كهرباء', 'ك', 18, null::text),
  ('صيانة آلة الحقن', 245000::numeric, 'صيانة', 'ص', 12, null::text),
  ('شراء مواد HDPE', 1720000::numeric, 'مواد', 'م', 7, null::text),
  ('راتب فني إنتاج', 410000::numeric, 'رواتب', 'ر', 2, null::text)
) as seed(title, amount, type, initial, days_ago, color)
where c.slug = 'demo-factory';

insert into public.molds (company_id, type, title, department, icon_type, status, code, notes, clamp_force, temperature, mold_thickness, injection_pressure, material_amount, material_type, cooling_time, air_time, ejector_stroke, carriage_stroke)
select c.id, seed.type, seed.title, seed.department, seed.icon_type, seed.status, seed.code, seed.notes, seed.clamp_force, seed.temperature, seed.mold_thickness, seed.injection_pressure, seed.material_amount, seed.material_type, seed.cooling_time, seed.air_time, seed.ejector_stroke, seed.carriage_stroke
from public.companies c
cross join (values
  ('public', 'قالب صندوق تخزين 20 لتر', 'قسم الحقن', 'gear', 'ready', null::text, 'مخصص للإنتاج اليومي', '150 طن', '210 °C', '320 مم', '90 بار', '850 غ', 'HDPE', '25 ث', '5 ث', '120 مم', '300 مم'),
  ('private', 'قالب كرسي نور', 'قسم الحقن', 'box', 'maintenance', 'NR-CH-02', 'مجدول للصيانة الوقائية', '220 طن', '225 °C', '450 مم', '120 بار', '1900 غ', 'PP', '40 ث', '8 ث', '200 مم', '420 مم')
) as seed(type, title, department, icon_type, status, code, notes, clamp_force, temperature, mold_thickness, injection_pressure, material_amount, material_type, cooling_time, air_time, ejector_stroke, carriage_stroke)
where c.slug = 'demo-factory';

insert into public.invoices (company_id, invoice_number, client_name, client_address, discount, notes, date, amount, item_title, item_subtitle, item_reference, item_material_type, item_material_qty, item_quantity, item_weight, item_time, item_total_time, item_price)
select c.id, seed.invoice_number, seed.client_name, seed.client_address, seed.discount, seed.notes, current_date - seed.days_ago, seed.amount, seed.item_title, seed.item_subtitle, seed.item_reference, seed.item_material_type, seed.item_material_qty, seed.item_quantity, seed.item_weight, seed.item_time, seed.item_total_time, seed.item_price
from public.companies c
cross join (values
  (990001, 'شركة الشروق للتجارة', 'دمشق - القابون', 0::numeric, 'دفعة نقدية مستلمة', 14, 2550000::numeric, 'صندوق تخزين 20 لتر', 'طلبية شهرية', 'NOR-2601', 'HDPE', '300 كغ', 300::numeric, '850 غ', '25 ث', 'ساعتان', 8500::numeric),
  (990002, 'مؤسسة الربيع الصناعية', 'حلب - الشيخ نجار', 25000::numeric, 'دفعة أولى مستلمة', 5, 1475000::numeric, 'غطاء عبوة 50 مم', 'توريد دفعة أولى', 'NOR-2602', 'PP', '110 كغ', 2200::numeric, '35 غ', '12 ث', 'ثلاث ساعات', 650::numeric)
) as seed(invoice_number, client_name, client_address, discount, notes, days_ago, amount, item_title, item_subtitle, item_reference, item_material_type, item_material_qty, item_quantity, item_weight, item_time, item_total_time, item_price)
where c.slug = 'demo-factory';

insert into public.invoice_items (company_id, invoice_id, product_id, item_title, item_subtitle, item_reference, item_material_type, item_material_qty, item_weight, item_time, item_total_time, item_quantity, item_price)
select c.id,
  (select i.id from public.invoices i where i.company_id = c.id and i.invoice_number = seed.invoice_number),
  (select p.id from public.products p where p.company_id = c.id and p.name = seed.product_name),
  seed.item_title, seed.item_subtitle, seed.item_reference, seed.item_material_type,
  seed.item_material_qty, seed.item_weight, seed.item_time, seed.item_total_time,
  seed.item_quantity, seed.item_price
from public.companies c
cross join (values
  (990001, 'صندوق تخزين 20 لتر', 'صندوق تخزين 20 لتر', 'طلبية شهرية', 'NOR-2601', 'HDPE', '300 كغ', '850 غ', '25 ث', 'ساعتان', 300::numeric, 8500::numeric),
  (990002, 'غطاء عبوة 50 مم', 'غطاء عبوة 50 مم', 'توريد دفعة أولى', 'NOR-2602', 'PP', '110 كغ', '35 غ', '12 ث', 'ثلاث ساعات', 2200::numeric, 650::numeric)
) as seed(invoice_number, product_name, item_title, item_subtitle, item_reference, item_material_type, item_material_qty, item_weight, item_time, item_total_time, item_quantity, item_price)
where c.slug = 'demo-factory';

insert into public.customer_transactions (company_id, customer_id, type, title, amount, date, status, linked_invoice_id, paid_amount)
select c.id,
  (select cu.id from public.customers cu where cu.company_id = c.id and cu.name = seed.customer_name),
  seed.type, seed.title, seed.amount, current_date - seed.days_ago, 'completed',
  (select i.id from public.invoices i where i.company_id = c.id and i.invoice_number = seed.invoice_number),
  seed.paid_amount
from public.companies c
cross join (values
  ('شركة الشروق للتجارة', 'purchase', 'فاتورة مبيعات رقم 990001', 2550000::numeric, 14, 990001, 2550000::numeric),
  ('شركة الشروق للتجارة', 'payment', 'دفعة نقدية', -1500000::numeric, 10, 990001, 0::numeric),
  ('مؤسسة الربيع الصناعية', 'purchase', 'فاتورة مبيعات رقم 990002', 1475000::numeric, 5, 990002, 1000000::numeric)
) as seed(customer_name, type, title, amount, days_ago, invoice_number, paid_amount)
where c.slug = 'demo-factory';

insert into public.molds_activation_logs (company_id, mold_id, date, duration, note)
select c.id,
  (select m.id from public.molds m where m.company_id = c.id and m.title = seed.mold_title),
  current_date - seed.days_ago, seed.duration, seed.note
from public.companies c
cross join (values
  ('قالب صندوق تخزين 20 لتر', 6, '4 ساعات', 'إنتاج منتظم - 620 قطعة'),
  ('قالب صندوق تخزين 20 لتر', 2, '6 ساعات', 'فحص جودة ناجح')
) as seed(mold_title, days_ago, duration, note)
where c.slug = 'demo-factory';

notify pgrst, 'reload schema';
commit;