-- Tenant-side RPCs: onboarding, staff management, notifications fan-out, support.
-- Every function validates the caller explicitly; none trusts client-provided org ids.

create or replace function private.raise_error(p_code text) returns void
language plpgsql as $$
begin
  raise exception '%', p_code using errcode = 'P0001';
end $$;

create or replace function private.notify_org(p_org uuid, p_perm text, p_type text, p_title text,
                                              p_body text, p_link text, p_data jsonb default '{}'::jsonb,
                                              p_branch uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, org_id, type, title, body, link, data)
  select distinct m.user_id, p_org, p_type, p_title, p_body, p_link, coalesce(p_data, '{}'::jsonb)
  from public.organization_members m
  join public.role_permissions rp on rp.role_key = m.role_key and rp.permission_key = p_perm
  where m.org_id = p_org and m.status = 'active'
    and (p_branch is null or m.all_branches or exists (
          select 1 from public.branch_members bm where bm.member_id = m.id and bm.branch_id = p_branch));
$$;

create or replace function private.notify_platform(p_type text, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, body, link)
  select s.user_id, p_type, p_title, p_body, p_link from public.platform_staff s where s.is_active;
$$;

-- ---------------------------------------------------------------------------
-- Onboarding
-- ---------------------------------------------------------------------------
create or replace function public.slug_available(p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'
     and p_slug not in ('admin','api','app','dashboard','kds','login','signup','m','menu','www',
                        'support','help','pricing','auth','onboarding','static','assets','menusaas')
     and not exists (select 1 from public.organizations where slug = p_slug);
$$;

create or replace function public.create_organization(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_menu uuid;
  v_branch uuid;
  v_plan public.plans;
  v_free uuid := private.default_free_plan_id();
  v_slug text := lower(trim(p->>'slug'));
  v_trial boolean := coalesce((p->>'start_trial')::boolean, false);
  v_sub uuid;
  v_invoice uuid;
begin
  if v_uid is null then perform private.raise_error('not_authenticated'); end if;
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then
    perform private.raise_error('email_not_verified');
  end if;
  if (select count(*) from public.organization_members
      where user_id = v_uid and role_key = 'restaurant_owner') >= 3 then
    perform private.raise_error('org_limit_reached');
  end if;
  if not public.slug_available(v_slug) then perform private.raise_error('slug_unavailable'); end if;
  if coalesce(p->>'business_type','') not in ('restaurant','cafe','bakery','sweets','juices','food_truck','other') then
    perform private.raise_error('invalid_business_type');
  end if;

  select * into v_plan from public.plans
   where code = coalesce(p->>'plan_code', 'free') and is_active and is_public;
  if v_plan.id is null then perform private.raise_error('invalid_plan'); end if;

  insert into public.organizations (name, slug, business_type, country_code, city, phone, logo_path, created_by)
  values (trim(p->>'name'), v_slug, (p->>'business_type')::public.business_type,
          coalesce(nullif(p->>'country_code',''), 'SA'), nullif(trim(p->>'city'),''),
          nullif(p->>'phone',''), null, v_uid)
  returning id into v_org;

  insert into public.organization_members (org_id, user_id, role_key, all_branches)
  values (v_org, v_uid, 'restaurant_owner', true);
  insert into public.menus (org_id, name, is_default) values (v_org, 'Main', true) returning id into v_menu;
  insert into public.restaurant_settings (org_id) values (v_org);
  insert into public.menu_themes (org_id) values (v_org);
  insert into public.org_counters (org_id) values (v_org);

  -- Subscription starts on the free plan; trial or payment upgrades it.
  insert into public.subscriptions (org_id, plan_id, status, billing_cycle, current_period_start)
  values (v_org, v_free, 'active', 'monthly', now()) returning id into v_sub;
  insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
  values (v_org, v_sub, 'created', jsonb_build_object('plan', 'free'), v_uid);

  if v_plan.id <> v_free then
    if v_trial and v_plan.trial_days > 0 then
      update public.subscriptions
         set plan_id = v_plan.id, status = 'trialing', trial_used = true,
             trial_ends_at = now() + make_interval(days => v_plan.trial_days),
             current_period_end = now() + make_interval(days => v_plan.trial_days)
       where id = v_sub;
      insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
      values (v_org, v_sub, 'trial_started', jsonb_build_object('plan', v_plan.code, 'days', v_plan.trial_days), v_uid);
    else
      v_invoice := private.issue_plan_invoice(v_org, v_plan.id, coalesce((p->>'billing_cycle')::public.billing_cycle,'monthly'), null);
    end if;
  end if;

  -- First branch (counts against the plan limit via trigger)
  insert into public.branches (org_id, name_ar, name_en, city, phone, address)
  values (v_org, coalesce(nullif(trim(p->>'branch_name'),''), trim(p->>'name')),
          nullif(trim(p->>'branch_name_en'),''), nullif(trim(p->>'city'),''),
          nullif(p->>'phone',''), nullif(trim(p->>'branch_address'),''))
  returning id into v_branch;

  insert into public.qr_codes (org_id, kind, label) values (v_org, 'menu', 'Menu');

  perform private.log_audit(v_org, 'organization.created', 'organizations', v_org::text,
                            jsonb_build_object('slug', v_slug, 'plan', v_plan.code));
  perform private.notify_platform('system', 'مطعم جديد: ' || trim(p->>'name'), v_slug, '/admin/restaurants/' || v_org);

  return jsonb_build_object('org_id', v_org, 'slug', v_slug, 'branch_id', v_branch, 'invoice_id', v_invoice);
end $$;

-- ---------------------------------------------------------------------------
-- Billing helpers used by tenant + admin RPCs
-- ---------------------------------------------------------------------------
create or replace function private.issue_plan_invoice(p_org uuid, p_plan uuid, p_cycle public.billing_cycle,
                                                      p_coupon uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans;
  v_sub public.subscriptions;
  v_coupon public.coupons;
  v_subtotal int;
  v_discount int := 0;
  v_net int;
  v_tax int;
  v_id uuid;
begin
  select * into v_plan from public.plans where id = p_plan;
  select * into v_sub from public.subscriptions where org_id = p_org for update;
  v_subtotal := case when p_cycle = 'yearly' then v_plan.price_yearly_minor else v_plan.price_monthly_minor end;
  if v_sub.discount_percent > 0 then
    v_discount := round(v_subtotal * v_sub.discount_percent / 100.0);
  end if;
  if p_coupon is not null then
    select * into v_coupon from public.coupons where id = p_coupon;
    v_discount := v_discount + coalesce(v_coupon.amount_off_minor,
                                        round((v_subtotal - v_discount) * coalesce(v_coupon.percent_off,0) / 100.0)::int);
  end if;
  v_discount := least(v_discount, v_subtotal);
  v_net := v_subtotal - v_discount;
  -- Platform subscription prices are VAT exclusive (15% KSA) — configurable in platform_settings.
  v_tax := round(v_net * coalesce((select (value->>'vat_bps')::int from public.platform_settings
                                    where key = 'billing.vat'), 1500) / 10000.0);

  -- Void previous unpaid invoices so only one plan request is pending.
  update public.invoices set status = 'void' where org_id = p_org and status = 'issued';

  insert into public.invoices (org_id, subscription_id, number, plan_id, billing_cycle, subtotal_minor,
                               discount_minor, tax_minor, total_minor, status, due_at)
  values (p_org, v_sub.id, 'INV-' || nextval('public.invoice_number_seq'), p_plan, p_cycle, v_subtotal,
          v_discount, v_tax, v_net + v_tax, 'issued', now() + interval '7 days')
  returning id into v_id;

  update public.subscriptions
     set pending_plan_id = p_plan, pending_billing_cycle = p_cycle, coupon_id = coalesce(p_coupon, coupon_id)
   where id = v_sub.id;
  insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
  values (p_org, v_sub.id, 'invoice_issued',
          jsonb_build_object('invoice_id', v_id, 'plan', v_plan.code, 'cycle', p_cycle, 'total_minor', v_net + v_tax),
          auth.uid());
  return v_id;
end $$;

-- Restaurant owner requests a plan change.
--  * to the free plan → scheduled at period end (data is never deleted)
--  * to a paid plan with unused trial → trial starts immediately
--  * otherwise → an invoice is issued; the plan activates only after a verified payment
create or replace function public.request_plan_change(p_org uuid, p_plan_code text, p_cycle text,
                                                      p_coupon text default null, p_start_trial boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.plans;
  v_sub public.subscriptions;
  v_coupon public.coupons;
  v_invoice uuid;
begin
  if not private.has_perm(p_org, 'billing.manage') then perform private.raise_error('forbidden'); end if;
  if p_cycle not in ('monthly','yearly') then perform private.raise_error('invalid_cycle'); end if;
  select * into v_plan from public.plans where code = p_plan_code and is_active and is_public;
  if v_plan.id is null then perform private.raise_error('invalid_plan'); end if;
  select * into v_sub from public.subscriptions where org_id = p_org for update;

  if v_plan.is_default_free then
    update public.subscriptions set cancel_at_period_end = true, canceled_at = now(),
           pending_plan_id = null, pending_billing_cycle = null where id = v_sub.id;
    update public.invoices set status = 'void' where org_id = p_org and status = 'issued';
    insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
    values (p_org, v_sub.id, 'downgrade_scheduled', jsonb_build_object('to', v_plan.code), auth.uid());
    return jsonb_build_object('result', 'downgrade_scheduled');
  end if;

  if p_start_trial and not v_sub.trial_used and v_plan.trial_days > 0
     and private.org_plan_id(p_org) = private.default_free_plan_id() then
    update public.subscriptions
       set plan_id = v_plan.id, status = 'trialing', trial_used = true, cancel_at_period_end = false,
           billing_cycle = p_cycle::public.billing_cycle,
           trial_ends_at = now() + make_interval(days => v_plan.trial_days),
           current_period_start = now(),
           current_period_end = now() + make_interval(days => v_plan.trial_days)
     where id = v_sub.id;
    insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
    values (p_org, v_sub.id, 'trial_started', jsonb_build_object('plan', v_plan.code), auth.uid());
    return jsonb_build_object('result', 'trial_started');
  end if;

  if p_coupon is not null and length(trim(p_coupon)) > 0 then
    select * into v_coupon from public.coupons
     where code = trim(p_coupon)::extensions.citext and is_active
       and (valid_until is null or valid_until > now())
       and (max_redemptions is null or redeemed_count < max_redemptions)
       and (cardinality(plan_codes) = 0 or v_plan.code = any(plan_codes));
    if v_coupon.id is null then perform private.raise_error('invalid_coupon'); end if;
  end if;

  v_invoice := private.issue_plan_invoice(p_org, v_plan.id, p_cycle::public.billing_cycle, v_coupon.id);
  return jsonb_build_object('result', 'invoice_issued', 'invoice_id', v_invoice);
end $$;

create or replace function public.set_cancel_at_period_end(p_org uuid, p_cancel boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_sub uuid;
begin
  if not private.has_perm(p_org, 'billing.manage') then perform private.raise_error('forbidden'); end if;
  update public.subscriptions set cancel_at_period_end = p_cancel,
         canceled_at = case when p_cancel then now() else null end
   where org_id = p_org returning id into v_sub;
  insert into public.subscription_events (org_id, subscription_id, event_type, actor_id)
  values (p_org, v_sub, case when p_cancel then 'cancel_scheduled' else 'cancel_reverted' end, auth.uid());
end $$;

-- Entitlements snapshot for the UI (UI uses it for display only; SQL enforces).
create or replace function public.get_org_entitlements(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_sub public.subscriptions;
  v_plan public.plans;
  v_state text;
begin
  if not (private.is_member(p_org) or private.is_platform_staff()) then
    perform private.raise_error('forbidden');
  end if;
  select * into v_sub from public.subscriptions where org_id = p_org;
  select * into v_plan from public.plans where id = private.org_plan_id(p_org);
  v_state := case when v_sub.id is null then 'expired' else private.subscription_state(v_sub) end;
  return jsonb_build_object(
    'plan', jsonb_build_object('id', v_plan.id, 'code', v_plan.code, 'name_ar', v_plan.name_ar, 'name_en', v_plan.name_en,
                               'max_branches', v_plan.max_branches, 'max_products', v_plan.max_products,
                               'max_staff', v_plan.max_staff),
    'subscribed_plan_id', v_sub.plan_id,
    'state', v_state,
    'status', v_sub.status,
    'billing_cycle', v_sub.billing_cycle,
    'current_period_end', v_sub.current_period_end,
    'trial_ends_at', v_sub.trial_ends_at,
    'grace_ends_at', case when v_sub.current_period_end is not null
                          then v_sub.current_period_end + make_interval(days => v_sub.grace_days) end,
    'cancel_at_period_end', v_sub.cancel_at_period_end,
    'trial_used', v_sub.trial_used,
    'pending_plan_id', v_sub.pending_plan_id,
    'features', coalesce((select jsonb_agg(f.feature_key) from public.plan_features f
                          where f.plan_id = v_plan.id and f.enabled), '[]'::jsonb),
    'usage', jsonb_build_object(
      'branches', (select count(*) from public.branches where org_id = p_org and deleted_at is null),
      'products', (select count(*) from public.products where org_id = p_org and deleted_at is null),
      'staff', (select count(*) from public.organization_members where org_id = p_org and role_key <> 'restaurant_owner')
               + (select count(*) from public.invitations where org_id = p_org and accepted_at is null
                  and revoked_at is null and expires_at > now()))
  );
end $$;

-- ---------------------------------------------------------------------------
-- Staff management (RBAC with anti-escalation rules)
-- ---------------------------------------------------------------------------
create or replace function private.assert_can_assign(p_org uuid, p_role text) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_my_rank int;
begin
  if not private.has_perm(p_org, 'staff.manage') then perform private.raise_error('forbidden'); end if;
  if not exists (select 1 from public.roles where key = p_role and scope = 'organization') then
    perform private.raise_error('invalid_role');
  end if;
  if p_role = 'restaurant_owner' then perform private.raise_error('cannot_assign_owner'); end if;
  v_my_rank := private.role_rank(private.member_role(p_org));
  if private.role_rank(p_role) >= v_my_rank then perform private.raise_error('role_escalation'); end if;
end $$;

create or replace function public.invite_member(p_org uuid, p_email text, p_role text,
                                                p_all_branches boolean, p_branch_ids uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_limit int;
  v_used int;
  v_inv public.invitations;
  v_email text := lower(trim(p_email));
begin
  perform private.assert_can_assign(p_org, p_role);
  if not private.org_has_feature(p_org, 'staff_management') then
    perform private.raise_error('feature_required:staff_management');
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform private.raise_error('invalid_email'); end if;
  if exists (select 1 from public.organization_members m join auth.users u on u.id = m.user_id
             where m.org_id = p_org and lower(u.email) = v_email) then
    perform private.raise_error('already_member');
  end if;
  perform pg_advisory_xact_lock(hashtext('staff:' || p_org::text));
  v_limit := private.org_limit(p_org, 'staff');
  if v_limit is not null then
    select (select count(*) from public.organization_members where org_id = p_org and role_key <> 'restaurant_owner')
         + (select count(*) from public.invitations where org_id = p_org and accepted_at is null
            and revoked_at is null and expires_at > now())
      into v_used;
    if v_used >= v_limit then perform private.raise_error('plan_limit:staff'); end if;
  end if;
  if (select r.branch_scoped from public.roles r where r.key = p_role) and p_all_branches is not true
     and coalesce(cardinality(p_branch_ids), 0) = 0 then
    perform private.raise_error('branches_required');
  end if;
  if exists (select 1 from unnest(coalesce(p_branch_ids, '{}')) b
             where not exists (select 1 from public.branches where id = b and org_id = p_org)) then
    perform private.raise_error('invalid_branch');
  end if;

  update public.invitations set revoked_at = now()
   where org_id = p_org and email = v_email::extensions.citext and accepted_at is null and revoked_at is null;

  insert into public.invitations (org_id, email, role_key, all_branches, branch_ids, invited_by)
  values (p_org, v_email, p_role, coalesce(p_all_branches, false), coalesce(p_branch_ids, '{}'), auth.uid())
  returning * into v_inv;

  -- In-app notification if the invitee already has an account.
  insert into public.notifications (user_id, org_id, type, title, body, link)
  select u.id, p_org, 'staff_invited', 'دعوة للانضمام إلى ' || o.name, null, '/invite/' || v_inv.token
  from auth.users u, public.organizations o where lower(u.email) = v_email and o.id = p_org;

  return jsonb_build_object('id', v_inv.id, 'token', v_inv.token, 'expires_at', v_inv.expires_at);
end $$;

create or replace function public.get_invitation(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('org_name', o.name, 'role_key', i.role_key, 'email', i.email,
                            'expires_at', i.expires_at,
                            'valid', i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
  from public.invitations i join public.organizations o on o.id = i.org_id
  where i.token = p_token and o.deleted_at is null;
$$;

create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invitations;
  v_email text;
  v_member uuid;
begin
  if auth.uid() is null then perform private.raise_error('not_authenticated'); end if;
  select * into v_inv from public.invitations where token = p_token for update;
  if v_inv.id is null or v_inv.accepted_at is not null or v_inv.revoked_at is not null
     or v_inv.expires_at <= now() then
    perform private.raise_error('invitation_invalid');
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null or v_email <> lower(v_inv.email::text) then
    perform private.raise_error('invitation_email_mismatch');
  end if;
  insert into public.organization_members (org_id, user_id, role_key, all_branches, invited_by)
  values (v_inv.org_id, auth.uid(), v_inv.role_key, v_inv.all_branches, v_inv.invited_by)
  on conflict (org_id, user_id) do nothing
  returning id into v_member;
  if v_member is null then perform private.raise_error('already_member'); end if;
  insert into public.branch_members (org_id, branch_id, member_id)
  select v_inv.org_id, b, v_member from unnest(v_inv.branch_ids) b
  where exists (select 1 from public.branches where id = b and org_id = v_inv.org_id);
  update public.invitations set accepted_at = now() where id = v_inv.id;
  perform private.log_audit(v_inv.org_id, 'invitation.accepted', 'invitations', v_inv.id::text,
                            jsonb_build_object('role', v_inv.role_key));
  return v_inv.org_id;
end $$;

create or replace function public.revoke_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.invitations where id = p_invitation;
  if v_org is null or not private.has_perm(v_org, 'staff.manage') then perform private.raise_error('forbidden'); end if;
  update public.invitations set revoked_at = now() where id = p_invitation and accepted_at is null;
end $$;

create or replace function public.update_member(p_member uuid, p_role text, p_status text,
                                                p_all_branches boolean, p_branch_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_m public.organization_members;
begin
  select * into v_m from public.organization_members where id = p_member for update;
  if v_m.id is null then perform private.raise_error('not_found'); end if;
  if v_m.user_id = auth.uid() then perform private.raise_error('cannot_modify_self'); end if;
  if v_m.role_key = 'restaurant_owner' then perform private.raise_error('cannot_modify_owner'); end if;
  -- caller must outrank both the current and the new role
  perform private.assert_can_assign(v_m.org_id, v_m.role_key);
  perform private.assert_can_assign(v_m.org_id, p_role);
  if p_status not in ('active','disabled') then perform private.raise_error('invalid_status'); end if;
  if (select r.branch_scoped from public.roles r where r.key = p_role) and p_all_branches is not true
     and coalesce(cardinality(p_branch_ids), 0) = 0 then
    perform private.raise_error('branches_required');
  end if;
  update public.organization_members
     set role_key = p_role, status = p_status::public.member_status, all_branches = coalesce(p_all_branches, false)
   where id = p_member;
  delete from public.branch_members where member_id = p_member;
  insert into public.branch_members (org_id, branch_id, member_id)
  select v_m.org_id, b, p_member from unnest(coalesce(p_branch_ids, '{}')) b
  where exists (select 1 from public.branches where id = b and org_id = v_m.org_id);
end $$;

create or replace function public.remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_m public.organization_members;
begin
  select * into v_m from public.organization_members where id = p_member for update;
  if v_m.id is null then perform private.raise_error('not_found'); end if;
  if v_m.user_id = auth.uid() then perform private.raise_error('cannot_modify_self'); end if;
  if v_m.role_key = 'restaurant_owner' then perform private.raise_error('cannot_modify_owner'); end if;
  perform private.assert_can_assign(v_m.org_id, v_m.role_key);
  delete from public.organization_members where id = p_member;
end $$;

-- ---------------------------------------------------------------------------
-- Support tickets
-- ---------------------------------------------------------------------------
create or replace function public.create_support_ticket(p_org uuid, p_subject text, p_category text,
                                                        p_body text, p_attachment text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_ticket uuid;
begin
  if not private.has_perm(p_org, 'support.use') then perform private.raise_error('forbidden'); end if;
  if p_attachment is not null and split_part(p_attachment, '/', 1) <> p_org::text then
    perform private.raise_error('invalid_attachment');
  end if;
  insert into public.support_tickets (org_id, created_by, subject, category)
  values (p_org, auth.uid(), trim(p_subject), p_category) returning id into v_ticket;
  insert into public.support_messages (org_id, ticket_id, author_id, is_staff, body, attachment_path)
  values (p_org, v_ticket, auth.uid(), false, trim(p_body), p_attachment);
  perform private.notify_platform('support_message', 'تذكرة دعم جديدة: ' || trim(p_subject), null,
                                  '/admin/support/' || v_ticket);
  return v_ticket;
end $$;

create or replace function public.add_support_message(p_ticket uuid, p_body text, p_attachment text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_t public.support_tickets;
  v_staff boolean := private.is_platform_staff();
  v_id uuid;
begin
  select * into v_t from public.support_tickets where id = p_ticket for update;
  if v_t.id is null then perform private.raise_error('not_found'); end if;
  if not (v_staff or private.has_perm(v_t.org_id, 'support.use')) then perform private.raise_error('forbidden'); end if;
  if v_t.status = 'closed' then perform private.raise_error('ticket_closed'); end if;
  if p_attachment is not null and split_part(p_attachment, '/', 1) <> v_t.org_id::text then
    perform private.raise_error('invalid_attachment');
  end if;
  insert into public.support_messages (org_id, ticket_id, author_id, is_staff, body, attachment_path)
  values (v_t.org_id, p_ticket, auth.uid(), v_staff, trim(p_body), p_attachment) returning id into v_id;
  update public.support_tickets
     set last_message_at = now(), status = case when v_staff then 'answered' else 'open' end
   where id = p_ticket;
  if v_staff then
    perform private.notify_org(v_t.org_id, 'support.use', 'support_message', 'رد جديد على تذكرتك: ' || v_t.subject,
                               null, '/dashboard/support/' || p_ticket);
  else
    perform private.notify_platform('support_message', 'رسالة جديدة: ' || v_t.subject, null, '/admin/support/' || p_ticket);
  end if;
  return v_id;
end $$;

create or replace function public.close_support_ticket(p_ticket uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.support_tickets where id = p_ticket;
  if v_org is null or not (private.is_platform_staff() or private.has_perm(v_org, 'support.use')) then
    perform private.raise_error('forbidden');
  end if;
  update public.support_tickets set status = 'closed', closed_at = now() where id = p_ticket;
end $$;

create or replace function public.mark_all_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

-- Reorder helper for drag & drop (categories/products) — validated by RLS-equivalent check.
create or replace function public.reorder_items(p_org uuid, p_table text, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_perm(p_org, 'menu.manage') then perform private.raise_error('forbidden'); end if;
  if p_table = 'categories' then
    update public.categories c set sort_order = x.ord
      from unnest(p_ids) with ordinality as x(id, ord)
     where c.id = x.id and c.org_id = p_org;
  elsif p_table = 'products' then
    update public.products p set sort_order = x.ord
      from unnest(p_ids) with ordinality as x(id, ord)
     where p.id = x.id and p.org_id = p_org;
  else
    perform private.raise_error('invalid_table');
  end if;
end $$;
