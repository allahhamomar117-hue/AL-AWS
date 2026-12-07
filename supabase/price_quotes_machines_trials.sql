begin;

create table if not exists public.machines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  tonnage numeric(10, 2) not null default 0 check (tonnage >= 0),
  default_hourly_rate numeric(12, 2) not null default 0
    check (default_hourly_rate >= 0),
  created_at timestamptz not null default now(),
  unique (company_id, name, tonnage),
  unique (id, company_id)
);

create table if not exists public.price_quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title text not null,
  intro_text text not null default '',
  customer_name text not null,
  quote_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (id, company_id)
);

create table if not exists public.price_quote_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  price_quote_id uuid not null,
  item_name text not null,
  machine_name text not null,
  production_hours numeric(12, 3) not null check (production_hours > 0),
  total_kg numeric(12, 3) not null check (total_kg >= 0),
  machine_rent numeric(12, 3) not null check (machine_rent >= 0),
  note text,
  created_at timestamptz not null default now(),
  constraint price_quote_items_quote_company_fkey
    foreign key (price_quote_id, company_id)
    references public.price_quotes(id, company_id) on delete cascade
);

create table if not exists public.mold_trials (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_name text not null,
  mold_name text not null,
  machine_name text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null check (currency in ('$','ل.س')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('paid', 'unpaid')),
  trial_date date not null default current_date,
  technical_note text,
  created_at timestamptz not null default now()
);

create index if not exists machines_company_id_idx
  on public.machines(company_id);
create index if not exists price_quotes_company_date_idx
  on public.price_quotes(company_id, quote_date desc);
create index if not exists price_quote_items_quote_idx
  on public.price_quote_items(company_id, price_quote_id);
create index if not exists mold_trials_company_date_idx
  on public.mold_trials(company_id, trial_date desc);

alter table public.machines enable row level security;
alter table public.price_quotes enable row level security;
alter table public.price_quote_items enable row level security;
alter table public.mold_trials enable row level security;

drop policy if exists machines_tenant_select on public.machines;
create policy machines_tenant_select
  on public.machines for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists machines_tenant_insert on public.machines;
create policy machines_tenant_insert
  on public.machines for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists machines_tenant_update on public.machines;
create policy machines_tenant_update
  on public.machines for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists machines_tenant_delete on public.machines;
create policy machines_tenant_delete
  on public.machines for delete to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists machines_demo_public_select on public.machines;
create policy machines_demo_public_select
  on public.machines for select to anon
  using (company_id = public.get_demo_company_id());

drop policy if exists price_quotes_tenant_select on public.price_quotes;
create policy price_quotes_tenant_select
  on public.price_quotes for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists price_quotes_tenant_insert on public.price_quotes;
create policy price_quotes_tenant_insert
  on public.price_quotes for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists price_quotes_tenant_update on public.price_quotes;
create policy price_quotes_tenant_update
  on public.price_quotes for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists price_quotes_tenant_delete on public.price_quotes;
create policy price_quotes_tenant_delete
  on public.price_quotes for delete to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists price_quotes_demo_public_select on public.price_quotes;
create policy price_quotes_demo_public_select
  on public.price_quotes for select to anon
  using (company_id = public.get_demo_company_id());

drop policy if exists price_quote_items_tenant_select on public.price_quote_items;
create policy price_quote_items_tenant_select
  on public.price_quote_items for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists price_quote_items_tenant_insert on public.price_quote_items;
create policy price_quote_items_tenant_insert
  on public.price_quote_items for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists price_quote_items_tenant_update on public.price_quote_items;
create policy price_quote_items_tenant_update
  on public.price_quote_items for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists price_quote_items_tenant_delete on public.price_quote_items;
create policy price_quote_items_tenant_delete
  on public.price_quote_items for delete to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists price_quote_items_demo_public_select on public.price_quote_items;
create policy price_quote_items_demo_public_select
  on public.price_quote_items for select to anon
  using (company_id = public.get_demo_company_id());

drop policy if exists mold_trials_tenant_select on public.mold_trials;
create policy mold_trials_tenant_select
  on public.mold_trials for select to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );
drop policy if exists mold_trials_tenant_insert on public.mold_trials;
create policy mold_trials_tenant_insert
  on public.mold_trials for insert to authenticated
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists mold_trials_tenant_update on public.mold_trials;
create policy mold_trials_tenant_update
  on public.mold_trials for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists mold_trials_tenant_delete on public.mold_trials;
create policy mold_trials_tenant_delete
  on public.mold_trials for delete to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'SUPER_ADMIN')
    and not exists (
      select 1 from public.companies c
      where c.id = company_id and c.is_demo
    )
  );
drop policy if exists mold_trials_demo_public_select on public.mold_trials;
create policy mold_trials_demo_public_select
  on public.mold_trials for select to anon
  using (company_id = public.get_demo_company_id());

commit;