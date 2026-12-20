begin;

alter table public.delivery_notes
  add column if not exists signature_data_url text,
  add column if not exists signature_name text,
  add column if not exists signature_signed_at timestamptz;

drop policy if exists delivery_notes_tenant_update on public.delivery_notes;
create policy delivery_notes_tenant_update
  on public.delivery_notes for update to authenticated
  using (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  )
  with check (
    company_id = public.get_my_company_id()
    and public.is_my_company_active()
    and public.get_my_role() in ('ADMIN', 'STAFF', 'SUPER_ADMIN')
  );

commit;