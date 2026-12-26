-- Step 3 ONLY after reviewing inspect_al_aws.sql and committing backup_al_aws.sql.
-- Replace NULL below in a private copy with the inspected company UUID in quotes.
-- Keep writes paused. Run the entire file as the backup owner. Any error rolls back.
-- Repeat inspect_al_aws.sql and reload open tabs to refresh in-memory queries.
begin;
set local search_path = pg_catalog, pg_temp;
set local row_security = off;
set local lock_timeout = '5s';

do $reset$
declare
  tenant constant uuid := NULL;
  -- Children before parents. Purchases live in expenses and inventory adjustments.
  history constant text[] := array[
    'invoice_item_returns', 'invoice_items', 'customer_transactions',
    'delivery_notes', 'invoices', 'price_quote_items', 'price_quotes',
    'customer_material_deposits', 'production_runs', 'product_stock_adjustments',
    'inventory_stock_adjustments', 'employee_transactions', 'expenses',
    'molds_activation_logs', 'mold_trials', 'mold_work_orders'
  ];
  retained constant text[] := array[
    'companies', 'company_users', 'app_settings', 'invoice_settings', 'customers',
    'products', 'materials', 'dyes', 'employees', 'machines', 'molds'
  ];
  -- Sales in the current app are derived from invoice_items. Include any legacy
  -- stored counters that actually exist. Do not clear prices, limits or specs.
  changes constant jsonb := '{
    "customers": {"balance":0,"last_payment":null,"opening_balance":0,"debt":0,"credit":0,"amount_due":0},
    "products": {"stock":0,"quantity":0,"sales_count":0,"sold_quantity":0,"total_sold":0,"total_sales":0},
    "materials": {"amount":0},
    "dyes": {"amount":0},
    "invoice_settings": {"invoice_counter":1}
  }';
  tbl text;
  scope_column text;
  unreviewed text;
  fk record;
  mismatch boolean;
  patch jsonb;
  assignments text;
  backup_count bigint;
  count_after bigint;
  seq regclass;
  restart_id boolean;
begin
  if tenant is null then
    raise exception 'Set the al-aws company UUID from inspect_al_aws.sql in a private copy';
  end if;
  lock table al_aws_before_reset.manifest in exclusive mode;
  if exists (select from al_aws_before_reset.manifest where reset_at is not null) then
    raise exception 'This snapshot has already been used';
  end if;
  if not exists (select from al_aws_before_reset.companies
                 where id = tenant and slug = 'al-aws' and is_demo is false) then
    raise exception 'Backup does not match the selected al-aws company';
  end if;

  -- Refuse new or unsupported relations, including stored reports. Never guess
  -- which company owns an unknown log, notification or order table.
  select string_agg(c.relname, ', ') into unreviewed
  from pg_class c where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r','p','m','f')
    and not exists (select from pg_depend d where d.classid = 'pg_class'::regclass
                    and d.objid = c.oid and d.deptype = 'e')
    and (c.relkind <> 'r' or c.relname <> all(history || retained));
  if unreviewed is not null then
    raise exception 'Review unclassified tables before reset: %', unreviewed;
  end if;
  for tbl in select unnest(history || retained) order by 1 loop
    execute format('lock table public.%I in share row exclusive mode', tbl);
    execute format('lock table al_aws_before_reset.%I in share mode', tbl);
  end loop;
  if not exists (select from public.companies
                 where id = tenant and slug = 'al-aws' and is_demo is false) then
    raise exception 'Target company has changed or is a demo';
  end if;

  -- Compare complete row multisets, including image URLs, under the write locks.
  foreach tbl in array history || retained loop
    scope_column := case when tbl = 'companies' then 'id' else 'company_id' end;
    execute format('
      with live as (select to_jsonb(t) from public.%1$I t where %2$I = $1),
           saved as (select to_jsonb(b) from al_aws_before_reset.%1$I b)
      select exists ((table live except all table saved)
                     union all (table saved except all table live))', tbl, scope_column)
      into mismatch using tenant;
    execute format('select count(*) from al_aws_before_reset.%I', tbl) into backup_count;
    if mismatch or not exists (select from al_aws_before_reset.manifest
                               where table_name = tbl and row_count = backup_count) then
      raise exception 'Backup missing or stale for %. Take a fresh snapshot', tbl;
    end if;
  end loop;

  -- Reject unreviewed UPDATE / DELETE triggers with possible side effects.
  select string_agg(pg_get_triggerdef(t.oid), ', ') into unreviewed
    from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where c.relnamespace = 'public'::regnamespace
      and not t.tgisinternal and t.tgenabled in ('O','A')
      and ((c.relname = any(history) and (t.tgtype & 8) <> 0)
        or ((changes ? c.relname::text or c.relname in ('invoices','delivery_notes'))
            and (t.tgtype & 16) <> 0));
  if unreviewed is not null then
    raise exception 'Review these triggers before proceeding: %', unreviewed;
  end if;

  -- Resolve the two nullable invoice <-> delivery links without disabling FKs.
  update public.invoices set delivery_note_id = null
    where company_id = tenant and delivery_note_id is not null;
  update public.delivery_notes set invoice_id = null
    where company_id = tenant and invoice_id is not null;

  foreach tbl in array history loop
    -- All children should be gone. A surviving reference (even from a different
    -- schema or company) must abort instead of cascading or nulling another row.
    for fk in
      select k.conrelid::regclass as child, k.conname,
             string_agg(format('child.%I = parent.%I', a.attname, b.attname), ' and ') as join_on
      from pg_constraint k
      cross join lateral unnest(k.conkey, k.confkey) cols(src, dst)
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = cols.src
      join pg_attribute b on b.attrelid = k.confrelid and b.attnum = cols.dst
      where k.contype = 'f' and k.confrelid = format('public.%I', tbl)::regclass
      group by k.oid, k.conrelid, k.conname
    loop
      execute format('lock table %s in share mode', fk.child);
      execute format('select exists (select from %s child join public.%I parent on %s
                      where parent.company_id = $1)', fk.child, tbl, fk.join_on)
        into mismatch using tenant;
      if mismatch then
        raise exception 'Surviving reference from % via % to %', fk.child, fk.conname, tbl;
      end if;
    end loop;
    execute format('delete from public.%I where company_id = $1', tbl) using tenant;
  end loop;

  -- Update only reviewed columns. Every other value must match the snapshot,
  -- including product images, customer phones, salaries and machine settings.
  foreach tbl in array retained loop
    select coalesce(jsonb_object_agg(key, value), '{}'),
           string_agg(format('%I = %L', key, value #>> '{}'), ', ')
      into patch, assignments
    from jsonb_each(changes -> tbl)
    join pg_attribute a on a.attrelid = format('public.%I', tbl)::regclass
      and a.attname = key and a.attnum > 0 and not a.attisdropped;
    if assignments is not null then
      execute format('update public.%I set %s where company_id = $1', tbl, assignments)
        using tenant;
    end if;
    scope_column := case when tbl = 'companies' then 'id' else 'company_id' end;
    execute format('
      with live as (select to_jsonb(t) from public.%1$I t where %2$I = $1),
           expected as (select to_jsonb(b) || $2 from al_aws_before_reset.%1$I b)
      select exists ((table live except all table expected)
                     union all (table expected except all table live))', tbl, scope_column)
      into mismatch using tenant, patch;
    if mismatch then
      raise exception 'Unexpected change or nonzero value in %', tbl;
    end if;
    update al_aws_before_reset.manifest set reset_values = patch where table_name = tbl;
  end loop;
  -- These fields are required by the live application, not optional counters.
  if exists (select from public.customers where company_id = tenant
                and (balance is distinct from 0 or last_payment is not null))
     or exists (select from public.products where company_id = tenant and stock is distinct from 0)
     or exists (select from public.materials where company_id = tenant and amount is distinct from 0)
     or exists (select from public.dyes where company_id = tenant and amount is distinct from 0)
  then
    raise exception 'Balance or inventory verification failed';
  end if;

  -- document_numbering.sql uses per-company MAX + 1 (C-1, P-1, Q-1, D-1).
  -- UUIDs have no sequence. Restart only owned IDs of now globally empty tables,
  -- transactionally, and skip sequences referenced by other column defaults.
  foreach tbl in array history || retained loop
    scope_column := case when tbl = 'companies' then 'id' else 'company_id' end;
    execute format('select count(*) from public.%I where %I = $1', tbl, scope_column)
      into count_after using tenant;
    restart_id := false;
    if tbl = any(history) then
      if count_after <> 0 then
        raise exception 'Remaining operational rows in %', tbl;
      end if;
      seq := pg_get_serial_sequence(format('public.%I', tbl), 'id')::regclass;
      if seq is not null and not exists (
        select from pg_depend d join pg_attrdef a on a.oid = d.objid
        where d.refclassid = 'pg_class'::regclass and d.refobjid = seq
          and d.classid = 'pg_attrdef'::regclass
          and (a.adrelid <> format('public.%I', tbl)::regclass
               or a.adnum <> (select attnum from pg_attribute where attrelid = a.adrelid and attname = 'id'))
      ) then
        execute format('
          select not exists (select from public.%I)
            and exists (select from al_aws_before_reset.manifest m, %s s
                        where m.table_name = $1 and m.id_sequence = $2
                          and m.row_count > 0 and m.last_value = s.last_value
                          and m.is_called = s.is_called)', tbl, seq)
          into restart_id using tbl, seq::text;
        if restart_id then
          execute format('alter sequence %s restart', seq);
        end if;
      end if;
    end if;
    update al_aws_before_reset.manifest
      set rows_after = count_after, reset_at = now(),
          delete_order = array_position(history, tbl), restarted = restart_id
      where table_name = tbl;
  end loop;
end
$reset$;

select table_name, row_count as rows_before, rows_after, reset_values, restarted, reset_at
from al_aws_before_reset.manifest order by table_name;
commit;
