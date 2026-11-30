-- Menu domain: menus, categories, products, modifiers, tables, QR, settings, themes.

create type public.selection_type as enum ('single','multiple');
create type public.qr_kind as enum ('menu','branch','table');
create type public.menu_template as enum ('modern','minimal','classic');

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null default 'Main' check (char_length(name) <= 80),
  is_default boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);
create unique index menus_one_default_per_org on public.menus(org_id) where is_default;
create trigger menus_updated_at before update on public.menus
  for each row execute function private.set_updated_at();

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  menu_id uuid not null,
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text check (char_length(name_en) <= 80),
  description_ar text check (char_length(description_ar) <= 300),
  description_en text check (char_length(description_en) <= 300),
  image_path text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  -- optional daily visibility window in the organization's timezone
  available_from time,
  available_to time,
  all_branches boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, id),
  foreign key (org_id, menu_id) references public.menus(org_id, id) on delete cascade,
  check ((available_from is null) = (available_to is null))
);
create index categories_org_sort_idx on public.categories(org_id, sort_order) where deleted_at is null;
create trigger categories_updated_at before update on public.categories
  for each row execute function private.set_updated_at();

create table public.category_branches (
  org_id uuid not null,
  category_id uuid not null,
  branch_id uuid not null,
  primary key (category_id, branch_id),
  foreign key (org_id, category_id) references public.categories(org_id, id) on delete cascade,
  foreign key (org_id, branch_id) references public.branches(org_id, id) on delete cascade
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  category_id uuid not null,
  name_ar text not null check (char_length(name_ar) between 1 and 120),
  name_en text check (char_length(name_en) <= 120),
  description_ar text check (char_length(description_ar) <= 1000),
  description_en text check (char_length(description_en) <= 1000),
  image_path text,
  price_minor int not null check (price_minor >= 0 and price_minor <= 10000000),
  sale_price_minor int check (sale_price_minor >= 0),
  calories int check (calories >= 0 and calories <= 20000),
  allergens text[] not null default '{}',
  is_available boolean not null default true,
  is_visible boolean not null default true,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  prep_minutes int check (prep_minutes between 0 and 600),
  all_branches boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, id),
  foreign key (org_id, category_id) references public.categories(org_id, id),
  check (sale_price_minor is null or sale_price_minor < price_minor)
);
create index products_org_category_idx on public.products(org_id, category_id, sort_order) where deleted_at is null;
create index products_org_featured_idx on public.products(org_id) where is_featured and deleted_at is null;
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  product_id uuid not null,
  path text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (org_id, product_id) references public.products(org_id, id) on delete cascade
);
create index product_images_product_idx on public.product_images(product_id);

-- Availability per branch when products.all_branches = false
create table public.product_branches (
  org_id uuid not null,
  product_id uuid not null,
  branch_id uuid not null,
  is_available boolean not null default true,
  primary key (product_id, branch_id),
  foreign key (org_id, product_id) references public.products(org_id, id) on delete cascade,
  foreign key (org_id, branch_id) references public.branches(org_id, id) on delete cascade
);

create table public.modifier_groups (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text check (char_length(name_en) <= 80),
  selection_type public.selection_type not null default 'single',
  min_select int not null default 0 check (min_select >= 0),
  max_select int not null default 1 check (max_select >= 1 and max_select <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, id),
  check (min_select <= max_select),
  check (selection_type = 'multiple' or max_select = 1)
);
create trigger modifier_groups_updated_at before update on public.modifier_groups
  for each row execute function private.set_updated_at();

create table public.modifier_options (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  group_id uuid not null,
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text check (char_length(name_en) <= 80),
  price_minor int not null default 0 check (price_minor >= 0 and price_minor <= 1000000),
  is_default boolean not null default false,
  is_available boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, id),
  foreign key (org_id, group_id) references public.modifier_groups(org_id, id) on delete cascade
);
create index modifier_options_group_idx on public.modifier_options(group_id, sort_order);
create trigger modifier_options_updated_at before update on public.modifier_options
  for each row execute function private.set_updated_at();

create table public.product_modifier_groups (
  org_id uuid not null,
  product_id uuid not null,
  group_id uuid not null,
  sort_order int not null default 0,
  primary key (product_id, group_id),
  foreign key (org_id, product_id) references public.products(org_id, id) on delete cascade,
  foreign key (org_id, group_id) references public.modifier_groups(org_id, id) on delete cascade
);
create index product_modifier_groups_group_idx on public.product_modifier_groups(group_id);

create table public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  branch_id uuid not null,
  label text not null check (char_length(label) between 1 and 40),
  number int check (number between 0 and 100000),
  seats int check (seats between 1 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, id),
  foreign key (org_id, branch_id) references public.branches(org_id, id) on delete cascade
);
create unique index restaurant_tables_label_uq on public.restaurant_tables(branch_id, label) where deleted_at is null;
create trigger restaurant_tables_updated_at before update on public.restaurant_tables
  for each row execute function private.set_updated_at();

-- QR codes carry an unguessable token. The menu URL contains the token only;
-- branch/table are resolved and verified server-side.
create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind public.qr_kind not null,
  branch_id uuid,
  table_id uuid,
  token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  label text check (char_length(label) <= 80),
  is_active boolean not null default true,
  scan_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, branch_id) references public.branches(org_id, id) on delete cascade,
  foreign key (org_id, table_id) references public.restaurant_tables(org_id, id) on delete cascade,
  check (
    (kind = 'menu' and table_id is null) or
    (kind = 'branch' and branch_id is not null and table_id is null) or
    (kind = 'table' and branch_id is not null and table_id is not null)
  )
);
create unique index qr_codes_one_per_table on public.qr_codes(table_id) where table_id is not null;
create index qr_codes_org_idx on public.qr_codes(org_id);

create table public.restaurant_settings (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  tax_rate_bps int not null default 1500 check (tax_rate_bps between 0 and 5000),
  prices_include_tax boolean not null default true,
  tax_number text check (char_length(tax_number) <= 30),
  require_customer_name boolean not null default true,
  require_customer_phone boolean not null default false,
  allow_order_notes boolean not null default true,
  default_locale text not null default 'ar' check (default_locale in ('ar','en')),
  welcome_message_ar text check (char_length(welcome_message_ar) <= 300),
  welcome_message_en text check (char_length(welcome_message_en) <= 300),
  updated_at timestamptz not null default now()
);
create trigger restaurant_settings_updated_at before update on public.restaurant_settings
  for each row execute function private.set_updated_at();

-- Theme values are validated by CHECK constraints so no arbitrary CSS/HTML/JS can be stored.
create table public.menu_themes (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  template public.menu_template not null default 'modern',
  primary_color text not null default '#059669' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  button_color text not null default '#059669' check (button_color ~ '^#[0-9A-Fa-f]{6}$'),
  background_color text not null default '#F8FAFC' check (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  font text not null default 'ibm_plex' check (font in ('ibm_plex','tajawal','cairo','almarai')),
  product_layout text not null default 'grid' check (product_layout in ('grid','list')),
  show_cover boolean not null default true,
  show_logo boolean not null default true,
  show_search boolean not null default true,
  show_calories boolean not null default true,
  show_featured boolean not null default true,
  -- draft holds unpublished edits with the same shape; published columns are what customers see
  draft jsonb,
  published_at timestamptz,
  updated_at timestamptz not null default now()
);
create trigger menu_themes_updated_at before update on public.menu_themes
  for each row execute function private.set_updated_at();
