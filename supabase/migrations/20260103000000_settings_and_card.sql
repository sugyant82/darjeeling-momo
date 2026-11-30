-- ----------------------------------------------------------------------------
-- App settings (staff-editable key/value) + card metadata on orders.
-- ----------------------------------------------------------------------------

-- Small key/value store for business settings staff can adjust at runtime
-- (e.g. the customer support phone shown on the order confirmation screen).
create table public.app_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

-- Anyone may read settings (the support number appears on the customer order
-- screen); only staff may change them.
create policy app_settings_read on public.app_settings for select using (true);
create policy app_settings_write on public.app_settings for all
  using (public.is_staff()) with check (public.is_staff());

insert into public.app_settings (key, value) values
  ('support_phone', '0278024729')
on conflict (key) do nothing;

-- Card brand / last-4 captured from Stripe on payment, for the receipt. Null in
-- mock mode (and for non-card methods); the receipt falls back to "Credit Card".
alter table public.orders
  add column if not exists card_brand text,
  add column if not exists card_last4 text;
