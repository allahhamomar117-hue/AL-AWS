ALTER TABLE public.price_quotes
  ADD COLUMN IF NOT EXISTS currency text
    CHECK (currency IS NULL OR currency IN ('$','ل.س')),
  ADD COLUMN IF NOT EXISTS exchange_rate numeric(14, 4);

ALTER TABLE public.price_quote_items
  ADD COLUMN IF NOT EXISTS usd_amount numeric(14, 2);