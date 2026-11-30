import "server-only";

/**
 * In-memory fixed-window limiter for auth endpoints (per server instance).
 * Public order placement is additionally limited inside PostgreSQL (place_order),
 * which holds across instances. For multi-region production add an edge limiter
 * (e.g. Vercel Firewall rate-limit rules).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return true;
  }
  b.count += 1;
  return b.count <= max;
}
