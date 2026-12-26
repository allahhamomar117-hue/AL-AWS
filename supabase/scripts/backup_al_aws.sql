-- Step 2. Run after inspect_al_aws.sql, with application writes paused.
-- A one-time, private snapshot of all al-aws application rows, outside Git.
-- Never expose this schema via the API. Storage objects are not modified.
begin;
set local search_path = pg_catalog, pg_temp;
set local row_security = off;
set local lock_timeout = '5s';

-- Deliberately fail on an existing backup. Never overwrite a recovery copy.
create schema al_aws_before_reset;
revoke all on schema al_aws_before_reset from public, anon, authenticated, service_role;

create table al_aws_before_reset.manifest (
  table_name text primary key,
  row_count bigint not null,
  captured_at timestamptz not null default now(),
  reset_at timestamptz,
  rows_after bigint,
  delete_order integer,
  reset_values jsonb,
  id_sequence text,
  last_value bigint,
  is_called boolean,
  restarted boolean not null default false
);

do $backup$
declare
  tenant uuid;
  tables text[];
  tbl text;
  scope_column text;
  copied bigint;
  expected bigint;
  seq regclass;
  seq_state record;
begin
  -- Include new public tables in the inspection, never silently omit one.
  select array_agg(relname order by relname) into tables from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','m','f')
      and not exists (select from pg_depend d where d.classid = 'pg_class'::regclass
                      and d.objid = c.oid and d.deptype = 'e');
  foreach tbl in array tables loop
    execute format('lock table public.%I in share mode', tbl);
  end loop;

  select id into strict tenant from public.companies
    where slug = 'al-aws' and is_demo is false;

  foreach tbl in array tables loop
    scope_column := case when tbl = 'companies' then 'id' else 'company_id' end;
    execute format('create table al_aws_before_reset.%I as
                    select * from public.%I where %I = $1', tbl, tbl, scope_column)
      using tenant;
    execute format('select count(*) from al_aws_before_reset.%I', tbl) into copied;
    execute format('select count(*) from public.%I where %I = $1', tbl, scope_column)
      into expected using tenant;
    if copied <> expected then
      raise exception 'Backup count mismatch for %', tbl;
    end if;
    insert into al_aws_before_reset.manifest(table_name, row_count) values (tbl, copied);
    seq := pg_get_serial_sequence(format('public.%I', tbl), 'id')::regclass;
    if seq is not null then
      execute format('select last_value, is_called from %s', seq) into seq_state;
      update al_aws_before_reset.manifest
        set id_sequence = seq::text, last_value = seq_state.last_value,
            is_called = seq_state.is_called
        where table_name = tbl;
    end if;
  end loop;
end
$backup$;

revoke all on all tables in schema al_aws_before_reset from public, anon, authenticated, service_role;
select table_name, row_count, captured_at from al_aws_before_reset.manifest order by table_name;
commit;
