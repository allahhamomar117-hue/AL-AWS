begin;

create unique index if not exists delivery_notes_id_company_unique_idx
  on public.delivery_notes(id, company_id);

alter table public.invoices
  add column if not exists delivery_note_id uuid,
  add column if not exists delivery_note_reference text,
  add column if not exists delivery_signature_data_url text,
  add column if not exists delivery_signer_name text,
  add column if not exists delivery_signed_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'invoices_delivery_note_company_fkey'
      and conrelid = 'public.invoices'::regclass
  ) then
    alter table public.invoices
      add constraint invoices_delivery_note_company_fkey
      foreign key (delivery_note_id, company_id)
      references public.delivery_notes(id, company_id)
      on delete set null (delivery_note_id);
  end if;
end;
$$;

create unique index if not exists invoices_company_delivery_note_unique_idx
  on public.invoices(company_id, delivery_note_id)
  where delivery_note_id is not null;

commit;