# Changelog

## 0.1.0 — 2026-11-30 (first full build, not yet deployed)
- Multi-tenant schema with RLS on all tables, composite FKs, audit triggers, plan-limit triggers.
- Auth with mandatory email verification; onboarding wizard; org switcher.
- Restaurant dashboard: KPIs, orders (realtime), menu/categories (drag & drop), products (images, bulk edit, duplicate), modifiers, branches (hours, holidays, pause, per-branch availability), tables, QR (PNG/SVG/print/regenerate), staff & RBAC, reports (+CSV/print), customization (3 templates, live preview), subscription & invoices, support tickets, notifications, settings & audit log.
- Kitchen display with sound alert, timers, full screen, branch filter, offline resync.
- Public menu (AR/EN, RTL), product options, cart, checkout (dine-in via table QR / pickup), server-side pricing & VAT, idempotent ordering, order tracking.
- Super Admin: metrics (MRR/ARR/churn/growth), restaurants management, plans editor, subscriptions, invoices & manual payments, coupons, users, support, audit, platform settings, time-boxed support access.
- Marketing site with live pricing, FAQ, contact, privacy & terms drafts.
- Tests: 14 unit, 56 integration (isolation, pricing, idempotency, RBAC, limits, lifecycle, realtime, storage, admin), 5 Playwright E2E.

### Fixed during QA
- Org hard-delete failed on audit FK during cascade (migration 012).
- Sign-out from the user menu didn't submit (Radix unmounted the form).
- Menu bottom sheets lost theme colors (portal outside themed wrapper).
- Admin pages ran (DB-denied) queries before the layout's 404 for non-staff — every admin page now guards itself.
- Landing header overflow at tablet width; KDS header forced zoom-out on phones.
