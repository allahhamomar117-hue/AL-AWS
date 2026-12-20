ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS usd_amount numeric;

UPDATE public.expenses
SET usd_amount = amount
WHERE usd_amount IS NULL;

ALTER TABLE public.employee_transactions
  ADD COLUMN IF NOT EXISTS usd_amount numeric;

UPDATE public.employee_transactions
SET usd_amount = amount
WHERE usd_amount IS NULL;

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS usd_amount numeric;

UPDATE public.invoices
SET usd_amount = amount
WHERE usd_amount IS NULL;

ALTER TABLE public.customer_transactions
  ADD COLUMN IF NOT EXISTS usd_amount numeric;

UPDATE public.customer_transactions
SET usd_amount = amount
WHERE usd_amount IS NULL;