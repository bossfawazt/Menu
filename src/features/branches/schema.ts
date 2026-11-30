import { z } from "zod";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const optText = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));
const coord = (min: number, max: number) =>
  z.union([z.string(), z.number(), z.null()]).optional()
    .transform((v) => (v === null || v === undefined || String(v).trim() === "" ? null : Number(v)))
    .pipe(z.number().min(min).max(max).nullable());

export const branchSchema = z.object({
  name_ar: z.string().trim().min(1).max(80),
  name_en: optText(80),
  address: optText(300),
  city: optText(80),
  phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+?[0-9]{7,15})?$/)).transform((v) => v || null),
  latitude: coord(-90, 90),
  longitude: coord(-180, 180),
  image_path: z.string().max(300).nullable().optional(),
  status: z.enum(["active", "inactive"]),
  accepting_orders: z.boolean(),
  accepts_dine_in: z.boolean(),
  accepts_pickup: z.boolean(),
  working_hours: z.record(z.string().regex(/^[0-6]$/), z.array(z.object({ open: hhmm, close: hhmm })).max(4)),
  holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(60),
});
export type BranchInput = z.input<typeof branchSchema>;

