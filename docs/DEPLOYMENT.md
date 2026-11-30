# Deployment, operations & backup

## 1. Supabase (production)
1. Create a project (region close to KSA users, e.g. `eu-central-1` / Frankfurt, or `me-central-1` if offered). Free tier works for 5–10 restaurants; Pro ($25/mo) adds daily backups, PITR add-on and no auto-pause.
2. Link and push migrations: `supabase link --project-ref <ref>` then `supabase db push`.
3. Auth → URL configuration: Site URL `https://<your-domain>`, redirect URLs `https://<your-domain>/**`. Keep "Confirm email" ON; min password 8.
4. Auth → SMTP: configure a real sender (e.g. Amazon SES, Resend, Postmark). Supabase's built-in mailer is rate-limited and not for production.
5. Enable `pg_cron` (Database → Extensions) if it wasn't enabled by the migration; the job `menusaas-subscription-lifecycle` should appear in `cron.job`.
6. Create the first platform owner: sign up through the site, verify email, then on a trusted machine with the service key: `pnpm admin:grant you@domain.com platform_owner`.
7. In Admin → Platform settings, fill bank transfer details and support contact.

## 2. Vercel
- Import the repo, framework Next.js, install `pnpm install`, build `pnpm build`.
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `PAYMENT_PROVIDER=manual`. **Do not** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel — the app doesn't need it.
- Add a Firewall rate-limit rule for `POST /m/*` and `/login` (complements in-app limits).
- Custom domain + HTTPS (automatic).

## 3. Verification before go-live
```
pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e
```
Run the integration suite against a **staging** Supabase project, never production (the helpers refuse non-local URLs by default).

## 4. Backup & restore
- Supabase Pro: automatic daily backups (7 days), optional Point-in-Time Recovery.
- Independent logical backup (recommended nightly, e.g. GitHub Action or cron box):
  ```
  supabase db dump --db-url "$DATABASE_URL" -f backup-schema.sql
  supabase db dump --db-url "$DATABASE_URL" --data-only -f backup-data.sql
  ```
  Store encrypted (e.g. S3 with SSE + lifecycle). Storage objects: sync `menu-media` and `support-files` buckets with `rclone` via the S3-compatible endpoint.
- Restore drill (quarterly): create a fresh project → `psql -f backup-schema.sql` → `psql -f backup-data.sql` → point a preview deployment at it → run e2e.
- Never delete tenant data on subscription expiry; hard deletion of an organization is a manual, platform-owner SQL operation (cascades are in place and audited).

## 5. Monitoring
- Server logs are structured JSON (`order.placed`, `order.rejected`, render errors with digest). Use Vercel Log Drains or an error tracker (Sentry DSN slot in `.env.example`).
- Supabase: Advisors (security/performance), Logs Explorer, Realtime inspector.

## 6. Cost estimate (first 5–10 restaurants)
| Service | Plan | Monthly |
|---|---|---|
| Vercel | Hobby (non-commercial) → Pro for commercial use | $0 → $20 |
| Supabase | Free → Pro (backups, no pausing) | $0 → $25 |
| Email (SES/Resend) | low volume | ~$0–5 |
| Domain | .com / .sa | ~$1–4 |
| **Total** | | **≈ $45–55 / month** on paid tiers |
Prices change — verify on vendor sites before committing.
