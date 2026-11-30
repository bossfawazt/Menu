import { describe, expect, it } from "vitest";
import { resolvePeriod, zonedDate, zonedStartOfDay } from "@/lib/dates";

describe("timezone-aware periods", () => {
  it("computes local midnight in Riyadh (UTC+3) as 21:00 UTC the previous day", () => {
    const now = new Date("2026-11-30T10:00:00Z"); // 13:00 in Riyadh
    expect(zonedStartOfDay("Asia/Riyadh", 0, now).toISOString()).toBe("2026-11-29T21:00:00.000Z");
    const late = new Date("2026-11-30T22:30:00Z"); // 01:30 next day in Riyadh
    expect(zonedStartOfDay("Asia/Riyadh", 0, late).toISOString()).toBe("2026-11-30T21:00:00.000Z");
  });
  it("parses custom dates in the restaurant timezone", () => {
    expect(zonedDate("2026-01-15", "Asia/Riyadh")!.toISOString()).toBe("2026-01-14T21:00:00.000Z");
    expect(zonedDate("not-a-date", "Asia/Riyadh")).toBeNull();
  });
  it("falls back to today for invalid custom ranges", () => {
    expect(resolvePeriod("Asia/Riyadh", "custom", "2026-02-01", "2026-01-01").key).toBe("today");
    expect(resolvePeriod("Asia/Riyadh", "30d").bucket).toBe("day");
  });
});
