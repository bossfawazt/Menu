-- Authorization helpers, entitlements, plan-limit triggers, audit triggers and RLS policies.
-- All helpers are SECURITY DEFINER with an empty search_path and live in the unexposed
-- "private" schema. They are the single source of truth for tenant isolation.

-- ---------------------------------------------------------------------------
-- Identity helpers
-- ---------------------------------------------------------------------------
create or replace function private.is_platform_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_staff s
                 where s.user_id = auth.uid() and s.is_active);
$$;

create or replace function private.is_platform_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_staff s
                 where s.user_id = auth.uid() and s.is_active and s.role = 'platform_owner');
$$;

create or replace function private.is_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = auth.uid()
      and m.status = 'active' and o.deleted_at is null);
$$;

create or replace function private.member_role(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role_key from public.organization_members m
  join public.organizations o on o.id = m.org_id
  where m.org_id = p_org and m.user_id = auth.uid()
    and m.status = 'active' and o.deleted_at is null;
$$;

create or replace function private.role_rank(p_role text) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.rank from public.roles r where r.key = p_role), 0);
$$;

create or replace function private.has_perm(p_org uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id = m.org_id
    join public.role_permissions rp on rp.role_key = m.role_key
    where m.org_id = p_org and m.user_id = auth.uid()
      and m.status = 'active' and o.deleted_at is null
      and rp.permission_key = p_perm);
$$;

-- Explicit, time-boxed and audited support access (read-only).
create or replace function private.has_support_access(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.support_access_grants g
    join public.platform_staff s on s.user_id = g.staff_user_id and s.is_active
    where g.org_id = p_org and g.staff_user_id = auth.uid()
      and g.revoked_at is null and g.expires_at > now());
$$;

-- Read access = member with permission, or active support grant.
create or replace function private.can_read(p_org uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_perm(p_org, p_perm) or private.has_support_access(p_org);
$$;

create or replace function private.can_read_org_data(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) or private.has_support_access(p_org);
$$;

create or replace function private.can_access_branch(p_org uuid, p_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_support_access(p_org) or exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = auth.uid()
      and m.status = 'active' and o.deleted_at is null
      and (m.all_branches or exists (
            select 1 from public.branch_members bm
            where bm.member_id = m.id and bm.branch_id = p_branch)));
$$;

create or replace function private.shares_org_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members a
    join public.organization_members b on a.org_id = b.org_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = p_user);
$$;

create or replace function private.try_uuid(p text) returns uuid
language plpgsql immutable as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- Entitlements (plan + subscription lifecycle). Computed at read time so access
-- never depends on a background job having run.
-- ---------------------------------------------------------------------------
create or replace function private.default_free_plan_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.plans where is_default_free limit 1;
$$;

-- Returns one of: trialing, active, grace, expired
create or replace function private.subscription_state(s public.subscriptions) returns text
language sql stable set search_path = '' as $$
  select case
    when s.status = 'expired' then 'expired'
    when s.status = 'trialing' and s.trial_ends_at is not null and now() < s.trial_ends_at then 'trialing'
    when s.current_period_end is null and s.status in ('active','past_due') then 'active'
    when s.current_period_end is not null and now() < s.current_period_end then
         case when s.status = 'trialing' then 'trialing' else 'active' end
    when s.current_period_end is not null and s.status <> 'canceled' and not s.cancel_at_period_end
         and now() < s.current_period_end + make_interval(days => s.grace_days) then 'grace'
    else 'expired'
  end;
$$;

create or replace function private.org_plan_id(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case when private.subscription_state(s) in ('trialing','active','grace')
                 then s.plan_id end
     from public.subscriptions s where s.org_id = p_org),
    private.default_free_plan_id());
$$;

create or replace function private.org_has_feature(p_org uuid, p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.plan_features f
                 where f.plan_id = private.org_plan_id(p_org)
                   and f.feature_key = p_feature and f.enabled);
$$;

create or replace function private.org_limit(p_org uuid, p_limit text) returns int
language sql stable security definer set search_path = '' as $$
  select case p_limit
           when 'branches' then p.max_branches
           when 'products' then p.max_products
           when 'staff' then p.max_staff
         end
  from public.plans p where p.id = private.org_plan_id(p_org);
$$;

-- ---------------------------------------------------------------------------
-- Audit
-- ---------------------------------------------------------------------------
create or replace function private.log_audit(p_org uuid, p_action text, p_entity_type text,
                                             p_entity_id text, p_metadata jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (org_id, actor_id, action, entity_type, entity_id, metadata)
  values (p_org, auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

create or replace function private.audit_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb;
  v_old jsonb;
  v_org uuid;
  v_changed text[];
begin
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_org := case when tg_table_name = 'organizations' then (v_row->>'id')::uuid
                else private.try_uuid(v_row->>'org_id') end;
  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    select array_agg(k order by k) into v_changed
    from jsonb_object_keys(v_row) k
    where k not in ('updated_at') and v_row->k is distinct from v_old->k;
    if v_changed is null then return new; end if;
  end if;
  insert into public.audit_logs (org_id, actor_id, action, entity_type, entity_id, metadata)
  values (v_org, auth.uid(), tg_table_name || '.' || lower(tg_op), tg_table_name,
          coalesce(v_row->>'id', v_row->>'org_id', v_row->>'key'),
          case when tg_op = 'UPDATE' then jsonb_build_object('changed', to_jsonb(v_changed))
               else '{}'::jsonb end);
  return case when tg_op = 'DELETE' then old else new end;
end $$;

do $$
declare t text;
begin
  foreach t in array array['organizations','branches','categories','products','modifier_groups',
    'modifier_options','organization_members','plans','coupons','subscriptions','restaurant_settings',
    'menu_themes','platform_settings','restaurant_tables','qr_codes','invitations'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I
                    for each row execute function private.audit_trigger()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Plan limit enforcement (server side, cannot be bypassed from the client)
-- ---------------------------------------------------------------------------
create or replace function private.enforce_branch_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_limit int; v_count int;
begin
  if tg_op = 'UPDATE' and not (old.deleted_at is not null and new.deleted_at is null) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('branches:' || new.org_id::text));
  v_limit := private.org_limit(new.org_id, 'branches');
  if v_limit is not null then
    select count(*) into v_count from public.branches
     where org_id = new.org_id and deleted_at is null and id <> new.id;
    if v_count >= v_limit then
      raise exception 'plan_limit:branches' using errcode = 'P0001', hint = v_limit::text;
    end if;
  end if;
  return new;
end $$;
create trigger branches_limit before insert or update of deleted_at on public.branches
  for each row execute function private.enforce_branch_limit();

create or replace function private.enforce_product_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_limit int; v_count int;
begin
  if tg_op = 'UPDATE' and not (old.deleted_at is not null and new.deleted_at is null) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('products:' || new.org_id::text));
  v_limit := private.org_limit(new.org_id, 'products');
  if v_limit is not null then
    select count(*) into v_count from public.products
     where org_id = new.org_id and deleted_at is null and id <> new.id;
    if v_count >= v_limit then
      raise exception 'plan_limit:products' using errcode = 'P0001', hint = v_limit::text;
    end if;
  end if;
  return new;
end $$;
create trigger products_limit before insert or update of deleted_at on public.products
  for each row execute function private.enforce_product_limit();

-- Advanced theme options require the advanced_customization feature.
create or replace function private.enforce_theme_entitlement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.org_has_feature(new.org_id, 'advanced_customization') then
    return new;
  end if;
  if tg_op = 'INSERT' then return new; end if;
  if new.button_color is distinct from old.button_color
     or new.background_color is distinct from old.background_color
     or new.font is distinct from old.font
     or new.product_layout is distinct from old.product_layout
     or new.show_search is distinct from old.show_search
     or new.show_calories is distinct from old.show_calories
     or new.show_featured is distinct from old.show_featured then
    raise exception 'feature_required:advanced_customization' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger menu_themes_entitlement before insert or update on public.menu_themes
  for each row execute function private.enforce_theme_entitlement();

-- Branding removal is a plan feature; organizations can't fake it. (Read in get_public_menu.)

-- ---------------------------------------------------------------------------
-- Grants: anon gets nothing on tables; everything public goes through RPCs.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles --------------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_org_with(id) or private.is_platform_staff());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (full_name, phone, locale) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated;

-- platform_staff --------------------------------------------------------------
create policy platform_staff_select on public.platform_staff for select to authenticated
  using (user_id = auth.uid() or private.is_platform_staff());
revoke insert, update, delete on public.platform_staff from authenticated;

-- RBAC catalog ------------------------------------------------------------------
create policy roles_select on public.roles for select to authenticated using (true);
create policy permissions_select on public.permissions for select to authenticated using (true);
create policy role_permissions_select on public.role_permissions for select to authenticated using (true);
revoke insert, update, delete on public.roles, public.permissions, public.role_permissions from authenticated;

-- organizations -----------------------------------------------------------------
create policy organizations_select on public.organizations for select to authenticated
  using (private.is_member(id) or private.is_platform_staff());
create policy organizations_update on public.organizations for update to authenticated
  using (private.has_perm(id, 'org.manage')) with check (private.has_perm(id, 'org.manage'));
revoke insert, update, delete on public.organizations from authenticated;
grant update (name, business_type, country_code, city, phone, logo_path, cover_path, timezone,
              onboarding_completed_at) on public.organizations to authenticated;

-- organization_members (writes via RPC only) --------------------------------------
create policy organization_members_select on public.organization_members for select to authenticated
  using (user_id = auth.uid() or private.has_perm(org_id, 'staff.manage') or private.is_platform_staff());
revoke insert, update, delete on public.organization_members from authenticated;

create policy branch_members_select on public.branch_members for select to authenticated
  using (private.is_member(org_id));
revoke insert, update, delete on public.branch_members from authenticated;

create policy invitations_select on public.invitations for select to authenticated
  using (private.has_perm(org_id, 'staff.manage'));
revoke insert, update, delete on public.invitations from authenticated;

-- branches ------------------------------------------------------------------------
create policy branches_select on public.branches for select to authenticated
  using (private.can_read_org_data(org_id) or private.is_platform_staff());
create policy branches_insert on public.branches for insert to authenticated
  with check (private.has_perm(org_id, 'branches.manage'));
create policy branches_update on public.branches for update to authenticated
  using (private.has_perm(org_id, 'branches.manage'))
  with check (private.has_perm(org_id, 'branches.manage'));
revoke delete on public.branches from authenticated;

-- menu-domain tables: members read, menu.manage writes ------------------------------
do $$
declare t text;
begin
  foreach t in array array['menus','categories','category_branches','products','product_images',
                           'product_branches','modifier_groups','modifier_options','product_modifier_groups'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated
                      using (private.can_read_org_data(org_id))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated
                      with check (private.has_perm(org_id, ''menu.manage''))', t);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated
                      using (private.has_perm(org_id, ''menu.manage''))
                      with check (private.has_perm(org_id, ''menu.manage''))', t);
    execute format('create policy %1$s_delete on public.%1$I for delete to authenticated
                      using (private.has_perm(org_id, ''menu.manage''))', t);
  end loop;
end $$;
-- Soft delete only for these (orders keep references)
revoke delete on public.products, public.categories, public.modifier_groups, public.modifier_options from authenticated;

-- tables & QR ------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['restaurant_tables','qr_codes'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated
                      using (private.can_read_org_data(org_id))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated
                      with check (private.has_perm(org_id, ''tables.manage''))', t);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated
                      using (private.has_perm(org_id, ''tables.manage''))
                      with check (private.has_perm(org_id, ''tables.manage''))', t);
  end loop;
end $$;
revoke delete on public.restaurant_tables from authenticated;
create policy qr_codes_delete on public.qr_codes for delete to authenticated
  using (private.has_perm(org_id, 'tables.manage'));
revoke update on public.qr_codes from authenticated;
grant update (label, is_active) on public.qr_codes to authenticated;

-- settings & theme ---------------------------------------------------------------------
create policy restaurant_settings_select on public.restaurant_settings for select to authenticated
  using (private.can_read_org_data(org_id));
create policy restaurant_settings_update on public.restaurant_settings for update to authenticated
  using (private.has_perm(org_id, 'org.manage')) with check (private.has_perm(org_id, 'org.manage'));
revoke insert, delete on public.restaurant_settings from authenticated;

create policy menu_themes_select on public.menu_themes for select to authenticated
  using (private.can_read_org_data(org_id));
create policy menu_themes_update on public.menu_themes for update to authenticated
  using (private.has_perm(org_id, 'theme.manage')) with check (private.has_perm(org_id, 'theme.manage'));
revoke insert, delete on public.menu_themes from authenticated;

-- billing ------------------------------------------------------------------------------
create policy plans_select on public.plans for select to authenticated
  using ((is_active and is_public) or private.is_platform_staff()
         or id in (select s.plan_id from public.subscriptions s where private.is_member(s.org_id)));
create policy plans_write on public.plans for all to authenticated
  using (private.is_platform_owner()) with check (private.is_platform_owner());
revoke delete on public.plans from authenticated;

create policy plan_features_select on public.plan_features for select to authenticated using (true);
create policy plan_features_write on public.plan_features for all to authenticated
  using (private.is_platform_owner()) with check (private.is_platform_owner());

create policy coupons_select on public.coupons for select to authenticated using (private.is_platform_staff());
create policy coupons_write on public.coupons for all to authenticated
  using (private.is_platform_owner()) with check (private.is_platform_owner());
revoke update on public.coupons from authenticated;
grant update (percent_off, amount_off_minor, max_redemptions, valid_until, plan_codes, is_active) on public.coupons to authenticated;

create policy subscriptions_select on public.subscriptions for select to authenticated
  using (private.has_perm(org_id, 'billing.manage') or private.is_platform_staff());
revoke insert, update, delete on public.subscriptions from authenticated;

create policy subscription_events_select on public.subscription_events for select to authenticated
  using (private.has_perm(org_id, 'billing.manage') or private.is_platform_staff());
revoke insert, update, delete on public.subscription_events from authenticated;

create policy invoices_select on public.invoices for select to authenticated
  using (private.has_perm(org_id, 'billing.manage') or private.is_platform_staff());
revoke insert, update, delete on public.invoices from authenticated;

create policy payments_select on public.payments for select to authenticated
  using (private.has_perm(org_id, 'billing.manage') or private.is_platform_staff());
revoke insert, update, delete on public.payments from authenticated;

create policy platform_settings_select on public.platform_settings for select to authenticated
  using (is_public or private.is_platform_staff());
create policy platform_settings_write on public.platform_settings for all to authenticated
  using (private.is_platform_owner()) with check (private.is_platform_owner());

-- orders (all writes via RPC) -------------------------------------------------------------
create policy orders_select on public.orders for select to authenticated
  using (private.can_read(org_id, 'orders.view') and private.can_access_branch(org_id, branch_id));
revoke insert, update, delete on public.orders from authenticated;

create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy order_item_modifiers_select on public.order_item_modifiers for select to authenticated
  using (exists (select 1 from public.order_items i where i.id = order_item_id));
create policy order_status_history_select on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
revoke insert, update, delete on public.order_items, public.order_item_modifiers,
  public.order_status_history, public.org_counters from authenticated;

-- notifications -----------------------------------------------------------------------------
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());
revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke all on public.notification_deliveries, public.rate_limits from authenticated;

-- audit -------------------------------------------------------------------------------------
create policy audit_logs_select on public.audit_logs for select to authenticated
  using ((org_id is not null and private.has_perm(org_id, 'org.manage')) or private.is_platform_staff());
revoke insert, update, delete on public.audit_logs from authenticated;

-- support -------------------------------------------------------------------------------------
create policy support_tickets_select on public.support_tickets for select to authenticated
  using (private.has_perm(org_id, 'support.use') or private.is_platform_staff());
create policy support_messages_select on public.support_messages for select to authenticated
  using (private.has_perm(org_id, 'support.use') or private.is_platform_staff());
revoke insert, update, delete on public.support_tickets, public.support_messages from authenticated;

create policy support_access_grants_select on public.support_access_grants for select to authenticated
  using (private.is_platform_staff() or private.has_perm(org_id, 'org.manage'));
revoke insert, update, delete on public.support_access_grants from authenticated;
