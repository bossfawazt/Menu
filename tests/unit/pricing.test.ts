import { describe, expect, it } from "vitest";
import { cartTotals, lineKey, unitPrice, validateSelection } from "@/features/public-menu/pricing";
import type { PublicGroup, PublicProduct } from "@/features/public-menu/types";

const groups: Record<string, PublicGroup> = {
  size: { id: "size", name_ar: "الحجم", name_en: null, selection_type: "single", min_select: 1, max_select: 1, options: [
    { id: "s", name_ar: "صغير", name_en: null, price_minor: 0, is_default: true, is_available: true },
    { id: "l", name_ar: "كبير", name_en: null, price_minor: 600, is_default: false, is_available: true }] },
  extras: { id: "extras", name_ar: "إضافات", name_en: null, selection_type: "multiple", min_select: 0, max_select: 2, options: [
    { id: "v", name_ar: "فانيلا", name_en: null, price_minor: 200, is_default: false, is_available: true },
    { id: "c", name_ar: "كراميل", name_en: null, price_minor: 200, is_default: false, is_available: true },
    { id: "e", name_ar: "شوت", name_en: null, price_minor: 400, is_default: false, is_available: true }] },
};
const latte: PublicProduct = { id: "p", name_ar: "لاتيه", name_en: null, description_ar: null, description_en: null, image_path: null,
  price_minor: 1200, sale_price_minor: null, calories: null, allergens: [], is_featured: false, prep_minutes: null, is_available: true, modifier_group_ids: ["size", "extras"] };

describe("client display pricing (mirrors the server)", () => {
  it("adds modifier prices to the base or sale price", () => {
    expect(unitPrice(latte, groups, ["l", "v"])).toBe(2000);
    expect(unitPrice({ ...latte, sale_price_minor: 1000 }, groups, ["s"])).toBe(1000);
  });
  it("validates min/max per group", () => {
    expect(validateSelection(latte, groups, [])).toEqual(["size"]);
    expect(validateSelection(latte, groups, ["s", "l"])).toEqual(["size"]);
    expect(validateSelection(latte, groups, ["s", "v", "c", "e"])).toEqual(["extras"]);
    expect(validateSelection(latte, groups, ["l", "v", "c"])).toEqual([]);
  });
  it("computes VAT inclusive and exclusive totals", () => {
    const lines = [{ key: "a", product_id: "p", quantity: 2, option_ids: [], notes: "", name_ar: "", name_en: null, unit_minor: 2300, options_label: "" }];
    expect(cartTotals(lines, 1500, true)).toEqual({ subtotal: 4600, tax: 600, total: 4600, count: 2 });
    expect(cartTotals(lines, 1500, false)).toEqual({ subtotal: 4600, tax: 690, total: 5290, count: 2 });
  });
  it("cart line keys are order-independent for options", () => {
    expect(lineKey("p", ["b", "a"], " x ")).toBe(lineKey("p", ["a", "b"], "x"));
  });
});
