"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { fail, ok, validationFail, type ActionResult } from "@/server/action";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const themeSchema = z.object({
  template: z.enum(["modern", "minimal", "classic"]),
  primary_color: hex, button_color: hex, background_color: hex,
  font: z.enum(["ibm_plex", "tajawal", "cairo", "almarai"]),
  product_layout: z.enum(["grid", "list"]),
  show_cover: z.boolean(), show_logo: z.boolean(), show_search: z.boolean(), show_calories: z.boolean(), show_featured: z.boolean(),
});
export type ThemeInput = z.infer<typeof themeSchema>;

const pathFor = (orgId: string, p: string | null | undefined) => (p && p.startsWith(`${orgId}/`) ? p : null);

export async function saveThemeAction(input: ThemeInput, branding?: { logo_path: string | null; cover_path: string | null; welcome_ar: string; welcome_en: string }): Promise<ActionResult> {
  const ctx = await getOrgContext();
  if (!ctx.can("theme.manage")) return fail("forbidden");
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) return validationFail(parsed.error);
  const supabase = await createClient();
  // Only validated enum/hex values are stored; no free-form CSS/HTML is accepted.
  const { error } = await supabase.from("menu_themes").update({ ...parsed.data, published_at: new Date().toISOString(), draft: null }).eq("org_id", ctx.orgId);
  if (error) return fail(error.message);
  if (branding && ctx.can("org.manage")) {
    const b = z.object({ welcome_ar: z.string().trim().max(300), welcome_en: z.string().trim().max(300) }).safeParse(branding);
    if (!b.success) return validationFail(b.error);
    const { error: e1 } = await supabase.from("organizations").update({ logo_path: pathFor(ctx.orgId, branding.logo_path), cover_path: pathFor(ctx.orgId, branding.cover_path) }).eq("id", ctx.orgId);
    if (e1) return fail(e1.message);
    const { error: e2 } = await supabase.from("restaurant_settings").update({ welcome_message_ar: b.data.welcome_ar || null, welcome_message_en: b.data.welcome_en || null }).eq("org_id", ctx.orgId);
    if (e2) return fail(e2.message);
  }
  revalidatePath(`/m/${ctx.org.slug}`);
  revalidatePath("/dashboard/customize");
  return ok(undefined);
}

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  business_type: z.enum(["restaurant", "cafe", "bakery", "sweets", "juices", "food_truck", "other"]),
  city: z.string().trim().max(80),
  phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+?[0-9]{7,15})?$/)),
  timezone: z.enum(["Asia/Riyadh", "Asia/Dubai", "Asia/Kuwait", "Asia/Qatar", "Asia/Bahrain", "Asia/Muscat"]),
  tax_rate: z.coerce.number().min(0).max(50),
  prices_include_tax: z.boolean(),
  tax_number: z.string().trim().max(30),
  require_customer_name: z.boolean(),
  require_customer_phone: z.boolean(),
  allow_order_notes: z.boolean(),
  default_locale: z.enum(["ar", "en"]),
});
export type SettingsInput = z.input<typeof settingsSchema>;

export async function saveSettingsAction(input: SettingsInput): Promise<ActionResult> {
  const ctx = await getOrgContext();
  if (!ctx.can("org.manage")) return fail("forbidden");
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return validationFail(parsed.error);
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update({ name: v.name, business_type: v.business_type, city: v.city || null, phone: v.phone || null, timezone: v.timezone }).eq("id", ctx.orgId);
  if (error) return fail(error.message);
  const { error: e2 } = await supabase.from("restaurant_settings").update({
    tax_rate_bps: Math.round(v.tax_rate * 100), prices_include_tax: v.prices_include_tax, tax_number: v.tax_number || null,
    require_customer_name: v.require_customer_name, require_customer_phone: v.require_customer_phone,
    allow_order_notes: v.allow_order_notes, default_locale: v.default_locale,
  }).eq("org_id", ctx.orgId);
  if (e2) return fail(e2.message);
  revalidatePath("/dashboard", "layout");
  revalidatePath(`/m/${ctx.org.slug}`);
  return ok(undefined);
}

export async function updateProfileAction(input: { full_name: string; phone: string }): Promise<ActionResult> {
  const ctx = await getOrgContext();
  const s = z.object({ full_name: z.string().trim().min(2).max(120), phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+?[0-9]{7,15})?$/)) }).safeParse(input);
  if (!s.success) return validationFail(s.error);
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: s.data.full_name, phone: s.data.phone || null }).eq("id", ctx.userId);
  return error ? fail(error.message) : ok(undefined);
}
