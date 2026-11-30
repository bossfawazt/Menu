-- MenusaaS core schema: tenancy, identity, RBAC, branches.
-- Conventions:
--   * Every tenant-owned table has org_id and UNIQUE (org_id, id) so children can use
--     composite foreign keys that make cross-tenant references impossible.
--   * Money is stored as integer minor units (halalas). Never floats.
--   * Timestamps are timestamptz (stored UTC).
--   * Helper functions live in the non-exposed "private" schema.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, anon, service_role;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.business_type as enum ('restaurant','cafe','bakery','sweets','juices','food_truck','other');
create type public.org_status as enum ('active','suspended');
create type public.member_status as enum ('active','disabled');
create type public.branch_status as enum ('active','inactive');
create type public.platform_role as enum ('platform_owner','platform_support');

-- ---------------------------------------------------------------------------
-- Generic trigger: updated_at
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email extensions.citext,
  full_name text check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^\+?[0-9]{7,15}$'),
  locale text not null default 'ar' check (locale in ('ar','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Platform staff (Super Admin). Granted only via SQL/CLI script, never via UI signup.
-- ---------------------------------------------------------------------------
create table public.platform_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.platform_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RBAC catalog (reference data)
-- ---------------------------------------------------------------------------
create table public.roles (
  key text primary key,
  scope text not null check (scope in ('platform','organization')),
  name_ar text not null,
  name_en text not null,
  rank int not null,
  branch_scoped boolean not null default false
);

create table public.permissions (
  key text primary key,
  description text not null
);

create table public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);

-- ---------------------------------------------------------------------------
-- Organizations (tenants)
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  business_type public.business_type not null default 'restaurant',
  country_code text not null default 'SA' check (country_code ~ '^[A-Z]{2}$'),
  city text check (char_length(city) <= 80),
  phone text check (phone is null or phone ~ '^\+?[0-9]{7,15}$'),
  logo_path text,
  cover_path text,
  timezone text not null default 'Asia/Riyadh',
  currency text not null default 'SAR' check (currency ~ '^[A-Z]{3}$'),
  status public.org_status not null default 'active',
  suspension_reason text,
  onboarding_completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger organizations_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();
create index organizations_status_idx on public.organizations(status) where deleted_at is null;
create index organizations_created_at_idx on public.organizations(created_at);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null references public.roles(key),
  status public.member_status not null default 'active',
  all_branches boolean not null default true,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, user_id),
  unique (org_id, id)
);
create trigger organization_members_updated_at before update on public.organization_members
  for each row execute function private.set_updated_at();
create index organization_members_user_idx on public.organization_members(user_id);

-- ---------------------------------------------------------------------------
-- Branches
-- ---------------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text check (char_length(name_en) <= 80),
  address text check (char_length(address) <= 300),
  city text check (char_length(city) <= 80),
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  phone text check (phone is null or phone ~ '^\+?[0-9]{7,15}$'),
  image_path text,
  status public.branch_status not null default 'active',
  accepting_orders boolean not null default true,
  accepts_dine_in boolean not null default true,
  accepts_pickup boolean not null default true,
  -- {"0":[{"open":"08:00","close":"23:00"}], ... } keys = ISO day of week (0=Sunday)
  working_hours jsonb not null default '{}'::jsonb,
  holidays date[] not null default '{}',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (org_id, id)
);
create trigger branches_updated_at before update on public.branches
  for each row execute function private.set_updated_at();
create index branches_org_idx on public.branches(org_id) where deleted_at is null;

create table public.branch_members (
  org_id uuid not null,
  branch_id uuid not null,
  member_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (branch_id, member_id),
  foreign key (org_id, branch_id) references public.branches(org_id, id) on delete cascade,
  foreign key (org_id, member_id) references public.organization_members(org_id, id) on delete cascade
);
create index branch_members_member_idx on public.branch_members(member_id);

-- Staff invitations: accepted by the invitee after signing in with the same email.
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email extensions.citext not null,
  role_key text not null references public.roles(key),
  all_branches boolean not null default true,
  branch_ids uuid[] not null default '{}',
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create index invitations_org_idx on public.invitations(org_id);
create index invitations_email_idx on public.invitations(email) where accepted_at is null and revoked_at is null;
