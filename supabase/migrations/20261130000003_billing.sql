-- Plans, subscriptions, payments, invoices, coupons, platform settings.

create type public.subscription_status as enum ('trialing','active','past_due','canceled','expired');
create type public.billing_cycle as enum ('monthly','yearly');
create type public.payment_status as enum ('pending','paid','failed','refunded','canceled');
create type public.invoice_status as enum ('draft','issued','paid','void');

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_]{2,30}$'),
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  price_monthly_minor int not null default 0 check (price_monthly_minor >= 0),
  price_yearly_minor int not null default 0 check (price_yearly_minor >= 0),
  currency text not null default 'SAR',
  max_branches int check (max_branches > 0),        -- null = unlimited
  max_products int check (max_products > 0),        -- null = unlimited
  max_staff int check (max_staff > 0),              -- null = unlimited (excludes owner)
  trial_days int not null default 0 check (trial_days between 0 and 90),
  is_active boolean not null default true,
  is_public boolean not null default true,
  is_default_free boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index plans_single_default_free on public.plans(is_default_free) where is_default_free;
create trigger plans_updated_at before update on public.plans
  for each row execute function private.set_updated_at();

-- Feature keys used by the application and enforced in SQL:
--   online_orders, kds, staff_management, basic_reports, advanced_reports,
--   branch_reports, advanced_customization, remove_branding
create table public.plan_features (
  plan_id uuid not null references public.plans(id) on delete cascade,
  feature_key text not null check (feature_key ~ '^[a-z_]{2,40}$'),
  enabled boolean not null default true,
  primary key (plan_id, feature_key)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code extensions.citext not null unique check (char_length(code::text) between 3 and 30),
  percent_off int check (percent_off between 1 and 100),
  amount_off_minor int check (amount_off_minor > 0),
  max_redemptions int check (max_redemptions > 0),
  redeemed_count int not null default 0,
  valid_until timestamptz,
  plan_codes text[] not null default '{}',   -- empty = all plans
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((percent_off is null) <> (amount_off_minor is null))
);

-- One current subscription row per organization; history lives in subscription_events.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status public.subscription_status not null,
  billing_cycle public.billing_cycle not null default 'monthly',
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  grace_days int not null default 7 check (grace_days between 0 and 60),
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  discount_percent int not null default 0 check (discount_percent between 0 and 100),
  coupon_id uuid references public.coupons(id) on delete set null,
  trial_used boolean not null default false,
  -- a paid plan the organization asked for, awaiting payment confirmation
  pending_plan_id uuid references public.plans(id),
  pending_billing_cycle public.billing_cycle,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);
create index subscriptions_period_end_idx on public.subscriptions(current_period_end);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function private.set_updated_at();

create table public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  event_type text not null,
  data jsonb not null default '{}'::jsonb,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index subscription_events_org_idx on public.subscription_events(org_id, created_at desc);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  number text not null unique,
  plan_id uuid references public.plans(id),
  billing_cycle public.billing_cycle,
  subtotal_minor int not null check (subtotal_minor >= 0),
  discount_minor int not null default 0 check (discount_minor >= 0),
  tax_minor int not null default 0 check (tax_minor >= 0),
  total_minor int not null check (total_minor >= 0),
  currency text not null default 'SAR',
  status public.invoice_status not null default 'issued',
  period_start timestamptz,
  period_end timestamptz,
  issued_at timestamptz not null default now(),
  due_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create index invoices_org_idx on public.invoices(org_id, issued_at desc);
create sequence public.invoice_number_seq start 1001;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete set null,
  amount_minor int not null check (amount_minor > 0),
  currency text not null default 'SAR',
  provider text not null default 'manual' check (provider in ('manual','moyasar','tap')),
  provider_reference text,
  method text check (method in ('bank_transfer','cash','card','other')),
  status public.payment_status not null default 'pending',
  paid_at timestamptz,
  recorded_by uuid references auth.users(id) on delete set null,
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  unique (provider, provider_reference)
);
create index payments_org_idx on public.payments(org_id, created_at desc);
create index payments_paid_idx on public.payments(paid_at) where status = 'paid';

create table public.platform_settings (
  key text primary key check (key ~ '^[a-z_.]{2,60}$'),
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
