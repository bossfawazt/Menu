import { describe, expect, it } from "vitest";
import { categorySchema, modifierGroupSchema, productSchema } from "@/features/menu/schemas";

const uuid = "11111111-1111-4111-8111-111111111111";

describe("server-side validation schemas", () => {
  it("product: converts prices to minor units and rejects sale >= price", () => {
    const base = { category_id: uuid, name_ar: "لاتيه", price: "15", sale_price: "", is_available: true, is_visible: true, is_featured: false, all_branches: true, branch_ids: [], modifier_group_ids: [] };
    const ok = productSchema.parse(base);
    expect(ok.price).toBe(1500);
    expect(ok.sale_price).toBeNull();
    expect(productSchema.safeParse({ ...base, sale_price: "15" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, price: "-3" }).success).toBe(false);
    expect(productSchema.parse({ ...base, allergens: "حليب، مكسرات , gluten" }).allergens).toEqual(["حليب", "مكسرات", "gluten"]);
  });
  it("modifier group: single choice forces max 1", () => {
    const g = modifierGroupSchema.parse({ name_ar: "الحجم", selection_type: "single", min_select: 1, max_select: 5, options: [{ name_ar: "صغير", price: "0", is_default: true, is_available: true }] });
    expect(g.max_select).toBe(1);
    expect(modifierGroupSchema.safeParse({ name_ar: "x", selection_type: "multiple", min_select: 3, max_select: 2, options: [{ name_ar: "a", price: "0", is_default: false, is_available: true }] }).success).toBe(false);
    expect(modifierGroupSchema.safeParse({ name_ar: "x", selection_type: "single", min_select: 0, max_select: 1, options: [] }).success).toBe(false);
  });
  it("category: time window requires both ends", () => {
    const base = { name_ar: "قسم", is_visible: true, all_branches: true, branch_ids: [] };
    expect(categorySchema.safeParse({ ...base, available_from: "08:00", available_to: "" }).success).toBe(false);
    expect(categorySchema.safeParse({ ...base, available_from: "08:00", available_to: "12:00" }).success).toBe(true);
    expect(categorySchema.safeParse({ ...base, available_from: "", available_to: "" }).success).toBe(true);
  });
});
