-- ============================================================
-- تجهيز المشروع التجريبي بالكامل (Schema + RLS + بيانات وهمية)
-- شغّله في: Supabase Dashboard > SQL Editor
-- على المشروع التجريبي فقط:  pgjvayzssrvwmnrjeppg
-- ⚠️ لا تشغّله أبداً على مشروع معمل الأوس الحقيقي (qobfinwvapyknbjmtlid).
--
-- الملف آمن للتشغيل أكثر من مرة (idempotent).
-- ============================================================

-- ============================================================
-- القسم 1: إنشاء الجداول الناقصة وإكمال الأعمدة
-- (المشروع التجريبي كان ناقصه 4 جداول ومعظم أعمدة القوالب والمستودع)
-- ============================================================

create extension if not exists "pgcrypto";

-- --- الجداول الموجودة: إكمال الأعمدة الناقصة ---
alter table customers
  add column if not exists name         text,
  add column if not exists initials     text,
  add column if not exists location     text,
  add column if not exists phone        text,
  add column if not exists balance      numeric default 0,
  add column if not exists notes        text,
  add column if not exists last_payment date;

alter table products
  add column if not exists name  text,
  add column if not exists stock numeric default 0,
  add column if not exists image text;

alter table materials
  add column if not exists name   text,
  add column if not exists amount numeric default 0,
  add column if not exists unit   text;

alter table dyes
  add column if not exists name   text,
  add column if not exists amount numeric default 0,
  add column if not exists unit   text,
  add column if not exists color  text;

alter table expenses
  add column if not exists title   text,
  add column if not exists amount  numeric default 0,
  add column if not exists type    text,
  add column if not exists initial text,
  add column if not exists date    date default current_date,
  add column if not exists color   text;

alter table molds
  add column if not exists type               text,
  add column if not exists title              text,
  add column if not exists department         text,
  add column if not exists icon_type          text,
  add column if not exists status             text default 'ready',
  add column if not exists code               text,
  add column if not exists notes              text,
  add column if not exists clamp_force        text,
  add column if not exists temperature        text,
  add column if not exists mold_thickness     text,
  add column if not exists injection_pressure text,
  add column if not exists material_amount    text,
  add column if not exists material_type      text,
  add column if not exists cooling_time       text,
  add column if not exists air_time           text,
  add column if not exists ejector_stroke     text,
  add column if not exists carriage_stroke    text;

alter table invoice_settings
  add column if not exists title           text,
  add column if not exists factory_name    text,
  add column if not exists address         text,
  add column if not exists phone           text,
  add column if not exists invoice_counter integer default 1;

-- تأكيد أن invoice_settings.id مفتاح أساسي (لازم لـ on conflict بالأسفل)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'invoice_settings'::regclass and contype = 'p'
  ) then
    alter table invoice_settings add primary key (id);
  end if;
end $$;

-- --- الجداول الناقصة كلياً ---
create table if not exists app_settings (
  id                    integer primary key,
  logo_url              text,
  default_product_image text
);

create table if not exists customer_transactions (
  id                uuid primary key default gen_random_uuid(),
  customer_id       uuid references customers(id) on delete cascade,
  type              text,
  title             text,
  amount            numeric default 0,
  date              date default current_date,
  status            text default 'completed',
  linked_invoice_id uuid,
  paid_amount       numeric default 0,
  created_at        timestamptz default now()
);

create table if not exists invoice_items (
  id                 uuid primary key default gen_random_uuid(),
  invoice_id         uuid references invoices(id) on delete cascade,
  product_id         uuid references products(id) on delete set null,
  item_title         text,
  item_subtitle      text,
  item_reference     text,
  item_material_type text,
  item_material_qty  text,
  item_weight        text,
  item_time          text,
  item_total_time    text,
  item_quantity      numeric default 1,
  item_price         numeric default 0
);

create table if not exists molds_activation_logs (
  id       uuid primary key default gen_random_uuid(),
  mold_id  uuid references molds(id) on delete cascade,
  date     date default current_date,
  duration text,
  note     text
);

-- --- تحييد الأعمدة القديمة غير المستخدمة ---
-- بالمشروع التجريبي في أعمدة قديمة (مثل molds.name) عليها NOT NULL
-- والتطبيق ما بيعبّيها، فبتفشل كل عملية إدخال — لا من السكربت ولا من الواجهة.
-- هون منشيل الـ NOT NULL عن أي عمود ما إله default (ما عدا id).
do $$
declare r record;
begin
  for r in
    select c.table_name, c.column_name
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.table_name in (
        'customers','customer_transactions','products','invoices','invoice_items',
        'expenses','molds','molds_activation_logs','materials','dyes',
        'invoice_settings','app_settings')
      and c.is_nullable = 'NO'
      and c.column_default is null
      and c.column_name <> 'id'
  loop
    execute format('alter table %I alter column %I drop not null', r.table_name, r.column_name);
  end loop;
end $$;

-- ============================================================
-- القسم 2: سياسات الحماية (RLS)
-- كل الجداول مقفولة على غير المسجّلين، ومفتوحة للمستخدم المسجّل دخوله.
-- بدون هالقسم موظف الـ HR رح يشوف صفحات فاضية وكل عملية حفظ رح تفشل.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array[
    'customers','customer_transactions','products','invoices','invoice_items',
    'expenses','molds','molds_activation_logs','materials','dyes',
    'invoice_settings','app_settings'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists demo_authenticated_all on %I', t);
    execute format(
      'create policy demo_authenticated_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ============================================================
-- القسم 2.5: مساحات تخزين الصور (Storage Buckets)
-- المشروع التجريبي ما كان فيه ولا bucket، فرفع صور المنتجات
-- كان بيرجّع خطأ 400 (Bucket not found).
-- ============================================================

-- ملاحظة: بعض مشاريع Supabase ما بتسمح بتعديل schema الـ storage من الـ SQL Editor.
-- إذا طلعت رسالة NOTICE بالأسفل، اعمل الـ buckets يدوياً من Storage > New bucket
-- (الاسمين: product-images و app-assets، وخلّي Public bucket مفعّل بالاثنين).
-- الـ DO block هون بيمنع فشل هالقسم من إيقاف باقي السكربت.
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('product-images', 'product-images', true),
         ('app-assets',     'app-assets',     true)
  on conflict (id) do update set public = true;

  -- القراءة مفتوحة للجميع (الصور عامة)، والرفع/التعديل/الحذف للمسجّل دخوله فقط
  drop policy if exists demo_storage_read   on storage.objects;
  drop policy if exists demo_storage_write  on storage.objects;
  drop policy if exists demo_storage_update on storage.objects;
  drop policy if exists demo_storage_delete on storage.objects;

  create policy demo_storage_read on storage.objects
    for select to public
    using (bucket_id in ('product-images', 'app-assets'));

  create policy demo_storage_write on storage.objects
    for insert to authenticated
    with check (bucket_id in ('product-images', 'app-assets'));

  create policy demo_storage_update on storage.objects
    for update to authenticated
    using (bucket_id in ('product-images', 'app-assets'))
    with check (bucket_id in ('product-images', 'app-assets'));

  create policy demo_storage_delete on storage.objects
    for delete to authenticated
    using (bucket_id in ('product-images', 'app-assets'));

exception when others then
  raise notice '⚠️ ما قدرت أعمل الـ buckets من SQL (%). اعملهم يدوياً من Storage > New bucket: product-images و app-assets، Public.', sqlerrm;
end $$;

-- ============================================================
-- القسم 3: البيانات الوهمية
-- ============================================================

truncate table invoice_items, invoices, customer_transactions, customers,
               molds_activation_logs, molds, expenses, products, materials, dyes
  restart identity cascade;

-- ---------------- إعدادات الفواتير والتطبيق ----------------
insert into invoice_settings (id, title, factory_name, address, phone, invoice_counter)
values (1, 'فاتورة مبيعات', 'معمل الأوس للصناعات البلاستيكية',
        'دمشق - المنطقة الصناعية', '0933000111', 4)
on conflict (id) do update set
  title = excluded.title, factory_name = excluded.factory_name,
  address = excluded.address, phone = excluded.phone,
  invoice_counter = excluded.invoice_counter;

insert into app_settings (id) values (1) on conflict (id) do nothing;

-- ---------------- الزبائن ----------------
insert into customers (name, initials, location, phone, balance, notes, last_payment) values
  ('شركة النور للبلاستيك', 'ش ن', 'دمشق - القابون',        '0933111222',  250000, 'زبون دائم - دفع منتظم',   current_date - 5),
  ('مؤسسة الأمل التجارية', 'م أ', 'حلب - الشيخ نجار',       '0944222333',       0, 'يدفع نقداً عند الاستلام', current_date - 12),
  ('معمل الفرات',          'م ف', 'حمص - المنطقة الصناعية', '0955333444', -120000, 'عليه ذمم مستحقة',        current_date - 30),
  ('متجر السلام',          'م س', 'اللاذقية - الصليبة',     '0966444555',   75000, 'طلبات صغيرة متكررة',     current_date - 2),
  ('شركة الياسمين',        'ش ي', 'طرطوس',                  '0977555666',       0, 'زبون جديد',              current_date - 1);

-- ---------------- المنتجات ----------------
insert into products (name, stock) values
  ('صندوق بلاستيك 20 لتر', 340),
  ('غطاء دائري 50 مم',    1250),
  ('كرسي بلاستيك موديل A',  85),
  ('جالون 5 لتر',          470),
  ('طبق تقديم كبير',        12),
  ('حاوية تخزين 60 لتر',     0);

-- ---------------- المواد الأولية ----------------
insert into materials (name, amount, unit) values
  ('بولي إيثيلين HDPE', 1800, 'kg'),
  ('بولي بروبيلين PP',   950, 'kg'),
  ('مادة PVC',           420, 'kg'),
  ('مادة معاد تدويرها',  260, 'kg');

-- ---------------- الصبغات ----------------
insert into dyes (name, amount, unit, color) values
  ('صبغة زرقاء', 45, 'kg', '#1d4ed8'),
  ('صبغة حمراء', 30, 'kg', '#dc2626'),
  ('صبغة سوداء', 70, 'kg', '#111827'),
  ('صبغة بيضاء', 55, 'kg', '#f3f4f6');

-- ---------------- المصاريف ----------------
insert into expenses (title, amount, type, initial, date, color) values
  ('راتب عامل - أحمد',     450000, 'رواتب',  'أ', current_date - 28, null),
  ('راتب عامل - محمود',    420000, 'رواتب',  'م', current_date - 28, null),
  ('فاتورة كهرباء - شهر', 1250000, 'كهرباء', 'ك', current_date - 20, null),
  ('صيانة آلة الحقن',      300000, 'صيانة',  'ص', current_date - 15, null),
  ('شراء HDPE - 500 كغ',  2750000, 'مواد',   'م', current_date - 10, null),
  ('شراء صبغة زرقاء',      180000, 'مواد',   'ص', current_date - 7,  '#1d4ed8'),
  ('تبديل قطع تبريد',      220000, 'صيانة',  'ص', current_date - 3,  null);

-- ---------------- القوالب ----------------
insert into molds (type, title, department, icon_type, status, code, notes,
                   clamp_force, temperature, mold_thickness, injection_pressure,
                   material_amount, material_type, cooling_time, air_time,
                   ejector_stroke, carriage_stroke) values
  ('public',  'قالب الصندوق 20 لتر', 'قسم الحقن',   'gear', 'ready',       null,        'قالب أساسي للإنتاج اليومي',
   '150 طن', '210 °C', '320 مم', '90 بار',  '850 غ',  'HDPE', '25 ث', '5 ث', '120 مم', '300 مم'),
  ('public',  'قالب الغطاء 50 مم',   'قسم الحقن',   'box',  'ready',       null,        'إنتاج كميات كبيرة',
   '80 طن',  '195 °C', '180 مم', '70 بار',  '35 غ',   'PP',   '12 ث', '3 ث', '40 مم',  '150 مم'),
  ('private', 'قالب الكرسي A',       'قسم التجميع', 'gear', 'maintenance', 'قالب مخصص', 'بحاجة صيانة دورية',
   '220 طن', '225 °C', '450 مم', '120 بار', '1900 غ', 'PP',   '40 ث', '8 ث', '200 مم', '420 مم');

-- تعبئة عمود molds.name القديم بنفس العنوان (إذا كان موجود بالمشروع)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'molds' and column_name = 'name'
  ) then
    execute 'update molds set name = title where name is null';
  end if;
end $$;

insert into molds_activation_logs (mold_id, date, duration, note)
select id, current_date - 6, '4 ساعات', 'تشغيل عادي - بدون مشاكل' from molds where title = 'قالب الصندوق 20 لتر'
union all
select id, current_date - 2, '6 ساعات', 'إنتاج 900 قطعة'          from molds where title = 'قالب الصندوق 20 لتر'
union all
select id, current_date - 4, '3 ساعات', 'تجربة صبغة جديدة'        from molds where title = 'قالب الغطاء 50 مم';

-- ---------------- الفواتير ----------------
insert into invoices (invoice_number, client_name, client_address, discount, notes, date, amount,
                      item_title, item_subtitle, item_reference, item_material_type,
                      item_material_qty, item_quantity, item_weight, item_time,
                      item_total_time, item_price) values
  (1, 'شركة النور للبلاستيك', 'دمشق - القابون',         0,     'دفعت نقداً',      current_date - 20, 3400000,
   'صندوق بلاستيك 20 لتر', 'إنتاج دفعة أولى', 'REF-1001', 'HDPE', '400 كغ', 400,  '850 غ',  '25 ث', '3 ساعات', 8500),
  (2, 'مؤسسة الأمل التجارية', 'حلب - الشيخ نجار',       50000, 'خصم زبون دائم',   current_date - 12, 1250000,
   'غطاء دائري 50 مم',     'طلبية شهرية',     'REF-1002', 'PP',   '90 كغ',  2500, '35 غ',   '12 ث', '5 ساعات', 500),
  (3, 'معمل الفرات',          'حمص - المنطقة الصناعية', 0,     'متبقٍ عليه دفعة', current_date - 6,  2100000,
   'كرسي بلاستيك موديل A', 'طلبية خاصة',      'REF-1003', 'PP',   '120 كغ', 60,   '1900 غ', '40 ث', '2 ساعة',  35000);

insert into invoice_items (invoice_id, product_id, item_title, item_subtitle, item_reference,
                           item_material_type, item_material_qty, item_weight, item_time,
                           item_total_time, item_quantity, item_price)
select i.id, p.id, 'صندوق بلاستيك 20 لتر', 'إنتاج دفعة أولى', 'REF-1001', 'HDPE', '400 كغ', '850 غ', '25 ث', '3 ساعات', 400, 8500
  from invoices i, products p where i.invoice_number = 1 and p.name = 'صندوق بلاستيك 20 لتر'
union all
select i.id, p.id, 'غطاء دائري 50 مم', 'طلبية شهرية', 'REF-1002', 'PP', '90 كغ', '35 غ', '12 ث', '5 ساعات', 2500, 500
  from invoices i, products p where i.invoice_number = 2 and p.name = 'غطاء دائري 50 مم'
union all
select i.id, p.id, 'كرسي بلاستيك موديل A', 'طلبية خاصة', 'REF-1003', 'PP', '120 كغ', '1900 غ', '40 ث', '2 ساعة', 60, 35000
  from invoices i, products p where i.invoice_number = 3 and p.name = 'كرسي بلاستيك موديل A';

-- ---------------- حركات الزبائن ----------------
insert into customer_transactions (customer_id, type, title, amount, date, status, paid_amount)
select id, 'purchase', 'فاتورة مبيعات رقم #1',  3400000, current_date - 20, 'completed', 3400000
  from customers where name = 'شركة النور للبلاستيك'
union all
select id, 'payment',  'دفعة نقدية',               -3400000, current_date - 19, 'completed', 0
  from customers where name = 'شركة النور للبلاستيك'
union all
select id, 'purchase', 'فاتورة مبيعات رقم #2',  1250000, current_date - 12, 'completed', 1250000
  from customers where name = 'مؤسسة الأمل التجارية'
union all
select id, 'payment',  'دفعة نقدية',               -1250000, current_date - 12, 'completed', 0
  from customers where name = 'مؤسسة الأمل التجارية'
union all
select id, 'purchase', 'فاتورة مبيعات رقم #3',  2100000, current_date - 6,  'completed', 1980000
  from customers where name = 'معمل الفرات'
union all
select id, 'payment',  'دفعة جزئية',               -1980000, current_date - 4,  'completed', 0
  from customers where name = 'معمل الفرات'
union all
select id, 'purchase', 'طلبية أغطية',                 75000, current_date - 2,  'completed', 0
  from customers where name = 'متجر السلام';

-- تحديث كاش الـ API بعد تعديل الجداول (حتى يشوف التطبيق الأعمدة الجديدة فوراً)
notify pgrst, 'reload schema';

-- ---------------- تحقق نهائي ----------------
select 'customers' t, count(*) from customers
union all select 'customer_transactions', count(*) from customer_transactions
union all select 'invoices',   count(*) from invoices
union all select 'invoice_items', count(*) from invoice_items
union all select 'products',   count(*) from products
union all select 'materials',  count(*) from materials
union all select 'dyes',       count(*) from dyes
union all select 'expenses',   count(*) from expenses
union all select 'molds',      count(*) from molds
union all select 'molds_activation_logs', count(*) from molds_activation_logs;
