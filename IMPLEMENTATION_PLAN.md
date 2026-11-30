# Implementation plan

| Phase | Scope | Status |
|---|---|---|
| 1. Foundation | Environment review, architecture, Next.js 16 + Supabase, schema (35+ tables), RLS, auth, design system, test harness | ✅ |
| 2. Platform admin | Super Admin metrics, restaurants, plans, subscriptions, users, invoices/payments, coupons, audit, settings | ✅ |
| 3. Restaurant admin | Dashboard KPIs, branches, categories, products, modifiers, image upload | ✅ |
| 4. Digital menu | Customer menu, cart, theming (3 templates), QR codes, tables | ✅ |
| 5. Orders | Order placement, management board, KDS, Realtime, customer tracking | ✅ |
| 6. Commercial ops | Reports + CSV, staff/RBAC, subscription self-service, support tickets, notifications | ✅ |
| 7. Quality | Integration security suite, unit, E2E, responsive screenshots, docs | ✅ (see PROGRESS for open items) |

## Out of scope for v1 (by decision)
Native apps, delivery, inventory/recipes/costing, accounting, payroll, POS integrations, loyalty, AI, complex integrations.

## Next (v1.1 candidates)
1. Real payment gateway (Moyasar or Tap): implement adapter + webhook route + `record_provider_payment` SQL function. **Needs merchant account + API keys.**
2. Production SMTP + email channel for notifications (`notification_deliveries` queue already exists).
3. WhatsApp/SMS channel (provider account needed).
4. CSP header with nonces, CAPTCHA on signup, MFA for platform staff, edge rate limiting.
5. ZATCA e-invoicing for subscription invoices (Phase 2 requirements) if MenusaaS issues tax invoices.
6. Per-branch product price overrides; category/product image galleries (table `product_images` exists).
