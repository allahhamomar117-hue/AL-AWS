begin;

alter table public.delivery_notes
  add column if not exists invoice_id uuid
  references public.invoices(id)
  on delete set null;

update public.delivery_notes as note
set invoice_id = invoice.id
from public.invoices as invoice
where invoice.delivery_note_id = note.id
  and note.invoice_id is null;

create index if not exists delivery_notes_invoice_id_idx
  on public.delivery_notes(invoice_id);

commit;
