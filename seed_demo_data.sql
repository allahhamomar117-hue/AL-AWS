  -- Seed data for the demo company only. This file does not create schemas or
  -- alter existing rows. Run it in Supabase SQL Editor on the intended project.
  --
  -- Before running: verify the demo company slug below (default: demo-factory).
  -- The script aborts unless that company exists and companies.is_demo is true.
  -- Never change the check to target a non-demo company.
  --
  -- Prerequisites: apply the app schema migrations first, including document_numbering.sql,
  -- delivery_notes_manual_products.sql, price_quotes_machines_trials.sql,
  -- price_quote_financial_amounts.sql, financial_usd_amounts.sql,
  -- invoice_delivery_note_link.sql, and delivery_notes_invoice_link.sql.
  -- On an empty demo database, numbering starts at D-1, Q-1, C-1, and P-1.
  -- Existing demo documents are preserved; new documents continue their number series.

  begin;

  do $$
  declare
    matching_demo_companies integer;
    v_company_id uuid;
    v_count bigint;
    v_report record;
  begin
    select count(*)
      into matching_demo_companies
    from public.companies company
    where company.slug = 'demo-factory'
      and company.is_demo is true
      and company.slug <> 'al-aws';

    if matching_demo_companies <> 1 then
      raise exception
        'Seed stopped: expected exactly one demo company for slug %, found %.',
        'demo-factory',
        matching_demo_companies;
    end if;

    select company.id
      into v_company_id
    from public.companies company
    where company.slug = 'demo-factory'
      and company.is_demo is true
      and company.slug <> 'al-aws';

  -- Local inventory artwork for the demo product categories.
  update public.products product
  set image = seed.image
  from (
    values
      ('حافظة طعام بلاستيكية', '/product-images/food-container.svg'),
      ('سلة غسيل بلاستيكية', '/product-images/laundry-basket.svg'),
      ('كرسي بلاستيكي', '/product-images/plastic-chair.svg'),
      ('طشت غسيل بلاستيكي', '/product-images/wash-basin.svg'),
      ('علب أسافين بلاستيكية', '/product-images/wedge-boxes.svg'),
      ('منظم مطبخ بلاستيكي', '/product-images/kitchen-organizer.svg')
  ) as seed(name, image)
  where product.company_id = v_company_id
    and product.name = seed.name
    and coalesce(product.image, '') <> seed.image;

  insert into public.products (company_id, name, stock, image)
  select v_company_id, seed.name, seed.stock, seed.image
  from (
    values
      ('حافظة طعام بلاستيكية', 280::numeric, '/product-images/food-container.svg'),
      ('سلة غسيل بلاستيكية', 74::numeric, '/product-images/laundry-basket.svg'),
      ('كرسي بلاستيكي', 135::numeric, '/product-images/plastic-chair.svg'),
      ('طشت غسيل بلاستيكي', 92::numeric, '/product-images/wash-basin.svg'),
      ('علب أسافين بلاستيكية', 410::numeric, '/product-images/wedge-boxes.svg'),
      ('منظم مطبخ بلاستيكي', 168::numeric, '/product-images/kitchen-organizer.svg')
  ) as seed(name, stock, image)
  where not exists (
    select 1
    from public.products existing
    where existing.company_id = v_company_id
      and existing.name = seed.name
  );

  -- Spread demo expenses across the rolling year and the latest two weeks.
  update public.expenses
  set title = regexp_replace(title, '^DEMO_SEED:[[:space:]]*', '')
  where company_id = v_company_id
    and title like 'DEMO_SEED:%';

  insert into public.expenses (
    company_id, title, amount, type, initial, date, color
  )
  select
    v_company_id, seed.title, seed.amount, seed.type, seed.initial,
    current_date - seed.days_ago, seed.color
  from (
    values
      ('شراء حبيبات PP - يناير', 2840000::numeric, 'مواد خام', 'م', 330, null::text),
      ('كهرباء وخدمات - فبراير', 1180000::numeric, 'كهرباء', 'ك', 300, null::text),
      ('صيانة ماكينة الحقن - مارس', 465000::numeric, 'صيانة', 'ص', 270, null::text),
      ('رواتب فريق الإنتاج - أبريل', 1960000::numeric, 'رواتب', 'ر', 240, null::text),
      ('نقل مواد أولية - مايو', 345000::numeric, 'نقل', 'ن', 210, null::text),
      ('شراء HDPE - يونيو', 3260000::numeric, 'مواد خام', 'م', 180, null::text),
      ('فاتورة كهرباء - يوليو', 1420000::numeric, 'كهرباء', 'ك', 150, null::text),
      ('صيانة القوالب - أغسطس', 620000::numeric, 'صيانة', 'ص', 120, null::text),
      ('رواتب - سبتمبر', 2140000::numeric, 'رواتب', 'ر', 90, null::text),
      ('نقل وتسليمات - أكتوبر', 390000::numeric, 'نقل', 'ن', 60, null::text),
      ('شراء مواد خام - نوفمبر', 3580000::numeric, 'مواد خام', 'م', 30, null::text),
      ('كهرباء - ديسمبر', 1560000::numeric, 'كهرباء', 'ك', 17, null::text),
      ('صيانة دورية', 285000::numeric, 'صيانة', 'ص', 13, null::text),
      ('نقل شحنة بلاستيك', 175000::numeric, 'نقل', 'ن', 11, null::text),
      ('راتب إضافي للمناوبة', 240000::numeric, 'رواتب', 'ر', 9, null::text),
      ('شراء صبغة ملونة', 310000::numeric, 'مواد خام', 'م', 7, '#2563eb'),
      ('كهرباء الورشة', 420000::numeric, 'كهرباء', 'ك', 5, null::text),
      ('نقل طلبية العملاء', 125000::numeric, 'نقل', 'ن', 3, null::text),
      ('مستلزمات صيانة', 95000::numeric, 'صيانة', 'ص', 2, null::text),
      ('أجور تحميل', 85000::numeric, 'نقل', 'ن', 1, null::text),
      ('مستهلكات إنتاج', 135000::numeric, 'مواد خام', 'م', 0, null::text)
  ) as seed(title, amount, type, initial, days_ago, color)
  where not exists (
    select 1
    from public.expenses existing
    where existing.company_id = v_company_id
      and existing.title = seed.title
      and existing.date = current_date - seed.days_ago
  );

  -- Customers: insert only missing demo-company names.
  insert into public.customers (company_id, name, initials)
  select v_company_id, customer.name, customer.initials
  from (
    values
      ('شركة الأوائل للتجهيزات', 'أو'),
      ('مؤسسة النور للبلاستيك', 'نو'),
      ('أبو قصي للتجارة', 'أق'),
      ('ورشة الشام الحديثة', 'شم')
  ) as customer(name, initials)
  where not exists (
    select 1
    from public.customers existing
    where existing.company_id = v_company_id
      and existing.name = customer.name
  );

  -- Complete initials for these demo customers if they were seeded previously
  -- without a value; leave any existing non-empty initials unchanged.
  update public.customers existing
  set initials = customer.initials
  from (
    values
      ('شركة الأوائل للتجهيزات', 'أو'),
      ('مؤسسة النور للبلاستيك', 'نو'),
      ('أبو قصي للتجارة', 'أق'),
      ('ورشة الشام الحديثة', 'شم')
  ) as customer(name, initials)
  where existing.company_id = v_company_id
    and existing.name = customer.name
    and nullif(btrim(existing.initials), '') is null;

  -- Three customer production runs for quick-pick delivery-note examples.
  update public.production_runs
  set notes = regexp_replace(notes, '^DEMO_SEED:[[:space:]]*', '')
  where company_id = v_company_id
    and notes like 'DEMO_SEED:%';

  insert into public.production_runs (
    id, company_id, process_type, customer_name, material_name, input_kg,
    product_name, produced_quantity, delivered_quantity, machine_name,
    machine_hours, machine_charge, material_cost, run_date, notes
  )
  select
    seed.run_id, v_company_id, seed.process_type, seed.customer_name,
    seed.material_name, seed.input_kg, seed.product_name,
    seed.produced_quantity, seed.delivered_quantity, seed.machine_name,
    seed.machine_hours, seed.machine_charge, seed.material_cost,
    current_date - seed.days_ago, seed.product_name
  from (
    values
      ('a1000000-0000-4000-8000-000000000001'::uuid, 'customer_material',
        'شركة الأوائل للتجهيزات', 'PVC', 220.000::numeric, 'كوع لحام 25',
        2400, 1020, 'ماكينة حقن 160 طن', 18.0::numeric, 240000::numeric,
        1380000::numeric, 24),
      ('a1000000-0000-4000-8000-000000000002'::uuid, 'factory_material_for_client',
        'مؤسسة النور للبلاستيك', 'PP', 310.000::numeric, 'وصلة T قياس 32',
        3000, 800, 'ماكينة حقن 220 طن', 24.0::numeric, 360000::numeric,
        2170000::numeric, 17),
      ('a1000000-0000-4000-8000-000000000003'::uuid, 'customer_material',
        'أبو قصي للتجارة', 'HDPE', 145.000::numeric, 'غطاء علبة 500 مل',
        1800, 350, 'ماكينة حقن 120 طن', 12.0::numeric, 144000::numeric,
        870000::numeric, 11)
  ) as seed(
    run_id, process_type, customer_name, material_name, input_kg, product_name,
    produced_quantity, delivered_quantity, machine_name, machine_hours,
    machine_charge, material_cost, days_ago
  )
  on conflict (id) do nothing;

  -- Seven delivery notes: five invoiced, two available for invoice import;
  -- four linked to production runs and three entered as manual products.
  insert into public.delivery_notes (
    id, company_id, customer_name, product_name, production_run_id,
    batch_number, quantity_kg, quantity_pieces, driver_name, vehicle_number,
    delivery_date, signature_data_url, signature_name, signature_signed_at
  )
  select
    seed.note_id, v_company_id, seed.customer_name, seed.product_name,
    seed.run_id,
    coalesce((
      select max(existing.batch_number)
      from public.delivery_notes existing
      where existing.company_id = v_company_id
        and existing.customer_name = seed.customer_name
        and existing.id::text not like 'b1000000-%'
    ), 0) + seed.batch_number,
    seed.quantity_kg, seed.quantity_pieces,
    seed.driver_name, seed.vehicle_number, current_date - seed.days_ago,
    case when seed.signed then
      'data:image/svg+xml;base64,' ||
      'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iNjAiPjxwYXRoIGQ9Ik0xMCA0MGMzMC0zNSA0MCAyNSA2MC0xMCAxNS0yMCAyNSA0MCA0NSAxMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMGIxZjNhIiBzdHJva2Utd2lkdGg9IjMiLz48L3N2Zz4='
    else null end,
    case when seed.signed then seed.driver_name else null end,
    case when seed.signed then
      (current_date - seed.days_ago)::timestamp + time '15:30'
    else null end
  from (
    values
      ('b1000000-0000-4000-8000-000000000001'::uuid,
        'a1000000-0000-4000-8000-000000000001'::uuid,
        'شركة الأوائل للتجهيزات', 'كوع لحام 25', 1, 62.500::numeric, 600,
        'سامر الخطيب', 'دمشق 54821', 8, true),
      ('b1000000-0000-4000-8000-000000000002'::uuid,
        'a1000000-0000-4000-8000-000000000001'::uuid,
        'شركة الأوائل للتجهيزات', 'كوع لحام 25', 2, 43.750::numeric, 420,
        'سامر الخطيب', 'دمشق 54821', 6, true),
      ('b1000000-0000-4000-8000-000000000003'::uuid,
        'a1000000-0000-4000-8000-000000000002'::uuid,
        'مؤسسة النور للبلاستيك', 'وصلة T قياس 32', 1, 88.000::numeric, 800,
        'مازن درويش', 'ريف دمشق 32109', 5, true),
      ('b1000000-0000-4000-8000-000000000004'::uuid,
        'a1000000-0000-4000-8000-000000000003'::uuid,
        'أبو قصي للتجارة', 'غطاء علبة 500 مل', 1, 31.500::numeric, 350,
        'فادي المصري', 'حلب 76430', 4, true),
      ('b1000000-0000-4000-8000-000000000005'::uuid, null::uuid,
        'أبو قصي للتجارة', 'علبة حفظ طعام 1 لتر', 2, 48.000::numeric, 240,
        'فادي المصري', 'حلب 76430', 3, false),
      ('b1000000-0000-4000-8000-000000000006'::uuid, null::uuid,
        'ورشة الشام الحديثة', 'وصلة مستقيمة قياس 20', 1, 27.250::numeric, 500,
        'وليد العلي', 'دمشق 19385', 2, false),
      ('b1000000-0000-4000-8000-000000000007'::uuid, null::uuid,
        'مؤسسة النور للبلاستيك', 'غطاء علبة 500 مل', 2, 56.000::numeric, 700,
        'مازن درويش', 'ريف دمشق 32109', 1, false)
  ) as seed(
    note_id, run_id, customer_name, product_name, batch_number, quantity_kg,
    quantity_pieces, driver_name, vehicle_number, days_ago, signed
  )
  on conflict do nothing;

  -- Three price quotes with item lines for preview, printing, and conversion.
  insert into public.price_quotes (
    id, company_id, title, intro_text, customer_name, quote_date
  )
  select
    seed.quote_id, v_company_id, seed.title, seed.intro_text,
    seed.customer_name, current_date - seed.days_ago
  from (
    values
      ('c1000000-0000-4000-8000-000000000001'::uuid,
        'عرض تصنيع وصلات PVC', 'عرض سعر صالح لمدة 15 يوماً، والأسعار تشمل التشغيل.',
        'شركة الأوائل للتجهيزات', 2),
      ('c1000000-0000-4000-8000-000000000002'::uuid,
        'عرض إنتاج وصلات PP', 'يشمل العرض ضبط القالب وفحص عينة قبل بدء الكمية.',
        'مؤسسة النور للبلاستيك', 5),
      ('c1000000-0000-4000-8000-000000000003'::uuid,
        'عرض أغطية وعبوات', 'التسليم على دفعتين خلال أسبوع من اعتماد العينة.',
        'أبو قصي للتجارة', 8)
  ) as seed(quote_id, title, intro_text, customer_name, days_ago)
  on conflict (id) do nothing;

  insert into public.price_quote_items (
    id, company_id, price_quote_id, item_name, machine_name, production_hours,
    total_kg, machine_rent, note, usd_amount
  )
  select
    item.item_id, v_company_id, item.quote_id, item.item_name,
    item.machine_name, item.production_hours, item.total_kg,
    item.machine_rent, item.note, item.usd_amount
  from (
    values
      ('c2000000-0000-4000-8000-000000000001'::uuid,
        'c1000000-0000-4000-8000-000000000001'::uuid,
        'كوع لحام 25', 'ماكينة حقن 160 طن', 12.0::numeric, 450.0::numeric,
        180000::numeric, 'PVC رمادي، وزن القطعة التقريبي 75 غرام', 1250::numeric),
      ('c2000000-0000-4000-8000-000000000002'::uuid,
        'c1000000-0000-4000-8000-000000000001'::uuid,
        'وصلة مستقيمة قياس 25', 'ماكينة حقن 160 طن', 8.0::numeric, 280.0::numeric,
        120000::numeric, 'لون أبيض، التعبئة في أكياس 50 قطعة', 840::numeric),
      ('c2000000-0000-4000-8000-000000000003'::uuid,
        'c1000000-0000-4000-8000-000000000002'::uuid,
        'وصلة T قياس 32', 'ماكينة حقن 220 طن', 18.0::numeric, 720.0::numeric,
        290000::numeric, 'PP مقاوم للصدمات، عينة اعتماد قبل الإنتاج', 2100::numeric),
      ('c2000000-0000-4000-8000-000000000004'::uuid,
        'c1000000-0000-4000-8000-000000000002'::uuid,
        'محبس بلاستيكي صغير', 'ماكينة حقن 180 طن', 10.0::numeric, 360.0::numeric,
        160000::numeric, 'يشمل اختبار تركيب أولي', 1040::numeric),
      ('c2000000-0000-4000-8000-000000000005'::uuid,
        'c1000000-0000-4000-8000-000000000003'::uuid,
        'غطاء علبة 500 مل', 'ماكينة حقن 120 طن', 9.0::numeric, 330.0::numeric,
        105000::numeric, 'PP غذائي، لون شفاف', 970::numeric),
      ('c2000000-0000-4000-8000-000000000006'::uuid,
        'c1000000-0000-4000-8000-000000000003'::uuid,
        'علبة حفظ طعام 1 لتر', 'ماكينة حقن 220 طن', 16.0::numeric, 680.0::numeric,
        235000::numeric, 'الغطاء والعلبة يعبآن كلٌ على حدة', 1980::numeric)
  ) as item(
    item_id, quote_id, item_name, machine_name, production_hours, total_kg,
    machine_rent, note, usd_amount
  )
  on conflict (id) do nothing;

  -- Four invoices: three customer invoices (C series) and one products invoice (P).
  -- The customer invoice notes include the actual unified delivery-note numbers.
  insert into public.invoices (
    id, company_id, invoice_type, client_name, client_address, discount, notes,
    date, amount, usd_amount, delivery_note_reference,
    item_title, item_subtitle, item_reference, item_material_type,
    item_material_qty, item_quantity, item_weight, item_time,
    item_total_time, item_price
  )
  select
    invoice.invoice_id, v_company_id, invoice.invoice_type,
    invoice.client_name, invoice.client_address, invoice.discount,
    invoice.notes, current_date - invoice.days_ago, invoice.amount,
    invoice.usd_amount, invoice.delivery_note_reference,
    invoice.item_title, invoice.item_subtitle, invoice.item_reference,
    invoice.item_material_type, invoice.item_material_qty,
    invoice.item_quantity, invoice.item_weight, invoice.item_time,
    invoice.item_total_time, invoice.item_price
  from (
    values
      ('d1000000-0000-4000-8000-000000000001'::uuid, 'customer',
        'شركة الأوائل للتجهيزات', 'دمشق - القابون', 0::numeric,
        'مرتبط بإشعارات: ' ||
          (select string_agg('D-' || note.document_number::text, ', ' order by note.document_number)
          from public.delivery_notes note
          where note.id in (
            'b1000000-0000-4000-8000-000000000001'::uuid,
            'b1000000-0000-4000-8000-000000000002'::uuid
          )),
        10, 1912500::numeric, 1912500::numeric,
        (select 'مرتبط بإشعارات: ' ||
            string_agg('D-' || note.document_number::text, ', ' order by note.document_number)
        from public.delivery_notes note
        where note.id in (
          'b1000000-0000-4000-8000-000000000001'::uuid,
          'b1000000-0000-4000-8000-000000000002'::uuid
        )),
        'كوع لحام 25', 'PVC رمادي', 'DEMO-CUSTODY', 'PVC', '106.250 كغ',
        106.25::numeric, '106.250 كغ', '', '', 18000::numeric),
      ('d1000000-0000-4000-8000-000000000002'::uuid, 'customer',
        'مؤسسة النور للبلاستيك', 'حلب - الشيخ نجار', 44000::numeric,
        'مرتبط بإشعارات: ' ||
          (select string_agg('D-' || note.document_number::text, ', ' order by note.document_number)
          from public.delivery_notes note
          where note.id = 'b1000000-0000-4000-8000-000000000003'::uuid),
        7, 1540000::numeric, 1540000::numeric,
        (select 'مرتبط بإشعارات: D-' || note.document_number::text
        from public.delivery_notes note
        where note.id = 'b1000000-0000-4000-8000-000000000003'::uuid),
        'وصلة T قياس 32', 'PP - دفعة أولى', 'DEMO-CUSTODY', 'PP',
        '88.000 كغ', 88::numeric, '88.000 كغ', '', '', 18000::numeric),
      ('d1000000-0000-4000-8000-000000000003'::uuid, 'customer',
        'أبو قصي للتجارة', 'دمشق - شارع الثورة', 10000::numeric,
        'مرتبط بإشعارات: ' ||
          (select string_agg('D-' || note.document_number::text, ', ' order by note.document_number)
          from public.delivery_notes note
          where note.id in (
            'b1000000-0000-4000-8000-000000000004'::uuid,
            'b1000000-0000-4000-8000-000000000005'::uuid
          )),
        4, 1580000::numeric, 1580000::numeric,
        (select 'مرتبط بإشعارات: ' ||
            string_agg('D-' || note.document_number::text, ', ' order by note.document_number)
        from public.delivery_notes note
        where note.id in (
          'b1000000-0000-4000-8000-000000000004'::uuid,
          'b1000000-0000-4000-8000-000000000005'::uuid
        )),
        'غطاء علبة 500 مل', 'PP غذائي', 'DEMO-CUSTODY', 'PP',
        '79.500 كغ', 79.5::numeric, '79.500 كغ', '', '', 20000::numeric),
      ('d1000000-0000-4000-8000-000000000004'::uuid, 'products',
        'ورشة الشام الحديثة', 'دمشق - الميدان', 0::numeric,
        'فاتورة منتجات جاهزة من المستودع - بيانات عرض تجريبية.',
        2, 875000::numeric, 875000::numeric, null::text,
        'صندوق تخزين بلاستيك 20 لتر', 'منتج جاهز - لون أزرق',
        'DEMO-PRODUCT', 'HDPE', '35 قطعة', 35::numeric, '1.2 كغ/قطعة',
        '', '', 25000::numeric)
  ) as invoice(
    invoice_id, invoice_type, client_name, client_address, discount, notes,
    days_ago, amount, usd_amount, delivery_note_reference,
    item_title, item_subtitle, item_reference, item_material_type,
    item_material_qty, item_quantity, item_weight, item_time,
    item_total_time, item_price
  )
  on conflict (id) do nothing;

  -- Invoice item details. Skip existing invoice lines when re-running the file.
  insert into public.invoice_items (
    company_id, invoice_id, product_id, item_title, item_subtitle,
    item_reference, item_material_type, item_material_qty, item_weight,
    item_time, item_total_time, item_quantity, item_price
  )
  select v_company_id, item.invoice_id, null,
    item.item_title, item.item_subtitle, item.item_reference,
    item.item_material_type, item.item_material_qty, item.item_weight,
    item.item_time, item.item_total_time, item.item_quantity, item.item_price
  from (
    values
      ('d1000000-0000-4000-8000-000000000001'::uuid,
        'كوع لحام 25', 'PVC رمادي - إشعارا تسليم',
        (select string_agg('D-' || note.document_number::text, ', ' order by note.document_number)
        from public.delivery_notes note
        where note.id in (
          'b1000000-0000-4000-8000-000000000001'::uuid,
          'b1000000-0000-4000-8000-000000000002'::uuid
        )),
        'PVC', '106.250 كغ', '106.250 كغ', '', '', 106.25::numeric, 18000::numeric),
      ('d1000000-0000-4000-8000-000000000002'::uuid,
        'وصلة T قياس 32', 'PP - إشعار تسليم',
        (select 'D-' || note.document_number::text
        from public.delivery_notes note
        where note.id = 'b1000000-0000-4000-8000-000000000003'::uuid),
        'PP', '88.000 كغ', '88.000 كغ', '', '', 88::numeric, 18000::numeric),
      ('d1000000-0000-4000-8000-000000000003'::uuid,
        'غطاء علبة 500 مل', 'PP غذائي - إشعار تسليم',
        (select 'D-' || note.document_number::text
        from public.delivery_notes note
        where note.id = 'b1000000-0000-4000-8000-000000000004'::uuid),
        'PP', '31.500 كغ', '31.500 كغ', '', '', 31.5::numeric, 20000::numeric),
      ('d1000000-0000-4000-8000-000000000003'::uuid,
        'علبة حفظ طعام 1 لتر', 'طلب إضافي - إشعار تسليم',
        (select 'D-' || note.document_number::text
        from public.delivery_notes note
        where note.id = 'b1000000-0000-4000-8000-000000000005'::uuid),
        'PP', '48.000 كغ', '48.000 كغ', '', '', 48::numeric, 20000::numeric),
      ('d1000000-0000-4000-8000-000000000004'::uuid,
        'صندوق تخزين بلاستيك 20 لتر', 'منتج جاهز - لون أزرق', 'DEMO-PRODUCT',
        'HDPE', '35 قطعة', '1.2 كغ/قطعة', '', '', 35::numeric, 25000::numeric)
  ) as item(
    invoice_id, item_title, item_subtitle, item_reference,
    item_material_type, item_material_qty, item_weight, item_time,
    item_total_time, item_quantity, item_price
  )
  where not exists (
    select 1
    from public.invoice_items existing
    where existing.company_id = v_company_id
      and existing.invoice_id = item.invoice_id
      and existing.item_title = item.item_title
  );

  -- Link only the five explicitly seeded invoice notes; keep two notes unbilled.
  update public.delivery_notes note
  set invoice_id = links.invoice_id
  from (
    values
      ('b1000000-0000-4000-8000-000000000001'::uuid,
        'd1000000-0000-4000-8000-000000000001'::uuid),
      ('b1000000-0000-4000-8000-000000000002'::uuid,
        'd1000000-0000-4000-8000-000000000001'::uuid),
      ('b1000000-0000-4000-8000-000000000003'::uuid,
        'd1000000-0000-4000-8000-000000000002'::uuid),
      ('b1000000-0000-4000-8000-000000000004'::uuid,
        'd1000000-0000-4000-8000-000000000003'::uuid),
      ('b1000000-0000-4000-8000-000000000005'::uuid,
        'd1000000-0000-4000-8000-000000000003'::uuid)
  ) as links(note_id, invoice_id)
  where note.id = links.note_id
    and note.company_id = v_company_id;

  -- Seed verification counts, scoped to the validated demo company.
  select count(*)
  into v_count
  from public.customers customer
  where customer.company_id = v_company_id
    and customer.name in (
    'شركة الأوائل للتجهيزات', 'مؤسسة النور للبلاستيك',
    'أبو قصي للتجارة', 'ورشة الشام الحديثة'
  );
  raise notice 'customers: %', v_count;

  select count(*)
  into v_count
  from public.delivery_notes note
  where note.company_id = v_company_id
    and note.id::text like 'b1000000-%';
  raise notice 'delivery_notes: %', v_count;

  select count(*)
  into v_count
  from public.price_quotes quote
  where quote.company_id = v_company_id
    and quote.id::text like 'c1000000-%';
  raise notice 'price_quotes: %', v_count;

  select count(*)
  into v_count
  from public.invoices invoice
  where invoice.company_id = v_company_id
    and invoice.id::text like 'd1000000-%';
  raise notice 'invoices: %', v_count;

  for v_report in
    select
      'D-' || note.document_number::text as delivery_note,
      note.customer_name,
      note.product_name,
      case when note.invoice_id is null then 'غير مفوتر' else 'مفوتر' end as billing_status,
      case when note.signature_signed_at is null then 'بانتظار التوقيع' else 'موقّع' end
        as signature_status
    from public.delivery_notes note
    where note.company_id = v_company_id
      and note.id::text like 'b1000000-%'
    order by note.document_number
  loop
    raise notice '%, %, %, %, %',
      v_report.delivery_note,
      v_report.customer_name,
      v_report.product_name,
      v_report.billing_status,
      v_report.signature_status;
  end loop;

  for v_report in
    select
      case when invoice.invoice_type = 'products' then 'P-' else 'C-' end ||
        invoice.invoice_number::text as invoice_number,
      invoice.client_name,
      invoice.amount,
      invoice.notes
    from public.invoices invoice
    where invoice.company_id = v_company_id
      and invoice.id::text like 'd1000000-%'
    order by invoice.invoice_type, invoice.invoice_number
  loop
    raise notice '%, %, %, %',
      v_report.invoice_number,
      v_report.client_name,
      v_report.amount,
      v_report.notes;
  end loop;

  end;
  $$;

  commit;
