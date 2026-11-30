# Security

## Model
- **Authentication**: Supabase Auth (email + password, mandatory email confirmation, PKCE callback). Organization creation additionally requires `email_confirmed_at` in SQL.
- **Authorization**: RLS on **every** public table; helpers in the unexposed `private` schema. Sensitive writes only through SECURITY DEFINER RPCs that re-check permission, branch scope, plan features/limits, and state transitions.
- **Tenant isolation**: org-scoped policies + composite FKs + storage folder policies + RLS-filtered Realtime. Verified by integration tests that attack directly via the API (`tests/integration/tenant-isolation.test.ts`) and a mutation check (an injected permissive policy makes the suite fail).
- **No service role at runtime**: the service key is only used by CLI scripts (`admin:grant`, dev seed) and tests. It is never prefixed `NEXT_PUBLIC_`.
- **RBAC**: 7 restaurant roles with ranks; you can only assign roles ranked below yours, never the owner role, never your own membership. Branch-scoped roles must have branches.
- **Platform staff**: granted only via CLI. Support staff see aggregates only; tenant data requires an explicit, reasoned, ≤72 h, read-only grant that is audited and shown to the restaurant.

## Specific protections
| Threat | Mitigation |
|---|---|
| Price tampering | Client sends only product/option ids + quantities; `place_order` computes everything from DB rows |
| Duplicate orders | `idempotency_key` unique per org + request hash; concurrent duplicates return the original |
| Order spam | Per-IP limit in server action; per-device (5/10 min) and per-branch (60/min) limits in SQL; payload size caps |
| IDOR | All lookups go through RLS; ids from the client are never trusted for org scoping |
| Plan bypass | DB triggers (branches/products), RPC checks (staff, features), entitlements computed server-side |
| XSS | React escaping; theme values restricted by CHECK (hex colors, enums); no user HTML rendered; QR SVG generated locally |
| SQL injection | Parameterized PostgREST/RPC calls; plpgsql without dynamic SQL on user input |
| CSRF | Server Actions (origin-checked by Next); sign-out is POST with SameSite=Lax cookies |
| Uploads | MIME allow-list + 5 MB at bucket level, client re-encodes to WebP, folder policy per org |
| Fake payments | Online "paid" cannot be set manually; subscription activates only via `admin_record_payment` or a future verified webhook |
| CSV injection | Cells starting with `= + - @` are prefixed |
| Headers | nosniff, frame DENY, referrer policy, HSTS, permissions policy |

## Personal data (Saudi PDPL)
Customers can order without an account; only name/phone when the restaurant requires them. Order tracking exposes no customer data. Audit logs record actor and changed column names, not values.

## Known limitations / next steps
- In-memory auth/IP rate limits are per server instance → add Vercel Firewall or an edge rate limiter in production.
- No CAPTCHA on signup yet (Supabase supports hCaptcha/Turnstile — needs keys).
- Content-Security-Policy header not yet set (needs nonce setup for Next scripts).
- MFA for platform staff recommended before launch.
