-- Orders, notifications, audit, support, rate limiting.

create type public.order_status as enum ('new','accepted','preparing','ready','completed','rejected','cancelled');
create type public.order_type as enum ('dine_in','pickup');
create type public.order_payment_status as enum ('unpaid','paid','refunded');
create type public.order_payment_method as enum ('cash','card','online','other');
create type public.ticket_status as enum ('open','pending','answered','closed');
create type public.ticket_priority as enum ('low','normal','high','urgent');

create table public.org_counters (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  next_order_number int not null default 1001
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  branch_id uuid not null,
  table_id uuid,
  order_number int not null,
  order_type public.order_type not null,
  status public.order_status not null default 'new',
  payment_status public.order_payment_status not null default 'unpaid',
  payment_method public.order_payment_method not null default 'cash',
  customer_name text check (char_length(customer_name) <= 80),
  customer_phone text check (customer_phone is null or customer_phone ~ '^\+?[0-9]{7,15}$'),
  notes text check (char_length(notes) <= 500),
  locale text not null default 'ar' check (locale in ('ar','en')),
  subtotal_minor int not null check (subtotal_minor >= 0),
  discount_minor int not null default 0 check (discount_minor >= 0),
  tax_minor int not null default 0 check (tax_minor >= 0),
  total_minor int not null check (total_minor >= 0),
  tax_rate_bps int not null default 0,
  prices_include_tax boolean not null default true,
  currency text not null default 'SAR',
  idempotency_key uuid not null,
  request_hash text not null,
  public_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  device_id uuid,
  table_label text,
  branch_name text,
  accepted_at timestamptz,
  preparing_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, order_number),
  unique (org_id, idempotency_key),
  foreign key (org_id, branch_id) references public.branches(org_id, id),
  foreign key (org_id, table_id) references public.restaurant_tables(org_id, id) on delete set null (table_id),
  check (order_type = 'dine_in' or table_id is null)
);
create index orders_org_created_idx on public.orders(org_id, created_at desc);
create index orders_org_branch_status_idx on public.orders(org_id, branch_id, status, created_at desc);
create index orders_active_idx on public.orders(org_id, status) where status in ('new','accepted','preparing','ready');
create index orders_device_idx on public.orders(device_id, created_at desc) where device_id is not null;
create trigger orders_updated_at before update on public.orders
  for each row execute function private.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  order_id uuid not null,
  product_id uuid,
  category_id uuid,
  name_ar text not null,
  name_en text,
  unit_price_minor int not null check (unit_price_minor >= 0),       -- list price at order time
  unit_sale_price_minor int not null check (unit_sale_price_minor >= 0), -- effective price at order time
  modifiers_total_minor int not null default 0 check (modifiers_total_minor >= 0),
  quantity int not null check (quantity between 1 and 99),
  line_total_minor int not null check (line_total_minor >= 0),       -- (sale price + modifiers) * qty
  notes text check (char_length(notes) <= 200),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, order_id) references public.orders(org_id, id) on delete cascade,
  foreign key (org_id, product_id) references public.products(org_id, id) on delete set null (product_id)
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_org_product_idx on public.order_items(org_id, product_id);

create table public.order_item_modifiers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  order_item_id uuid not null,
  option_id uuid,
  group_name_ar text not null,
  group_name_en text,
  option_name_ar text not null,
  option_name_en text,
  price_minor int not null default 0 check (price_minor >= 0),
  foreign key (org_id, order_item_id) references public.order_items(org_id, id) on delete cascade,
  foreign key (org_id, option_id) references public.modifier_options(org_id, id) on delete set null (option_id)
);
create index order_item_modifiers_item_idx on public.order_item_modifiers(order_item_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  order_id uuid not null,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references auth.users(id) on delete set null,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  foreign key (org_id, order_id) references public.orders(org_id, id) on delete cascade
);
create index order_status_history_order_idx on public.order_status_history(order_id, created_at);

-- In-app notifications (one row per recipient).
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid references public.organizations(id) on delete cascade,
  type text not null check (type in ('order_new','order_status','subscription_expiring','subscription_expired',
                                     'plan_changed','staff_invited','support_message','system')),
  title text not null check (char_length(title) <= 200),
  body text check (char_length(body) <= 1000),
  link text check (link is null or link ~ '^/[A-Za-z0-9/_\-?=&.%]*$'),
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create index notifications_unread_idx on public.notifications(user_id) where read_at is null;

-- Outbound channel queue (email / WhatsApp / SMS). Rows stay 'pending' until a real provider is wired.
create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp','sms')),
  status text not null default 'pending' check (status in ('pending','sent','failed','skipped')),
  provider text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  org_id uuid references public.organizations(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs(org_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  number int generated always as identity,
  created_by uuid references auth.users(id) on delete set null,
  subject text not null check (char_length(subject) between 3 and 150),
  category text not null check (category in ('technical','billing','menu','orders','account','other')),
  status public.ticket_status not null default 'open',
  priority public.ticket_priority not null default 'normal',
  last_message_at timestamptz not null default now(),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);
create index support_tickets_org_idx on public.support_tickets(org_id, last_message_at desc);
create index support_tickets_status_idx on public.support_tickets(status, last_message_at desc);
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function private.set_updated_at();

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  ticket_id uuid not null,
  author_id uuid references auth.users(id) on delete set null,
  is_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 5000),
  attachment_path text,
  created_at timestamptz not null default now(),
  foreign key (org_id, ticket_id) references public.support_tickets(org_id, id) on delete cascade
);
create index support_messages_ticket_idx on public.support_messages(ticket_id, created_at);

-- Time-boxed, audited, explicit support access to a tenant's operational data.
create table public.support_access_grants (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  staff_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 300),
  granted_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at <= created_at + interval '72 hours')
);
create index support_access_grants_lookup on public.support_access_grants(staff_user_id, org_id, expires_at);

-- Fixed-window counters used by public endpoints (place_order).
create table public.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);
