/** Timezone helpers: DB stores UTC; ranges are computed in the restaurant's timezone. */
function tzOffsetMs(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** UTC instant of local midnight `daysAgo` days before today in `timeZone`. */
export function zonedStartOfDay(timeZone: string, daysAgo = 0, now = new Date()) {
  const offset = tzOffsetMs(now, timeZone);
  const local = new Date(now.getTime() + offset);
  const midnightLocalAsUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysAgo);
  return new Date(midnightLocalAsUtc - offset);
}

export function zonedStartOfMonth(timeZone: string, now = new Date()) {
  const offset = tzOffsetMs(now, timeZone);
  const local = new Date(now.getTime() + offset);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - offset);
}

export function zonedStartOfYear(timeZone: string, now = new Date()) {
  const offset = tzOffsetMs(now, timeZone);
  const local = new Date(now.getTime() + offset);
  return new Date(Date.UTC(local.getUTCFullYear(), 0, 1) - offset);
}

/** Parse a YYYY-MM-DD as local midnight in timeZone. */
export function zonedDate(ymd: string, timeZone: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const guess = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Date(guess.getTime() - tzOffsetMs(guess, timeZone));
}

export type PeriodKey = "today" | "7d" | "30d" | "month" | "year" | "custom";

export function resolvePeriod(
  timeZone: string,
  period: string | undefined,
  from?: string,
  to?: string,
): { key: PeriodKey; from: Date; to: Date; bucket: "hour" | "day" | "month" } {
  const now = new Date();
  const tomorrow = zonedStartOfDay(timeZone, -1, now);
  switch (period) {
    case "7d": return { key: "7d", from: zonedStartOfDay(timeZone, 6, now), to: tomorrow, bucket: "day" };
    case "30d": return { key: "30d", from: zonedStartOfDay(timeZone, 29, now), to: tomorrow, bucket: "day" };
    case "month": return { key: "month", from: zonedStartOfMonth(timeZone, now), to: tomorrow, bucket: "day" };
    case "year": return { key: "year", from: zonedStartOfYear(timeZone, now), to: tomorrow, bucket: "month" };
    case "custom": {
      const f = from ? zonedDate(from, timeZone) : null;
      const t = to ? zonedDate(to, timeZone) : null;
      if (f && t && t >= f && t.getTime() - f.getTime() <= 400 * 86400_000) {
        const end = new Date(t.getTime() + 86400_000);
        const days = (end.getTime() - f.getTime()) / 86400_000;
        return { key: "custom", from: f, to: end, bucket: days <= 1 ? "hour" : days > 92 ? "month" : "day" };
      }
      return { key: "today", from: zonedStartOfDay(timeZone, 0, now), to: tomorrow, bucket: "hour" };
    }
    default: return { key: "today", from: zonedStartOfDay(timeZone, 0, now), to: tomorrow, bucket: "hour" };
  }
}
