import { z } from "zod";
import { toMinor } from "@/lib/format";

const optText = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

export const money = z.union([z.string(), z.number()]).transform((v, ctx) => {
  const m = toMinor(v);
  if (m === null) {
    ctx.addIssue({ code: "custom", message: "invalid_price" });
    return z.NEVER;
  }
  return m;
});

export const optionalMoney = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v, ctx) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const m = toMinor(v);
    if (m === null) {
      ctx.addIssue({ code: "custom", message: "invalid_price" });
      return z.NEVER;
    }
    return m;
  });

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().nullable().or(z.literal("")).transform((v) => v || null);

export const categorySchema = z
  .object({
    name_ar: z.string().trim().min(1).max(80),
    name_en: optText(80),
    description_ar: optText(300),
    description_en: optText(300),
    image_path: z.string().max(300).nullable().optional(),
    is_visible: z.boolean(),
    available_from: time,
    available_to: time,
    all_branches: z.boolean(),
    branch_ids: z.array(z.string().uuid()).max(100),
  })
  .refine((v) => (v.available_from === null) === (v.available_to === null), { path: ["available_to"], message: "both_required" });

export const productSchema = z
  .object({
    category_id: z.string().uuid(),
    name_ar: z.string().trim().min(1).max(120),
    name_en: optText(120),
    description_ar: optText(1000),
    description_en: optText(1000),
    image_path: z.string().max(300).nullable().optional(),
    price: money,
    sale_price: optionalMoney,
    calories: z.union([z.string(), z.number(), z.null()]).optional()
      .transform((v) => (v === null || v === undefined || String(v).trim() === "" ? null : Number(v)))
      .pipe(z.number().int().min(0).max(20000).nullable()),
    allergens: z.string().max(300).optional().transform((v) =>
      (v ?? "").split(/[,،]/).map((s) => s.trim()).filter(Boolean).slice(0, 20)),
    prep_minutes: z.union([z.string(), z.number(), z.null()]).optional()
      .transform((v) => (v === null || v === undefined || String(v).trim() === "" ? null : Number(v)))
      .pipe(z.number().int().min(0).max(600).nullable()),
    is_available: z.boolean(),
    is_visible: z.boolean(),
    is_featured: z.boolean(),
    all_branches: z.boolean(),
    branch_ids: z.array(z.string().uuid()).max(100),
    modifier_group_ids: z.array(z.string().uuid()).max(30),
  })
  .refine((v) => v.sale_price === null || v.sale_price < v.price, { path: ["sale_price"], message: "sale_lt_price" });

export const modifierGroupSchema = z
  .object({
    name_ar: z.string().trim().min(1).max(80),
    name_en: optText(80),
    selection_type: z.enum(["single", "multiple"]),
    min_select: z.coerce.number().int().min(0).max(50),
    max_select: z.coerce.number().int().min(1).max(50),
    options: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          name_ar: z.string().trim().min(1).max(80),
          name_en: optText(80),
          price: money,
          is_default: z.boolean(),
          is_available: z.boolean(),
        }),
      )
      .min(1)
      .max(50),
  })
  .transform((v) => (v.selection_type === "single" ? { ...v, max_select: 1, min_select: Math.min(v.min_select, 1) } : v))
  .refine((v) => v.min_select <= v.max_select, { path: ["min_select"], message: "min_gt_max" });

export type CategoryInput = z.input<typeof categorySchema>;
export type ProductInput = z.input<typeof productSchema>;
export type ModifierGroupInput = z.input<typeof modifierGroupSchema>;
