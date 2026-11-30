import { describe, expect, it } from "vitest";
import { formatMoney, fromMinor, toMinor } from "@/lib/format";

describe("money helpers (integer minor units)", () => {
  it("parses decimal input without floating point drift", () => {
    expect(toMinor("12")).toBe(1200);
    expect(toMinor("12.5")).toBe(1250);
    expect(toMinor("0.1")).toBe(10);
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor("12,75")).toBe(1275);
    expect(toMinor("١٥")).toBe(1500); // Arabic-Indic digits
  });
  it("rejects invalid amounts", () => {
    for (const bad of ["", "abc", "-1", "1.234", "1e3", "12.", "99999999"]) expect(toMinor(bad), bad).toBeNull();
  });
  it("round-trips through fromMinor", () => {
    for (const v of [0, 5, 100, 1250, 1999, 123456]) expect(toMinor(fromMinor(v))).toBe(v);
  });
  it("formats SAR with Latin digits", () => {
    expect(formatMoney(1500, "SAR", "en")).toMatch(/15/);
    expect(formatMoney(1250, "SAR", "ar")).toMatch(/12\.50/);
  });
});
