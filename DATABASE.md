# Database

Postgres 17 on Supabase. Migrations: `supabase/migrations/*.sql` (apply with `supabase db reset` locally, `supabase db push` to a linked project).

## Conventions
- UUID PKs; `created_at`/`updated_at` (trigger); soft delete (`deleted_at`) for menu entities, branches, tables.
- Tenant tables carry `org_id` + `UNIQUE (org_id, id)`; children use **composite FKs** `(org_id, parent_id)` so cross-tenant links are impossible.
- Money: integer **minor units** (`price_minor`, `total_minor`). VAT in basis points (`tax_rate_bps`).
- Times: `timestamptz` (UTC). Reports bucket in the org's `timezone`.

## Tables
| Area | Tables |
|---|---|
| Identity | profiles, platform_staff |
| RBAC | roles, permissions, role_permissions, organization_members, branch_members, invitations |
| Tenancy | organizations, branches, restaurant_settings, menu_themes, org_counters |
| Menu | menus, categories, category_branches, products, product_images, product_branches, modifier_groups, modifier_options, product_modifier_groups |
| Tables/QR | restaurant_tables, qr_codes |
| Orders | orders, order_items, order_item_modifiers, order_status_history |
| Billing | plans, plan_features, subscriptions, subscription_events, invoices, payments, coupons, platform_settings |
| Ops | notifications, notification_deliveries (outbound queue), audit_logs, support_tickets, support_messages, support_access_grants, rate_limits |

Orders snapshot names, prices, modifier names/prices, branch name and table label, so menu edits never change history. Payment status is separate from order status.

## Security functions (`private` schema, not exposed)
`is_member`, `has_perm`, `can_read`, `can_access_branch`, `has_support_access`, `is_platform_staff/owner`, `org_plan_id`, `org_has_feature`, `org_limit`, `subscription_state`, `log_audit`, `audit_trigger`, plan-limit triggers.

## Public RPCs (anon)
`get_public_menu`, `resolve_qr`, `get_table_by_token`, `place_order`, `get_order_tracking`, `get_invitation`, `get_public_plans`, `get_public_contact`.

## Authenticated RPCs
Tenant: `create_organization`, `slug_available`, `get_org_entitlements`, `request_plan_change`, `set_cancel_at_period_end`, `invite_member`, `accept_invitation`, `revoke_invitation`, `update_member`, `remove_member`, `update_order_status`, `update_order_payment`, `org_dashboard`, `org_sales_series`, `org_advanced_report`, `create_support_ticket`, `add_support_message`, `close_support_ticket`, `reorder_items`, `mark_all_notifications_read`.
Admin (`admin_*`): metrics, list/get organizations, users, status, plan change, extend, trial, discount, invoices, record payment, support access, tickets, lifecycle.

## Scheduled job
`pg_cron` runs `private.process_subscription_lifecycle()` hourly (expiry notices, expired marking). Access never depends on it — state is computed live.

## Storage
- `menu-media` (public read, 5 MB, images only): writes only into `<org_id>/…` by members with menu/theme/branches/org permissions.
- `support-files` (private): read/write by the org's support users and platform staff; served via 10-minute signed URLs.
