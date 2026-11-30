-- Reporting RPCs (tenant) and platform administration RPCs (super admin).

-- ---------------------------------------------------------------------------
-- Tenant reports. Explicit permission + branch-scope checks; date filters in org timezone.
-- "gross" = value of non-cancelled/non-rejected orders; "collected" = orders marked paid.
-- ---------------------------------------------------------------------------
create or replace function private.report_orders(p_org uuid, p_branch uuid, p_from timestamptz, p_to timestamptz)
returns setof public.orders language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.can_read(p_org, 'reports.view') or private.can_read(p_org, 'orders.view')) then
    perform private.raise_error('forbidden');
  end if;
  if p_branch is not null and not private.can_access_branch(p_org, p_branch) then
    perform private.raise_error('forbidden');
  end if;
  return query
    select o.* from public.orders o
    where o.org_id = p_org and o.created_at >= p_from and o.created_at < p_to
      and (p_branch is null or o.branch_id = p_branch)
      and private.can_access_branch(p_org, o.branch_id);
end $$;

create or replace function public.org_dashboard(p_org uuid, p_branch uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v jsonb;
begin
  create temporary table if not exists _r on commit drop as select * from public.orders limit 0;
  truncate _r;
  insert into _r select * from private.report_orders(p_org, p_branch, p_from, p_to);

  select jsonb_build_object(
    'gross_minor', coalesce(sum(total_minor) filter (where status not in ('cancelled','rejected')), 0),
    'collected_minor', coalesce(sum(total_minor) filter (where payment_status = 'paid'), 0),
    'orders_count', count(*) filter (where status not in ('cancelled','rejected')),
    'avg_order_minor', coalesce(round(avg(total_minor) filter (where status not in ('cancelled','rejected'))), 0),
    'by_status', jsonb_build_object(
      'new', count(*) filter (where status = 'new'),
      'accepted', count(*) filter (where status = 'accepted'),
      'preparing', count(*) filter (where status = 'preparing'),
      'ready', count(*) filter (where status = 'ready'),
      'completed', count(*) filter (where status = 'completed'),
      'rejected', count(*) filter (where status = 'rejected'),
      'cancelled', count(*) filter (where status = 'cancelled')))
  into v from _r;

  v := v || jsonb_build_object(
    'top_products', coalesce((select jsonb_agg(x) from (
        select i.product_id, max(i.name_ar) as name_ar, max(i.name_en) as name_en,
               sum(i.quantity) as quantity, sum(i.line_total_minor) as revenue_minor
        from public.order_items i join _r o on o.id = i.order_id
        where o.status not in ('cancelled','rejected')
        group by i.product_id order by sum(i.quantity) desc limit 5) x), '[]'::jsonb),
    'bottom_products', coalesce((select jsonb_agg(x) from (
        select p.id as product_id, p.name_ar, p.name_en,
               coalesce(sum(i.quantity) filter (where o.id is not null), 0) as quantity,
               coalesce(sum(i.line_total_minor) filter (where o.id is not null), 0) as revenue_minor
        from public.products p
        left join public.order_items i on i.product_id = p.id
        left join _r o on o.id = i.order_id and o.status not in ('cancelled','rejected')
        where p.org_id = p_org and p.deleted_at is null and p.is_visible
        group by p.id order by 4 asc, p.name_ar limit 5) x), '[]'::jsonb),
    'branches', coalesce((select jsonb_agg(x) from (
        select b.id, b.name_ar, b.name_en,
               count(o.id) filter (where o.status not in ('cancelled','rejected')) as orders_count,
               coalesce(sum(o.total_minor) filter (where o.status not in ('cancelled','rejected')), 0) as gross_minor
        from public.branches b left join _r o on o.branch_id = b.id
        where b.org_id = p_org and b.deleted_at is null and private.can_access_branch(p_org, b.id)
          and (p_branch is null or b.id = p_branch)
        group by b.id order by 5 desc) x), '[]'::jsonb),
    'recent_orders', coalesce((select jsonb_agg(x) from (
        select id, order_number, status, payment_status, order_type, total_minor, table_label, branch_name,
               customer_name, created_at
        from _r order by created_at desc limit 8) x), '[]'::jsonb));
  return v;
end $$;

create or replace function public.org_sales_series(p_org uuid, p_branch uuid, p_from timestamptz, p_to timestamptz,
                                                   p_bucket text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_tz text; v jsonb;
begin
  if p_bucket not in ('hour','day','week','month') then perform private.raise_error('invalid_bucket'); end if;
  select timezone into v_tz from public.organizations where id = p_org;
  select coalesce(jsonb_agg(x order by x.bucket), '[]'::jsonb) into v from (
    select date_trunc(p_bucket, o.created_at at time zone v_tz) as bucket,
           count(*) filter (where o.status not in ('cancelled','rejected')) as orders,
           coalesce(sum(o.total_minor) filter (where o.status not in ('cancelled','rejected')), 0) as gross_minor,
           coalesce(sum(o.total_minor) filter (where o.payment_status = 'paid'), 0) as collected_minor
    from private.report_orders(p_org, p_branch, p_from, p_to) o
    group by 1) x;
  return v;
end $$;

create or replace function public.org_advanced_report(p_org uuid, p_branch uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_tz text;
  v jsonb;
  v_len interval := p_to - p_from;
  v_prev jsonb;
begin
  if not private.org_has_feature(p_org, 'advanced_reports') then
    perform private.raise_error('feature_required:advanced_reports');
  end if;
  select timezone into v_tz from public.organizations where id = p_org;
  create temporary table if not exists _a on commit drop as select * from public.orders limit 0;
  truncate _a;
  insert into _a select * from private.report_orders(p_org, p_branch, p_from, p_to);

  select jsonb_build_object(
    'gross_minor', coalesce(sum(total_minor) filter (where status not in ('cancelled','rejected')), 0),
    'collected_minor', coalesce(sum(total_minor) filter (where payment_status = 'paid'), 0),
    'orders_count', count(*) filter (where status not in ('cancelled','rejected')))
  into v_prev from private.report_orders(p_org, p_branch, p_from - v_len, p_from);

  select jsonb_build_object(
    'categories', coalesce((select jsonb_agg(x) from (
        select c.id, c.name_ar, c.name_en, coalesce(sum(i.quantity), 0) as quantity,
               coalesce(sum(i.line_total_minor), 0) as revenue_minor
        from public.categories c
        left join public.order_items i on i.category_id = c.id
             and exists (select 1 from _a o where o.id = i.order_id and o.status not in ('cancelled','rejected'))
        where c.org_id = p_org and c.deleted_at is null
        group by c.id order by 5 desc) x), '[]'::jsonb),
    'peak_hours', coalesce((select jsonb_agg(x order by x.hour) from (
        select extract(hour from created_at at time zone v_tz)::int as hour, count(*) as orders
        from _a where status not in ('cancelled','rejected') group by 1) x), '[]'::jsonb),
    'cancelled_count', (select count(*) from _a where status in ('cancelled','rejected')),
    'cancelled_minor', (select coalesce(sum(total_minor), 0) from _a where status in ('cancelled','rejected')),
    'avg_prep_minutes', (select round(avg(extract(epoch from (ready_at - coalesce(preparing_at, accepted_at))) / 60)::numeric, 1)
                         from _a where ready_at is not null and coalesce(preparing_at, accepted_at) is not null),
    'previous_period', v_prev,
    'products', coalesce((select jsonb_agg(x) from (
        select i.product_id, max(i.name_ar) as name_ar, max(i.name_en) as name_en, sum(i.quantity) as quantity,
               sum(i.line_total_minor) as revenue_minor
        from public.order_items i join _a o on o.id = i.order_id
        where o.status not in ('cancelled','rejected')
        group by i.product_id order by 4 desc limit 50) x), '[]'::jsonb))
  into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Platform administration. Aggregates only; no tenant operational data.
-- ---------------------------------------------------------------------------
create or replace function private.assert_platform_staff(p_owner_only boolean default false) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_owner_only and not private.is_platform_owner() then perform private.raise_error('forbidden'); end if;
  if not private.is_platform_staff() then perform private.raise_error('forbidden'); end if;
end $$;

create or replace function private.monthly_value(p public.plans, s public.subscriptions) returns numeric
language sql immutable as $$
  select (case when s.billing_cycle = 'yearly' then p.price_yearly_minor / 12.0 else p.price_monthly_minor end)
         * (100 - s.discount_percent) / 100.0;
$$;

create or replace function public.admin_platform_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; v_mrr numeric;
begin
  perform private.assert_platform_staff();
  select coalesce(sum(private.monthly_value(p, s)), 0) into v_mrr
    from public.subscriptions s join public.plans p on p.id = s.plan_id
    join public.organizations o on o.id = s.org_id and o.deleted_at is null and o.status = 'active'
   where private.subscription_state(s) in ('active','grace') and s.status <> 'trialing' and not p.is_default_free;

  select jsonb_build_object(
    'total_orgs', (select count(*) from public.organizations where deleted_at is null),
    'active_orgs', (select count(*) from public.organizations where deleted_at is null and status = 'active'),
    'suspended_orgs', (select count(*) from public.organizations where deleted_at is null and status = 'suspended'),
    'trial_orgs', (select count(*) from public.subscriptions s where private.subscription_state(s) = 'trialing'),
    'paid_orgs', (select count(*) from public.subscriptions s join public.plans p on p.id = s.plan_id
                  where private.subscription_state(s) in ('active','grace') and s.status <> 'trialing' and not p.is_default_free),
    'new_orgs_30d', (select count(*) from public.organizations where created_at > now() - interval '30 days' and deleted_at is null),
    'expired_subs', (select count(*) from public.subscriptions s join public.plans p on p.id = s.plan_id
                     where not p.is_default_free and private.subscription_state(s) = 'expired'),
    'expiring_7d', (select count(*) from public.subscriptions s join public.plans p on p.id = s.plan_id
                    where not p.is_default_free and s.current_period_end between now() and now() + interval '7 days'),
    'mrr_minor', round(v_mrr),
    'arr_minor', round(v_mrr * 12),
    'collected_30d_minor', (select coalesce(sum(amount_minor), 0) from public.payments
                            where status = 'paid' and paid_at > now() - interval '30 days'),
    'collected_total_minor', (select coalesce(sum(amount_minor), 0) from public.payments where status = 'paid'),
    'platform_orders_30d', (select count(*) from public.orders where created_at > now() - interval '30 days'),
    'platform_orders_total', (select count(*) from public.orders),
    'churn_rate_30d', (
      select case when base = 0 then 0 else round(churned * 100.0 / base, 1) end from (
        select (select count(*) from public.subscription_events where event_type in ('expired','canceled')
                and created_at > now() - interval '30 days') as churned,
               greatest((select count(*) from public.subscriptions s join public.plans p on p.id = s.plan_id
                         where not p.is_default_free), 1) as base) t),
    'growth', coalesce((select jsonb_agg(x order by x.month) from (
        select to_char(m, 'YYYY-MM') as month,
               (select count(*) from public.organizations o where date_trunc('month', o.created_at) = m and o.deleted_at is null) as new_orgs,
               (select count(*) from public.organizations o where o.created_at < m + interval '1 month' and o.deleted_at is null) as total_orgs,
               (select coalesce(sum(amount_minor), 0) from public.payments pay
                where pay.status = 'paid' and date_trunc('month', pay.paid_at) = m) as collected_minor
        from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m) x), '[]'::jsonb),
    'plans_breakdown', coalesce((select jsonb_agg(x) from (
        select p.code, p.name_ar, p.name_en, count(*) as orgs
        from public.organizations o
        join public.plans p on p.id = private.org_plan_id(o.id)
        where o.deleted_at is null group by p.code, p.name_ar, p.name_en, p.sort_order order by p.sort_order) x), '[]'::jsonb)
  ) into v;
  return v;
end $$;

create or replace function public.admin_list_organizations(p_search text default null, p_status text default null,
                                                           p_plan text default null, p_page int default 1,
                                                           p_page_size int default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; v_total int;
begin
  perform private.assert_platform_staff();
  p_page_size := least(greatest(p_page_size, 1), 100);
  with base as (
    select o.*, s.status as sub_status, private.subscription_state(s) as sub_state, s.current_period_end,
           s.trial_ends_at, p.code as plan_code, p.name_ar as plan_name_ar, p.name_en as plan_name_en,
           (select u.email from public.organization_members m join auth.users u on u.id = m.user_id
             where m.org_id = o.id and m.role_key = 'restaurant_owner' limit 1) as owner_email
    from public.organizations o
    left join public.subscriptions s on s.org_id = o.id
    left join public.plans p on p.id = s.plan_id
    where o.deleted_at is null
      and (p_search is null or o.name ilike '%' || p_search || '%' or o.slug ilike '%' || p_search || '%')
      and (p_status is null or o.status::text = p_status
           or (p_status in ('trialing','active','grace','expired') and private.subscription_state(s) = p_status))
      and (p_plan is null or p.code = p_plan))
  select count(*)::int, coalesce(jsonb_agg(x order by x.created_at desc) filter (where x.rn > (p_page - 1) * p_page_size
                                         and x.rn <= p_page * p_page_size), '[]'::jsonb)
    into v_total, v
  from (select b.id, b.name, b.slug, b.status, b.city, b.business_type, b.created_at, b.owner_email,
               b.sub_status, b.sub_state, b.current_period_end, b.trial_ends_at, b.plan_code, b.plan_name_ar, b.plan_name_en,
               (select count(*) from public.branches br where br.org_id = b.id and br.deleted_at is null) as branches_count,
               (select count(*) from public.products pr where pr.org_id = b.id and pr.deleted_at is null) as products_count,
               (select count(*) from public.orders od where od.org_id = b.id) as orders_count,
               row_number() over (order by b.created_at desc) as rn
        from base b) x;
  return jsonb_build_object('total', v_total, 'rows', v, 'page', p_page, 'page_size', p_page_size);
end $$;

create or replace function public.admin_get_organization(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  perform private.assert_platform_staff();
  select jsonb_build_object(
    'org', to_jsonb(o) - 'deleted_at',
    'owner', (select jsonb_build_object('email', u.email, 'full_name', pr.full_name, 'phone', pr.phone,
                                        'user_id', u.id, 'last_sign_in_at', u.last_sign_in_at)
              from public.organization_members m join auth.users u on u.id = m.user_id
              left join public.profiles pr on pr.id = u.id
              where m.org_id = o.id and m.role_key = 'restaurant_owner' limit 1),
    'subscription', (select to_jsonb(s) || jsonb_build_object('state', private.subscription_state(s),
                              'plan_code', p.code, 'plan_name_ar', p.name_ar, 'plan_name_en', p.name_en)
                     from public.subscriptions s join public.plans p on p.id = s.plan_id where s.org_id = o.id),
    'effective_plan', (select code from public.plans where id = private.org_plan_id(o.id)),
    'branches', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name_ar', b.name_ar, 'city', b.city,
                                                              'status', b.status, 'accepting_orders', b.accepting_orders))
                          from public.branches b where b.org_id = o.id and b.deleted_at is null), '[]'::jsonb),
    'counts', jsonb_build_object(
      'products', (select count(*) from public.products where org_id = o.id and deleted_at is null),
      'categories', (select count(*) from public.categories where org_id = o.id and deleted_at is null),
      'staff', (select count(*) from public.organization_members where org_id = o.id),
      'orders_total', (select count(*) from public.orders where org_id = o.id),
      'orders_30d', (select count(*) from public.orders where org_id = o.id and created_at > now() - interval '30 days')),
    'events', coalesce((select jsonb_agg(e order by e.created_at desc) from (
        select event_type, data, created_at from public.subscription_events where org_id = o.id
        order by created_at desc limit 30) e), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(i order by i.issued_at desc) from (
        select id, number, total_minor, status, issued_at, due_at, paid_at, billing_cycle,
               (select code from public.plans where id = plan_id) as plan_code
        from public.invoices where org_id = o.id order by issued_at desc limit 20) i), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(a order by a.created_at desc) from (
        select action, entity_type, entity_id, metadata, created_at,
               (select email from auth.users where id = actor_id) as actor_email
        from public.audit_logs where org_id = o.id order by created_at desc limit 50) a), '[]'::jsonb),
    'support_grants', coalesce((select jsonb_agg(g order by g.created_at desc) from (
        select g.id, g.reason, g.expires_at, g.revoked_at, g.created_at, u.email as staff_email
        from public.support_access_grants g join auth.users u on u.id = g.staff_user_id
        where g.org_id = o.id order by g.created_at desc limit 10) g), '[]'::jsonb)
  ) into v
  from public.organizations o where o.id = p_org and o.deleted_at is null;
  return v;
end $$;

create or replace function public.admin_set_org_status(p_org uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_staff(true);
  if p_status not in ('active','suspended') then perform private.raise_error('invalid_status'); end if;
  if p_status = 'suspended' and coalesce(length(trim(p_reason)), 0) < 3 then
    perform private.raise_error('reason_required');
  end if;
  update public.organizations set status = p_status::public.org_status,
         suspension_reason = case when p_status = 'suspended' then trim(p_reason) else null end
   where id = p_org;
  perform private.log_audit(p_org, 'admin.org_status_changed', 'organizations', p_org::text,
                            jsonb_build_object('status', p_status, 'reason', p_reason));
  perform private.notify_org(p_org, 'org.manage', 'system',
    case when p_status = 'suspended' then 'تم إيقاف حساب المطعم' else 'تم تفعيل حساب المطعم' end,
    p_reason, '/dashboard/subscription');
end $$;

-- Activate a plan for a period (used after a verified payment, or as a complimentary change).
create or replace function private.activate_plan(p_org uuid, p_plan uuid, p_cycle public.billing_cycle,
                                                 p_days int, p_event text, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sub public.subscriptions;
  v_start timestamptz;
  v_end timestamptz;
begin
  select * into v_sub from public.subscriptions where org_id = p_org for update;
  -- renewal of the same plan extends from the current period end if still running
  if v_sub.plan_id = p_plan and v_sub.status = 'active' and v_sub.current_period_end > now() then
    v_start := v_sub.current_period_start;
    v_end := v_sub.current_period_end;
  else
    v_start := now();
    v_end := now();
  end if;
  v_end := v_end + case when p_days is not null then make_interval(days => p_days)
                        when p_cycle = 'yearly' then interval '1 year' else interval '1 month' end;
  update public.subscriptions
     set plan_id = p_plan, status = 'active', billing_cycle = p_cycle, current_period_start = v_start,
         current_period_end = v_end, trial_ends_at = null, cancel_at_period_end = false, canceled_at = null,
         pending_plan_id = null, pending_billing_cycle = null
   where id = v_sub.id;
  insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
  values (p_org, v_sub.id, p_event, coalesce(p_data, '{}'::jsonb) ||
          jsonb_build_object('plan_id', p_plan, 'period_end', v_end), auth.uid());
  perform private.notify_org(p_org, 'billing.manage', 'plan_changed', 'تم تفعيل الباقة',
                             to_char(v_end, 'YYYY-MM-DD'), '/dashboard/subscription');
end $$;

-- Record a manual (bank transfer / cash) payment against an issued invoice.
-- This is the ONLY way a paid plan activates until a real payment provider is integrated.
create or replace function public.admin_record_payment(p_invoice uuid, p_method text, p_reference text, p_notes text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invoices;
  v_pay uuid;
begin
  perform private.assert_platform_staff(true);
  if p_method not in ('bank_transfer','cash','card','other') then perform private.raise_error('invalid_method'); end if;
  if coalesce(length(trim(p_reference)), 0) < 3 then perform private.raise_error('reference_required'); end if;
  select * into v_inv from public.invoices where id = p_invoice for update;
  if v_inv.id is null or v_inv.status <> 'issued' then perform private.raise_error('invoice_not_payable'); end if;

  insert into public.payments (org_id, invoice_id, amount_minor, currency, provider, provider_reference, method,
                               status, paid_at, recorded_by, notes)
  values (v_inv.org_id, v_inv.id, v_inv.total_minor, v_inv.currency, 'manual', trim(p_reference), p_method,
          'paid', now(), auth.uid(), p_notes)
  returning id into v_pay;
  update public.invoices set status = 'paid', paid_at = now() where id = v_inv.id;
  update public.coupons set redeemed_count = redeemed_count + 1
   where id = (select coupon_id from public.subscriptions where org_id = v_inv.org_id);
  update public.subscriptions set coupon_id = null where org_id = v_inv.org_id;

  if v_inv.plan_id is not null then
    perform private.activate_plan(v_inv.org_id, v_inv.plan_id, coalesce(v_inv.billing_cycle, 'monthly'), null,
                                  'payment_recorded', jsonb_build_object('invoice_id', v_inv.id, 'payment_id', v_pay));
    update public.invoices set period_start = s.current_period_start, period_end = s.current_period_end
      from public.subscriptions s where s.org_id = v_inv.org_id and public.invoices.id = v_inv.id;
  end if;
  perform private.log_audit(v_inv.org_id, 'admin.payment_recorded', 'payments', v_pay::text,
                            jsonb_build_object('invoice', v_inv.number, 'amount_minor', v_inv.total_minor,
                                               'method', p_method));
  return v_pay;
end $$;

create or replace function public.admin_issue_invoice(p_org uuid, p_plan_code text, p_cycle text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_plan uuid; v_inv uuid;
begin
  perform private.assert_platform_staff(true);
  select id into v_plan from public.plans where code = p_plan_code and is_active;
  if v_plan is null then perform private.raise_error('invalid_plan'); end if;
  v_inv := private.issue_plan_invoice(p_org, v_plan, p_cycle::public.billing_cycle, null);
  perform private.log_audit(p_org, 'admin.invoice_issued', 'invoices', v_inv::text, jsonb_build_object('plan', p_plan_code));
  return v_inv;
end $$;

create or replace function public.admin_void_invoice(p_invoice uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  perform private.assert_platform_staff(true);
  update public.invoices set status = 'void' where id = p_invoice and status = 'issued' returning org_id into v_org;
  if v_org is null then perform private.raise_error('invoice_not_payable'); end if;
  update public.subscriptions set pending_plan_id = null, pending_billing_cycle = null where org_id = v_org;
  perform private.log_audit(v_org, 'admin.invoice_voided', 'invoices', p_invoice::text);
end $$;

-- Complimentary plan change / extension / trial / discount (all audited, no payment implied).
create or replace function public.admin_change_plan(p_org uuid, p_plan_code text, p_cycle text, p_days int,
                                                    p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_plan uuid;
begin
  perform private.assert_platform_staff(true);
  if coalesce(length(trim(p_reason)), 0) < 3 then perform private.raise_error('reason_required'); end if;
  select id into v_plan from public.plans where code = p_plan_code;
  if v_plan is null then perform private.raise_error('invalid_plan'); end if;
  perform private.activate_plan(p_org, v_plan, coalesce(p_cycle, 'monthly')::public.billing_cycle, p_days,
                                'admin_plan_changed', jsonb_build_object('reason', p_reason, 'plan', p_plan_code));
  perform private.log_audit(p_org, 'admin.plan_changed', 'subscriptions', p_org::text,
                            jsonb_build_object('plan', p_plan_code, 'days', p_days, 'reason', p_reason));
end $$;

create or replace function public.admin_extend_subscription(p_org uuid, p_days int, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_sub public.subscriptions;
begin
  perform private.assert_platform_staff(true);
  if p_days not between 1 and 366 then perform private.raise_error('invalid_days'); end if;
  if coalesce(length(trim(p_reason)), 0) < 3 then perform private.raise_error('reason_required'); end if;
  select * into v_sub from public.subscriptions where org_id = p_org for update;
  update public.subscriptions
     set current_period_end = greatest(coalesce(current_period_end, now()), now()) + make_interval(days => p_days),
         trial_ends_at = case when status = 'trialing'
                              then greatest(coalesce(trial_ends_at, now()), now()) + make_interval(days => p_days) end,
         status = case when status in ('expired','canceled','past_due') then 'active' else status end
   where id = v_sub.id;
  insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
  values (p_org, v_sub.id, 'admin_extended', jsonb_build_object('days', p_days, 'reason', p_reason), auth.uid());
  perform private.log_audit(p_org, 'admin.subscription_extended', 'subscriptions', v_sub.id::text,
                            jsonb_build_object('days', p_days, 'reason', p_reason));
end $$;

create or replace function public.admin_grant_trial(p_org uuid, p_plan_code text, p_days int, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_plan uuid; v_sub uuid;
begin
  perform private.assert_platform_staff(true);
  if p_days not between 1 and 90 then perform private.raise_error('invalid_days'); end if;
  select id into v_plan from public.plans where code = p_plan_code;
  if v_plan is null then perform private.raise_error('invalid_plan'); end if;
  update public.subscriptions
     set plan_id = v_plan, status = 'trialing', trial_used = true, cancel_at_period_end = false,
         trial_ends_at = now() + make_interval(days => p_days), current_period_start = now(),
         current_period_end = now() + make_interval(days => p_days)
   where org_id = p_org returning id into v_sub;
  insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
  values (p_org, v_sub, 'admin_trial_granted', jsonb_build_object('plan', p_plan_code, 'days', p_days, 'reason', p_reason), auth.uid());
  perform private.log_audit(p_org, 'admin.trial_granted', 'subscriptions', v_sub::text,
                            jsonb_build_object('plan', p_plan_code, 'days', p_days, 'reason', p_reason));
end $$;

create or replace function public.admin_set_discount(p_org uuid, p_percent int, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_sub uuid;
begin
  perform private.assert_platform_staff(true);
  if p_percent not between 0 and 100 then perform private.raise_error('invalid_percent'); end if;
  update public.subscriptions set discount_percent = p_percent where org_id = p_org returning id into v_sub;
  insert into public.subscription_events (org_id, subscription_id, event_type, data, actor_id)
  values (p_org, v_sub, 'admin_discount_set', jsonb_build_object('percent', p_percent, 'reason', p_reason), auth.uid());
  perform private.log_audit(p_org, 'admin.discount_set', 'subscriptions', v_sub::text,
                            jsonb_build_object('percent', p_percent, 'reason', p_reason));
end $$;

-- Exceptional, time-boxed, read-only support access. Visible to the restaurant owner.
create or replace function public.admin_request_support_access(p_org uuid, p_hours int, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.assert_platform_staff();
  if p_hours not between 1 and 72 then perform private.raise_error('invalid_hours'); end if;
  if coalesce(length(trim(p_reason)), 0) < 5 then perform private.raise_error('reason_required'); end if;
  insert into public.support_access_grants (org_id, staff_user_id, reason, granted_by, expires_at)
  values (p_org, auth.uid(), trim(p_reason), auth.uid(), now() + make_interval(hours => p_hours))
  returning id into v_id;
  perform private.log_audit(p_org, 'admin.support_access_granted', 'support_access_grants', v_id::text,
                            jsonb_build_object('hours', p_hours, 'reason', p_reason));
  perform private.notify_org(p_org, 'org.manage', 'system', 'وصول دعم فني مؤقت لحسابك',
                             trim(p_reason), '/dashboard/settings');
  return v_id;
end $$;

create or replace function public.admin_revoke_support_access(p_grant uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  perform private.assert_platform_staff();
  update public.support_access_grants set revoked_at = now() where id = p_grant and revoked_at is null
  returning org_id into v_org;
  perform private.log_audit(v_org, 'admin.support_access_revoked', 'support_access_grants', p_grant::text);
end $$;

create or replace function public.admin_update_ticket(p_ticket uuid, p_status text, p_priority text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_staff();
  update public.support_tickets
     set status = coalesce(p_status::public.ticket_status, status),
         priority = coalesce(p_priority::public.ticket_priority, priority),
         closed_at = case when p_status = 'closed' then now() else closed_at end
   where id = p_ticket;
end $$;

create or replace function public.admin_list_users(p_search text default null, p_page int default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  perform private.assert_platform_staff();
  select jsonb_build_object('rows', coalesce(jsonb_agg(x), '[]'::jsonb)) into v from (
    select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as verified,
           pr.full_name, ps.role as platform_role,
           (select jsonb_agg(jsonb_build_object('org_id', o.id, 'org_name', o.name, 'role', m.role_key, 'status', m.status))
              from public.organization_members m join public.organizations o on o.id = m.org_id
             where m.user_id = u.id) as memberships
    from auth.users u
    left join public.profiles pr on pr.id = u.id
    left join public.platform_staff ps on ps.user_id = u.id
    where p_search is null or u.email ilike '%' || p_search || '%' or pr.full_name ilike '%' || p_search || '%'
    order by u.created_at desc
    offset (greatest(p_page, 1) - 1) * 50 limit 50) x;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Subscription lifecycle job (run hourly via pg_cron; also callable by platform owner).
-- Emits notifications/events; access itself is computed live by subscription_state().
-- ---------------------------------------------------------------------------
create or replace function private.process_subscription_lifecycle() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  -- expiring within 7 days: notify once per period
  for r in select s.* from public.subscriptions s join public.plans p on p.id = s.plan_id
           where not p.is_default_free and s.status in ('active','trialing')
             and s.current_period_end between now() and now() + interval '7 days'
             and not exists (select 1 from public.subscription_events e where e.subscription_id = s.id
                             and e.event_type = 'expiring_notice'
                             and (e.data->>'period_end')::timestamptz = s.current_period_end) loop
    insert into public.subscription_events (org_id, subscription_id, event_type, data)
    values (r.org_id, r.id, 'expiring_notice', jsonb_build_object('period_end', r.current_period_end));
    perform private.notify_org(r.org_id, 'billing.manage', 'subscription_expiring', 'اشتراكك ينتهي قريباً',
                               to_char(r.current_period_end, 'YYYY-MM-DD'), '/dashboard/subscription');
    n := n + 1;
  end loop;
  -- expired (after grace): mark and notify. Data is never deleted; org falls back to the free plan.
  for r in select s.* from public.subscriptions s join public.plans p on p.id = s.plan_id
           where not p.is_default_free and s.status <> 'expired' and private.subscription_state(s) = 'expired' loop
    update public.subscriptions set status = 'expired' where id = r.id;
    insert into public.subscription_events (org_id, subscription_id, event_type, data)
    values (r.org_id, r.id, 'expired', jsonb_build_object('plan_id', r.plan_id));
    perform private.notify_org(r.org_id, 'billing.manage', 'subscription_expired', 'انتهى اشتراكك',
                               'تم تحويل حسابك إلى الباقة المجانية مع الاحتفاظ بجميع بياناتك', '/dashboard/subscription');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.admin_run_lifecycle() returns int
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_staff(true);
  return private.process_subscription_lifecycle();
end $$;
