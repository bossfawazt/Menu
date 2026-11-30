-- Reference data (roles, permissions, plans), function grants, storage, realtime, scheduling.

-- ---------------------------------------------------------------------------
-- Roles & permissions
-- ---------------------------------------------------------------------------
insert into public.permissions (key, description) values
  ('org.manage', 'Manage organization profile, settings, audit log'),
  ('billing.manage', 'Manage subscription and invoices'),
  ('staff.manage', 'Invite and manage staff'),
  ('branches.manage', 'Create and edit branches'),
  ('menu.manage', 'Manage categories, products and modifiers'),
  ('tables.manage', 'Manage tables and QR codes'),
  ('theme.manage', 'Customize menu appearance'),
  ('orders.view', 'View orders'),
  ('orders.update_status', 'Move orders through preparation statuses'),
  ('orders.manage', 'Cancel/reject orders and record payments'),
  ('kds.use', 'Use the kitchen display'),
  ('reports.view', 'View reports'),
  ('support.use', 'Open and reply to support tickets');

insert into public.roles (key, scope, name_ar, name_en, rank, branch_scoped) values
  ('platform_owner', 'platform', 'مالك المنصة', 'Platform Owner', 1000, false),
  ('platform_support', 'platform', 'دعم المنصة', 'Platform Support', 900, false),
  ('restaurant_owner', 'organization', 'مالك المطعم', 'Restaurant Owner', 100, false),
  ('restaurant_manager', 'organization', 'مدير المطعم', 'Restaurant Manager', 80, false),
  ('branch_manager', 'organization', 'مدير فرع', 'Branch Manager', 60, true),
  ('menu_editor', 'organization', 'محرر المنيو', 'Menu Editor', 40, false),
  ('cashier', 'organization', 'كاشير', 'Cashier', 30, true),
  ('kitchen_staff', 'organization', 'موظف مطبخ', 'Kitchen Staff', 20, true),
  ('reports_viewer', 'organization', 'مشاهد التقارير', 'Reports Viewer', 10, false);

insert into public.role_permissions (role_key, permission_key)
select 'restaurant_owner', key from public.permissions;

insert into public.role_permissions (role_key, permission_key) values
  ('restaurant_manager','staff.manage'), ('restaurant_manager','branches.manage'), ('restaurant_manager','menu.manage'),
  ('restaurant_manager','tables.manage'), ('restaurant_manager','theme.manage'), ('restaurant_manager','orders.view'),
  ('restaurant_manager','orders.update_status'), ('restaurant_manager','orders.manage'), ('restaurant_manager','kds.use'),
  ('restaurant_manager','reports.view'), ('restaurant_manager','support.use'),
  ('branch_manager','orders.view'), ('branch_manager','orders.update_status'), ('branch_manager','orders.manage'),
  ('branch_manager','kds.use'), ('branch_manager','reports.view'), ('branch_manager','tables.manage'),
  ('menu_editor','menu.manage'), ('menu_editor','theme.manage'),
  ('cashier','orders.view'), ('cashier','orders.update_status'), ('cashier','orders.manage'),
  ('kitchen_staff','orders.view'), ('kitchen_staff','orders.update_status'), ('kitchen_staff','kds.use'),
  ('reports_viewer','reports.view'), ('reports_viewer','orders.view');

-- ---------------------------------------------------------------------------
-- Initial plans (editable from the Super Admin panel)
-- ---------------------------------------------------------------------------
insert into public.plans (code, name_ar, name_en, description_ar, description_en, price_monthly_minor,
                          price_yearly_minor, max_branches, max_products, max_staff, trial_days,
                          is_default_free, sort_order) values
  ('free', 'المجانية', 'Free', 'ابدأ بمنيو رقمي و QR', 'Start with a digital menu and QR', 0, 0, 1, 20, 1, 0, true, 1),
  ('starter', 'البداية', 'Starter', 'لاستقبال الطلبات من فرع واحد', 'Take orders at one branch', 4900, 49000, 1, 100, 2, 14, false, 2),
  ('pro', 'الاحترافية', 'Pro', 'لإدارة عدة فروع وفريق العمل', 'Multiple branches and your team', 9900, 99000, 3, null, 15, 14, false, 3),
  ('business', 'الأعمال', 'Business', 'لسلاسل المطاعم', 'For restaurant groups', 19900, 199000, 10, null, null, 14, false, 4);

insert into public.plan_features (plan_id, feature_key)
select p.id, f from public.plans p, unnest(case p.code
  when 'free' then array['basic_customization']
  when 'starter' then array['basic_customization','online_orders','basic_reports']
  when 'pro' then array['basic_customization','online_orders','basic_reports','staff_management','kds',
                        'advanced_reports','advanced_customization']
  when 'business' then array['basic_customization','online_orders','basic_reports','staff_management','kds',
                             'advanced_reports','advanced_customization','branch_reports','advanced_permissions',
                             'remove_branding']
end) f;

insert into public.platform_settings (key, value, is_public) values
  ('billing.vat', '{"vat_bps": 1500}', false),
  ('billing.bank_transfer', '{"bank_name": "", "iban": "", "account_name": "", "instructions_ar": "يرجى التواصل مع الدعم لإتمام التحويل البنكي.", "instructions_en": "Please contact support to complete the bank transfer."}', true),
  ('support.contact', '{"email": "", "whatsapp": "", "hours_ar": "الأحد - الخميس، 9 ص - 6 م", "hours_en": "Sun–Thu, 9am–6pm"}', true),
  ('marketing.content', '{}', true);

-- ---------------------------------------------------------------------------
-- Function grants: revoke everything, then allow explicitly.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

-- Helpers referenced from RLS policies must be executable by the querying role.
grant execute on function private.is_platform_staff(), private.is_platform_owner(), private.is_member(uuid),
  private.member_role(uuid), private.role_rank(text), private.has_perm(uuid, text), private.has_support_access(uuid),
  private.can_read(uuid, text), private.can_read_org_data(uuid), private.can_access_branch(uuid, uuid),
  private.shares_org_with(uuid), private.try_uuid(text)
  to authenticated;

-- Public (anonymous + signed in)
grant execute on function public.get_public_menu(text, uuid), public.resolve_qr(text), public.place_order(text, jsonb),
  public.get_order_tracking(text), public.get_invitation(text)
  to anon, authenticated;

-- Signed in
grant execute on function public.slug_available(text), public.create_organization(jsonb),
  public.request_plan_change(uuid, text, text, text, boolean), public.set_cancel_at_period_end(uuid, boolean),
  public.get_org_entitlements(uuid), public.invite_member(uuid, text, text, boolean, uuid[]),
  public.accept_invitation(text), public.revoke_invitation(uuid),
  public.update_member(uuid, text, text, boolean, uuid[]), public.remove_member(uuid),
  public.create_support_ticket(uuid, text, text, text, text), public.add_support_message(uuid, text, text),
  public.close_support_ticket(uuid), public.mark_all_notifications_read(), public.reorder_items(uuid, text, uuid[]),
  public.update_order_status(uuid, text, text), public.update_order_payment(uuid, text, text),
  public.org_dashboard(uuid, uuid, timestamptz, timestamptz),
  public.org_sales_series(uuid, uuid, timestamptz, timestamptz, text),
  public.org_advanced_report(uuid, uuid, timestamptz, timestamptz),
  public.admin_platform_metrics(), public.admin_list_organizations(text, text, text, int, int),
  public.admin_get_organization(uuid), public.admin_set_org_status(uuid, text, text),
  public.admin_record_payment(uuid, text, text, text), public.admin_issue_invoice(uuid, text, text),
  public.admin_void_invoice(uuid), public.admin_change_plan(uuid, text, text, int, text),
  public.admin_extend_subscription(uuid, int, text), public.admin_grant_trial(uuid, text, int, text),
  public.admin_set_discount(uuid, int, text), public.admin_request_support_access(uuid, int, text),
  public.admin_revoke_support_access(uuid), public.admin_update_ticket(uuid, text, text),
  public.admin_list_users(text, int), public.admin_run_lifecycle()
  to authenticated;

-- ---------------------------------------------------------------------------
-- Storage
--   menu-media:   public read (menu images are public by nature); writes only by org staff
--                 into their own "<org_id>/..." folder.
--   support-files: private; org support users + platform staff.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('menu-media', 'menu-media', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif']),
  ('support-files', 'support-files', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create or replace function private.storage_org(p_name text) returns uuid
language sql immutable as $$
  select private.try_uuid(split_part(p_name, '/', 1));
$$;
grant execute on function private.storage_org(text) to authenticated, anon;

create policy menu_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-media' and (
    private.has_perm(private.storage_org(name), 'menu.manage') or
    private.has_perm(private.storage_org(name), 'theme.manage') or
    private.has_perm(private.storage_org(name), 'branches.manage') or
    private.has_perm(private.storage_org(name), 'org.manage')));
create policy menu_media_update on storage.objects for update to authenticated
  using (bucket_id = 'menu-media' and (
    private.has_perm(private.storage_org(name), 'menu.manage') or
    private.has_perm(private.storage_org(name), 'theme.manage') or
    private.has_perm(private.storage_org(name), 'org.manage')));
create policy menu_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'menu-media' and (
    private.has_perm(private.storage_org(name), 'menu.manage') or
    private.has_perm(private.storage_org(name), 'theme.manage') or
    private.has_perm(private.storage_org(name), 'org.manage')));
-- Listing is restricted to the owning tenant (public URLs still work for <img>).
create policy menu_media_select on storage.objects for select to authenticated
  using (bucket_id = 'menu-media' and private.is_member(private.storage_org(name)));

create policy support_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'support-files' and (
    private.has_perm(private.storage_org(name), 'support.use') or private.is_platform_staff()));
create policy support_files_select on storage.objects for select to authenticated
  using (bucket_id = 'support-files' and (
    private.has_perm(private.storage_org(name), 'support.use') or private.is_platform_staff()));

-- ---------------------------------------------------------------------------
-- Realtime: postgres_changes honour RLS, so subscribers only receive their tenant's rows.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders, public.notifications;

-- ---------------------------------------------------------------------------
-- Scheduling (pg_cron is available on Supabase; skipped gracefully elsewhere)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('menusaas-subscription-lifecycle', '7 * * * *',
                          'select private.process_subscription_lifecycle()');
  end if;
exception when others then
  raise notice 'pg_cron not configured: %', sqlerrm;
end $$;
