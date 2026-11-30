# PROGRESS — read this first in a new session

_Last updated: 2026-11-30_

## Where things are
- Code lives in this repo (built in `/home/user/menusaas` during the first session).
- Database: **local Supabase only** (Docker). No cloud project has been created or migrated. 13 migrations in `supabase/migrations`.
- Not deployed anywhere. No payment gateway, SMTP or SMS provider connected.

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
1. **Supabase cloud project** for staging/production (free tier OK for pilot) — then `supabase db push`.
2. **Vercel project + domain** and approval to deploy (not done; must not publish without approval).
3. **SMTP provider** for verification/reset emails in production.
4. **Payment gateway** account (Moyasar/Tap) if online subscription payment is wanted; until then bank transfer + manual confirmation.
5. Legal review of `/privacy` and `/terms` drafts.
6. Bank transfer details + support contact in Admin → Platform settings.

## Known limitations
- In-memory rate limits are per instance (add Vercel Firewall rules).
- No CSP header / CAPTCHA / MFA yet (see SECURITY.md).
- Email/WhatsApp/SMS notification channels are queued but not sent (no provider connected — by design, nothing is claimed as sent).
- Customization preview in the dashboard uses system fallbacks for Tajawal/Cairo/Almarai (the real menu loads them).
