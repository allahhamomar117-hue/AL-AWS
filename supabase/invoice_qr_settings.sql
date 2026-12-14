alter table public.app_settings
  add column if not exists qr_code_data text,
  add column if not exists qr_code_enabled boolean not null default true;