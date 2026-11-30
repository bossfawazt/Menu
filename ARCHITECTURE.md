# Architecture

## Shape
A **modular monolith**: one Next.js app + one Supabase project (Postgres, Auth, Storage, Realtime). No per-tenant databases or deployments. Scales from 5 to thousands of restaurants by adding rows, not infrastructure.

```
Browser ──► Next.js (Vercel)
             ├─ proxy.ts            session refresh + optimistic redirects only
             ├─ Server Components   reads with the USER's JWT  ─┐
             ├─ Server Actions      zod validation → RPC/table ─┼─► PostgreSQL (RLS on every table)
             └─ Route handlers      /q/[token], CSV export     ─┘     ├─ private.* auth helpers
Browser ──► Supabase Realtime (orders/notifications, RLS-filtered)    ├─ SECURITY DEFINER RPCs
Browser ──► Supabase Storage (tenant-scoped folder policies)          └─ triggers: audit, plan limits
```

**Authorization is enforced in the database.** The app has no service-role client in its request path; even a bug in a server action cannot cross tenants because every query runs as the signed-in user (or `anon`) under RLS.

## Source layout
```
src/app/(marketing)     landing, privacy, terms
src/app/(auth)          login, signup, forgot/reset password;  app/auth/* callbacks
src/app/onboarding      restaurant creation wizard
src/app/dashboard/*     restaurant dashboard (one page per function)
src/app/kds             kitchen display
src/app/m/[slug]        public menu, /order/[token] tracking;  app/q/[token] QR entry
src/app/admin/*         Super Admin
src/app/api/reports     CSV export
src/features/*          domain modules: actions (server), schemas (zod), client components
src/server/*            auth/org context, action helpers, rate limit, payments abstraction
src/components/{ui,shared,layout}
src/i18n                ar (default, RTL) / en dictionaries
supabase/migrations     schema, RLS, RPCs, seed reference data
tests/{unit,integration,e2e}
```

## Key flows
- **Tenant context**: `getOrgContext()` loads the user's memberships (RLS), picks the active org from a cookie *validated against memberships*, loads permissions + entitlements (`get_org_entitlements`).
- **Ordering**: customer → server action (IP rate limit, zod) → `place_order` RPC as `anon` → validates branch/table/hours/availability/modifiers, computes prices & VAT, idempotency, writes order + items + modifiers + history atomically, notifies staff.
- **Realtime**: dashboards subscribe to `postgres_changes` on `orders` filtered by `org_id`; Realtime evaluates RLS per subscriber. Lists resync on (re)connect, focus, and every 60 s.
- **Customer tracking**: 48-hex secret token, polled every 5 s via RPC (no anonymous Realtime).
- **Plans**: `plans`/`plan_features` drive limits; `subscription_state()` computes trial/active/grace/expired live; triggers enforce branch/product limits; RPCs enforce staff limits & features; expired ⇒ free plan limits, data kept.
- **Payments**: `server/payments` abstraction. Only `manual` (bank transfer confirmed by platform owner) is active. Moyasar/Tap adapters throw `ProviderNotConfiguredError` — no simulated success.

## Caching
All tenant pages are dynamic (cookies). No shared cache of tenant data. Public menu is rendered per request from `get_public_menu` (safe to add CDN caching keyed by slug later).
