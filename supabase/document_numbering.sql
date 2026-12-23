begin;

-- Apply after price_quotes_machines_trials.sql and delivery_notes.sql.
alter table public.invoices
  add column if not exists invoice_type text not null default 'customer';
alter table public.price_quotes
  add column if not exists document_number bigint;
alter table public.delivery_notes
  add column if not exists document_number bigint;

update public.invoices invoice
set invoice_type = 'products'
where exists (
    select 1
    from public.invoice_items item
    where item.invoice_id = invoice.id
      and item.company_id = invoice.company_id
      and item.product_id is not null
  );

with existing_invoice_max as (
  select company_id, invoice_type, coalesce(max(invoice_number), 0) as max_number
  from public.invoices
  group by company_id, invoice_type
), missing_invoice_numbers as (
  select
    invoice.id,
    existing_invoice_max.max_number + row_number() over (
      partition by invoice.company_id, invoice.invoice_type
      order by invoice.date, invoice.created_at, invoice.id
    ) as assigned_number
  from public.invoices invoice
  join existing_invoice_max
    on existing_invoice_max.company_id = invoice.company_id
    and existing_invoice_max.invoice_type = invoice.invoice_type
  where invoice.invoice_number is null
)
update public.invoices invoice
set invoice_number = missing_invoice_numbers.assigned_number
from missing_invoice_numbers
where invoice.id = missing_invoice_numbers.id;

with existing_quote_max as (
  select company_id, coalesce(max(document_number), 0) as max_number
  from public.price_quotes
  group by company_id
), missing_quote_numbers as (
  select
    quote.id,
    existing_quote_max.max_number + row_number() over (
      partition by quote.company_id
      order by quote.created_at, quote.id
    ) as assigned_number
  from public.price_quotes quote
  join existing_quote_max
    on existing_quote_max.company_id = quote.company_id
  where quote.document_number is null
)
update public.price_quotes quote
set document_number = missing_quote_numbers.assigned_number
from missing_quote_numbers
where quote.id = missing_quote_numbers.id;

with existing_delivery_max as (
  select company_id, coalesce(max(document_number), 0) as max_number
  from public.delivery_notes
  group by company_id
), missing_delivery_numbers as (
  select
    note.id,
    existing_delivery_max.max_number + row_number() over (
      partition by note.company_id
      order by note.created_at, note.id
    ) as assigned_number
  from public.delivery_notes note
  join existing_delivery_max
    on existing_delivery_max.company_id = note.company_id
  where note.document_number is null
)
update public.delivery_notes note
set document_number = missing_delivery_numbers.assigned_number
from missing_delivery_numbers
where note.id = missing_delivery_numbers.id;

alter table public.invoices
  drop constraint if exists invoices_invoice_type_check;
alter table public.invoices
  add constraint invoices_invoice_type_check
  check (invoice_type in ('customer', 'products'));

do $$
declare
  unique_constraint_name text;
begin
  for unique_constraint_name in
    select constraint_row.conname
    from pg_constraint constraint_row
    where constraint_row.conrelid = 'public.invoices'::regclass
      and constraint_row.contype = 'u'
      and array(
        select attribute_row.attname::text
        from unnest(constraint_row.conkey) as key_column(attnum)
        join pg_attribute attribute_row
          on attribute_row.attrelid = constraint_row.conrelid
          and attribute_row.attnum = key_column.attnum
        order by attribute_row.attname::text
      ) = array['company_id', 'invoice_number']::text[]
  loop
    execute format(
      'alter table public.invoices drop constraint %I',
      unique_constraint_name
    );
  end loop;
end;
$$;

create unique index if not exists invoices_company_type_number_key
  on public.invoices(company_id, invoice_type, invoice_number);
create unique index if not exists price_quotes_company_number_key
  on public.price_quotes(company_id, document_number);
create unique index if not exists delivery_notes_company_number_key
  on public.delivery_notes(company_id, document_number);

create or replace function public.assign_document_number()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  document_type text;
  next_number bigint;
begin
  if tg_table_name = 'invoices' then
    document_type := coalesce(nullif(new.invoice_type, ''), 'customer');
    if document_type not in ('customer', 'products') then
      raise exception 'نوع الفاتورة غير صالح.';
    end if;
    new.invoice_type := document_type;
  else
    document_type := case
      when tg_table_name = 'price_quotes' then 'quotation'
      else 'delivery'
    end;
  end if;

  perform pg_advisory_xact_lock(
    hashtext(new.company_id::text),
    hashtext(tg_table_name || ':' || document_type)
  );

  if tg_table_name = 'invoices' then
    select coalesce(max(invoice_number), 0) + 1
      into next_number
    from public.invoices
    where company_id = new.company_id
      and invoice_type = document_type;
    new.invoice_number := next_number;
  elsif tg_table_name = 'price_quotes' then
    select coalesce(max(document_number), 0) + 1
      into next_number
    from public.price_quotes
    where company_id = new.company_id;
    new.document_number := next_number;
  else
    select coalesce(max(document_number), 0) + 1
      into next_number
    from public.delivery_notes
    where company_id = new.company_id;
    new.document_number := next_number;
  end if;

  return new;
end;
$$;

drop trigger if exists invoices_assign_document_number on public.invoices;
create trigger invoices_assign_document_number
  before insert on public.invoices
  for each row execute function public.assign_document_number();

drop trigger if exists price_quotes_assign_document_number on public.price_quotes;
create trigger price_quotes_assign_document_number
  before insert on public.price_quotes
  for each row execute function public.assign_document_number();

drop trigger if exists delivery_notes_assign_document_number on public.delivery_notes;
create trigger delivery_notes_assign_document_number
  before insert on public.delivery_notes
  for each row execute function public.assign_document_number();

commit;
