begin;

alter table public.molds
  add column if not exists customer_name text;

create index if not exists molds_company_customer_name_idx
  on public.molds(company_id, customer_name)
  where customer_name is not null;

commit;