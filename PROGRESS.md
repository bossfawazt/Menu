# PROGRESS — read this first in a new session

_Last updated: 2026-12-01_

## Where things are
- Repo: github.com/bossfawazt/menu (branch `main`).
- Supabase cloud project `menusaas` (ref `lbljrdoqqdainbfvgqre`, eu-central-1, free plan). All 14 migrations applied (applied via the Supabase MCP connector, so the CLI's migration history table may not list them — use `supabase migration repair` before the first `supabase db push`).
- Vercel project `menusaas` (team bossfawazt-2492s-projects), linked to the repo; pushes to `main` deploy to production. Production URL: https://menusaas-seven.vercel.app. Functions region: fra1.
- Vercel env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SITE_URL, PAYMENT_PROVIDER=manual. No service-role key on Vercel (by design).
- Still local-only: dev seed data. No payment gateway, SMTP or SMS provider connected.

## Phase status
All 7 phases implemented (see IMPLEMENTATION_PLAN.md).

## Verification (last run)
| Command | Result |
|---|---|
| `pnpm install` | ✅ |
| `pnpm lint` | ✅ 0 errors (3 informational React-Compiler warnings about react-hook-form `watch`) |
| `pnpm typecheck` | ✅ |
| `pnpm test` | ✅ 70/70 (14 unit + 56 integration against local Supabase) |
| `pnpm build` | ✅ |
| `pnpm test:e2e` | ✅ 5/5 against production build (`E2E_PROD=1`) |
| Responsive screenshots | `docs/screenshots/*-{mobile,tablet,desktop}.jpg` (390/768/1440) |

## How to resume
```
pnpm install
SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io pnpm db:start   # registry override only if ECR is blocked
pnpm db:reset && pnpm db:seed:dev
pnpm dev
```

## Open items / decisions needed from the owner
1. **Supabase Auth URL settings** (dashboard → Authentication → URL Configuration): Site URL `https://menusaas-seven.vercel.app`, redirect URL `https://menusaas-seven.vercel.app/**`. Without this, confirmation emails link to localhost.
2. **First platform owner**: sign up on the site, then run `pnpm admin:grant <email> platform_owner` with the cloud service key (or insert into `platform_staff` via SQL).
3. **SMTP provider** for verification/reset emails in production.
4. **Payment gateway** account (Moyasar/Tap) if online subscription payment is wanted; until then bank transfer + manual confirmation.
5. Legal review of `/privacy` and `/terms` drafts.
6. Bank transfer details + support contact in Admin → Platform settings.

## Known limitations
- In-memory rate limits are per instance (add Vercel Firewall rules).
- No CSP header / CAPTCHA / MFA yet (see SECURITY.md).
- Email/WhatsApp/SMS notification channels are queued but not sent (no provider connected — by design, nothing is claimed as sent).
- Customization preview in the dashboard uses system fallbacks for Tajawal/Cairo/Almarai (the real menu loads them).
