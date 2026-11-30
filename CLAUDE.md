@AGENTS.md

# MenusaaS — notes for Claude Code sessions

Read PROGRESS.md first: it records what is done, verified, and what's next.

- Tenant isolation lives in PostgreSQL (RLS + SECURITY DEFINER RPCs in `supabase/migrations`). Never add a service-role client to request handlers; `SUPABASE_SERVICE_ROLE_KEY` is for CLI scripts and tests only.
- Writes to orders, members, subscriptions, invoices, payments go through RPCs that re-check permissions. Don't add direct table write policies for them.
- Money = integer minor units (`*_minor`). Prices are computed only in `place_order`.
- Every new tenant table: `org_id`, `unique (org_id, id)`, composite FKs to parents, RLS enabled, policies using `private.*` helpers, audit trigger if it's business data. Add an isolation test in `tests/integration`.
- UI strings live in `src/i18n/dictionaries/{ar,en}.ts` (en is type-checked against ar).
- Admin pages must call `requirePlatformStaff()` themselves (layouts and pages render in parallel).
- After schema changes: new migration file → `pnpm db:reset` → `pnpm db:types` → `pnpm test`.
- Verification: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`.
