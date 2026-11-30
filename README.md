# MenusaaS

Multi-tenant SaaS for restaurant & café digital menus and order management (Saudi Arabia / GCC). Arabic-first (RTL) with English.

**Five systems in one modular monolith:** marketing site · Super Admin panel (`/admin`) · restaurant dashboard (`/dashboard`) · kitchen display (`/kds`) · public digital menu (`/m/[slug]`).

## Stack
Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 6 (strict) · Tailwind CSS 4 · shadcn/ui-style components on Radix · Lucide · Supabase (Postgres 17, Auth, Storage, Realtime) · Zod · React Hook Form · Recharts · Vitest · Playwright · pnpm.

## Quick start (local)
Requirements: Node 22+, pnpm 10, Docker.

```bash
pnpm install
pnpm db:start          # local Supabase (Postgres, Auth, Storage, Realtime, Mailpit)
pnpm db:reset          # applies supabase/migrations/*
cp .env.example .env.local   # fill keys printed by `pnpm db:start` (supabase status)
pnpm db:seed:dev       # optional demo café "demo-cafe" + logins (local only)
pnpm dev               # http://localhost:3000
```

Demo logins after `db:seed:dev` (password `Demo-Pass-2026`): `demo@menusaas.local` (restaurant owner), `cashier@…`, `kitchen@…`, `owner@menusaas.local` (platform owner). Emails sent locally (verification, reset) appear in Mailpit at http://127.0.0.1:54324.

> If Docker Hub is the only reachable registry, start Supabase with `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io pnpm db:start`.

## Scripts
| Script | Purpose |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js |
| `pnpm lint` / `typecheck` | ESLint / `tsc --noEmit` |
| `pnpm test` | Vitest unit + integration (integration needs local Supabase) |
| `pnpm test:e2e` | Playwright end-to-end (local Supabase + app on :3000) |
| `pnpm db:start` / `db:stop` / `db:reset` / `db:types` | Supabase CLI |
| `pnpm db:seed:dev` | Local demo data (refuses non-local URLs) |
| `pnpm admin:grant <email> [platform_owner\|platform_support]` | Grant platform staff role (service key, CLI only) |

## Docs
[ARCHITECTURE](ARCHITECTURE.md) · [DATABASE](DATABASE.md) · [SECURITY](SECURITY.md) · [DEPLOYMENT & BACKUP](docs/DEPLOYMENT.md) · [Platform owner guide](docs/GUIDE_PLATFORM_OWNER.md) · [Restaurant guide](docs/GUIDE_RESTAURANT.md) · [IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md) · [PROGRESS](PROGRESS.md) · [CHANGELOG](CHANGELOG.md)
