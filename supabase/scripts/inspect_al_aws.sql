-- Step 1. Run in the real project's SQL editor, then repeat after reset.
-- Read-only. Returns aggregate counts and metadata without customer records.
-- Review the target UUID, tables, dependencies, triggers and numbering before reset.
begin read only;
set local search_path = pg_catalog, pg_temp;
set local row_security = off;

with relations as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r', 'p', 'v', 'm', 'f', 'S')
)
select
  (select jsonb_build_object(
     'company_id', c.id, 'name', c.name, 'slug', c.slug, 'is_demo', c.is_demo,
     'customers', (select count(*) from public.customers where company_id = c.id),
     'unsettled_customers', (select count(*) from public.customers where company_id = c.id
                             and (balance is distinct from 0 or last_payment is not null)),
     'products', (select count(*) from public.products where company_id = c.id),
     'images', (select count(*) from public.products
                where company_id = c.id and nullif(btrim(image), '') is not null),
     'nonzero_products', (select count(*) from public.products
                          where company_id = c.id and stock is distinct from 0),
     'nonzero_materials', (select count(*) from public.materials
                           where company_id = c.id and amount is distinct from 0),
     'nonzero_dyes', (select count(*) from public.dyes
                      where company_id = c.id and amount is distinct from 0),
     'invoices', (select count(*) from public.invoices where company_id = c.id),
     'next_customer_invoice', (select coalesce(max(invoice_number), 0) + 1
                               from public.invoices where company_id = c.id and invoice_type = 'customer'),
     'next_product_invoice', (select coalesce(max(invoice_number), 0) + 1
                              from public.invoices where company_id = c.id and invoice_type = 'products'),
     'next_quote', (select coalesce(max(document_number), 0) + 1
                    from public.price_quotes where company_id = c.id),
     'next_delivery', (select coalesce(max(document_number), 0) + 1
                       from public.delivery_notes where company_id = c.id))
   from public.companies c where c.slug = 'al-aws' and c.is_demo is false) as target,
  to_regnamespace('al_aws_before_reset') is not null as backup_already_exists,
  (select jsonb_object_agg(r.relname, jsonb_build_object(
     'kind', r.relkind, 'rls', r.relrowsecurity,
     'columns', (select jsonb_object_agg(a.attname, jsonb_strip_nulls(jsonb_build_object(
       'type', format_type(a.atttypid, a.atttypmod), 'required', a.attnotnull,
       'default', pg_get_expr(d.adbin, d.adrelid),
       'identity', nullif(a.attidentity, ''), 'generated', nullif(a.attgenerated, '')
     ))) from pg_attribute a
     left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
     where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped),
     'view', case when r.relkind in ('v','m') then pg_get_viewdef(r.oid) end
   )) from relations r) as relations,
  (select jsonb_agg(jsonb_build_object('table', k.conrelid::regclass::text,
     'name', k.conname, 'definition', pg_get_constraintdef(k.oid))
     order by k.conrelid, k.conname)
   from pg_constraint k
   where k.conrelid in (select oid from relations)
      or k.confrelid in (select oid from relations)) as constraints_including_inbound_fks,
  (select jsonb_agg(pg_get_triggerdef(t.oid) order by t.tgname)
   from pg_trigger t where not t.tgisinternal
     and t.tgrelid in (select oid from relations)) as triggers,
  (select jsonb_agg(indexdef order by indexname)
   from pg_indexes where schemaname = 'public') as indexes,
  (select jsonb_agg(to_jsonb(s)) from pg_sequences s
   where s.schemaname = 'public') as sequences;
commit;
