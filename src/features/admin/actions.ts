"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePlatformStaff } from "@/server/admin";
import { fail, ok, validationFail, type ActionResult } from "@/server/action";
import { toMinor } from "@/lib/format";

const uuid = z.string().uuid();
const reason = z.string().trim().min(3).max(300);

async function done<T>(p: PromiseLike<{ error: { message: string } | null; data?: T }>, paths: string[]): Promise<ActionResult> {
  const { error } = await p;
  if (error) return fail(error.message);
  paths.forEach((x) => revalidatePath(x));
  return ok(undefined);
}

export async function setOrgStatusAction(orgId: string, status: "active" | "suspended", why: string) {
  await requirePlatformStaff(true);
  if (!uuid.safeParse(orgId).success) return fail("validation");
  const supabase = await createClient();
  return done(supabase.rpc("admin_set_org_status", { p_org: orgId, p_status: status, p_reason: why }), [`/admin/restaurants/${orgId}`, "/admin/restaurants"]);
}

export async function extendSubscriptionAction(orgId: string, days: number, why: string) {
  await requirePlatformStaff(true);
  const s = z.object({ orgId: uuid, days: z.number().int().min(1).max(366), why: reason }).safeParse({ orgId, days, why });
  if (!s.success) return validationFail(s.error);
  const supabase = await createClient();
  return done(supabase.rpc("admin_extend_subscription", { p_org: orgId, p_days: days, p_reason: why }), [`/admin/restaurants/${orgId}`]);
}

export async function changePlanAction(orgId: string, planCode: string, cycle: "monthly" | "yearly", days: number | null, why: string) {
  await requirePlatformStaff(true);
  const s = z.object({ orgId: uuid, planCode: z.string().regex(/^[a-z0-9_]{2,30}$/), why: reason }).safeParse({ orgId, planCode, why });
  if (!s.success) return validationFail(s.error);
  const supabase = await createClient();
  return done(supabase.rpc("admin_change_plan", { p_org: orgId, p_plan_code: planCode, p_cycle: cycle, p_days: days as number, p_reason: why }), [`/admin/restaurants/${orgId}`]);
}

export async function grantTrialAction(orgId: string, planCode: string, days: number, why: string) {
  await requirePlatformStaff(true);
  const supabase = await createClient();
  return done(supabase.rpc("admin_grant_trial", { p_org: orgId, p_plan_code: planCode, p_days: days, p_reason: why }), [`/admin/restaurants/${orgId}`]);
}

export async function setDiscountAction(orgId: string, percent: number, why: string) {
  await requirePlatformStaff(true);
  const supabase = await createClient();
  return done(supabase.rpc("admin_set_discount", { p_org: orgId, p_percent: percent, p_reason: why }), [`/admin/restaurants/${orgId}`]);
}

export async function issueInvoiceAction(orgId: string, planCode: string, cycle: "monthly" | "yearly") {
  await requirePlatformStaff(true);
  const supabase = await createClient();
  return done(supabase.rpc("admin_issue_invoice", { p_org: orgId, p_plan_code: planCode, p_cycle: cycle }), [`/admin/restaurants/${orgId}`, "/admin/invoices"]);
}

export async function recordPaymentAction(invoiceId: string, method: string, reference: string, notes: string) {
  await requirePlatformStaff(true);
  const s = z.object({ invoiceId: uuid, method: z.enum(["bank_transfer", "cash", "card", "other"]), reference: z.string().trim().min(3).max(100), notes: z.string().max(500) }).safeParse({ invoiceId, method, reference, notes });
  if (!s.success) return validationFail(s.error);
  const supabase = await createClient();
  return done(supabase.rpc("admin_record_payment", { p_invoice: invoiceId, p_method: method, p_reference: reference, p_notes: notes }), ["/admin/invoices", "/admin/payments", "/admin"]);
}

export async function voidInvoiceAction(invoiceId: string) {
  await requirePlatformStaff(true);
  const supabase = await createClient();
  return done(supabase.rpc("admin_void_invoice", { p_invoice: invoiceId }), ["/admin/invoices"]);
}

export async function requestSupportAccessAction(orgId: string, hours: number, why: string) {
  await requirePlatformStaff();
  const s = z.object({ orgId: uuid, hours: z.number().int().min(1).max(72), why: z.string().trim().min(5).max(300) }).safeParse({ orgId, hours, why });
  if (!s.success) return validationFail(s.error);
  const supabase = await createClient();
  return done(supabase.rpc("admin_request_support_access", { p_org: orgId, p_hours: hours, p_reason: why }), [`/admin/restaurants/${orgId}`]);
}

export async function revokeSupportAccessAction(grantId: string, orgId: string) {
  await requirePlatformStaff();
  const supabase = await createClient();
  return done(supabase.rpc("admin_revoke_support_access", { p_grant: grantId }), [`/admin/restaurants/${orgId}`]);
}

export async function updateTicketAction(ticketId: string, status: string | null, priority: string | null) {
  await requirePlatformStaff();
  const s = z.object({ status: z.enum(["open", "pending", "answered", "closed"]).nullable(), priority: z.enum(["low", "normal", "high", "urgent"]).nullable() }).safeParse({ status, priority });
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  return done(supabase.rpc("admin_update_ticket", { p_ticket: ticketId, p_status: status as string, p_priority: priority as string }), [`/admin/support/${ticketId}`, "/admin/support"]);
}

const money = z.union([z.string(), z.number()]).transform((v, ctx) => {
  const m = toMinor(v);
  if (m === null) { ctx.addIssue({ code: "custom", message: "invalid" }); return z.NEVER; }
  return m;
});
const optInt = z.union([z.string(), z.number(), z.null()]).transform((v) => (v === null || String(v).trim() === "" ? null : Number(v))).pipe(z.number().int().positive().nullable());

const planSchema = z.object({
  code: z.string().regex(/^[a-z0-9_]{2,30}$/),
  name_ar: z.string().trim().min(1).max(60), name_en: z.string().trim().min(1).max(60),
  description_ar: z.string().max(300).optional(), description_en: z.string().max(300).optional(),
  price_monthly: money, price_yearly: money,
  max_branches: optInt, max_products: optInt, max_staff: optInt,
  trial_days: z.coerce.number().int().min(0).max(90),
  is_active: z.boolean(), is_public: z.boolean(), sort_order: z.coerce.number().int().min(0).max(100),
  features: z.array(z.string().regex(/^[a-z_]{2,40}$/)).max(30),
});
export type PlanInput = z.input<typeof planSchema>;

export async function savePlanAction(id: string | null, input: PlanInput): Promise<ActionResult> {
  await requirePlatformStaff(true);
  const s = planSchema.safeParse(input);
  if (!s.success) return validationFail(s.error);
  const { features, price_monthly, price_yearly, ...v } = s.data;
  const row = { ...v, price_monthly_minor: price_monthly, price_yearly_minor: price_yearly };
  const supabase = await createClient();
  let planId = id;
  if (id) {
    const { error } = await supabase.from("plans").update(row).eq("id", id);
    if (error) return fail(error.message);
  } else {
    const { data, error } = await supabase.from("plans").insert(row).select("id").single();
    if (error) return fail(error.message);
    planId = data.id;
  }
  await supabase.from("plan_features").delete().eq("plan_id", planId!);
  if (features.length) {
    const { error } = await supabase.from("plan_features").insert(features.map((f) => ({ plan_id: planId!, feature_key: f, enabled: true })));
    if (error) return fail(error.message);
  }
  revalidatePath("/admin/plans");
  revalidatePath("/");
  return ok(undefined);
}

export async function saveCouponAction(input: { code: string; percent_off: string; max_redemptions: string; valid_until: string; plan_codes: string[] }): Promise<ActionResult> {
  const { user } = await requirePlatformStaff(true);
  const s = z.object({
    code: z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9_-]+$/),
    percent_off: z.coerce.number().int().min(1).max(100),
    max_redemptions: z.string().transform((v) => (v ? Number(v) : null)).pipe(z.number().int().positive().nullable()),
    valid_until: z.string().transform((v) => (v ? new Date(`${v}T23:59:59Z`).toISOString() : null)),
    plan_codes: z.array(z.string()).max(10),
  }).safeParse(input);
  if (!s.success) return validationFail(s.error);
  const supabase = await createClient();
  return done(supabase.from("coupons").insert({ ...s.data, created_by: user.id }), ["/admin/coupons"]);
}

export async function toggleCouponAction(id: string, active: boolean) {
  await requirePlatformStaff(true);
  const supabase = await createClient();
  return done(supabase.from("coupons").update({ is_active: active }).eq("id", id), ["/admin/coupons"]);
}

export async function savePlatformSettingAction(key: "billing.bank_transfer" | "support.contact", value: Record<string, string>): Promise<ActionResult> {
  const { user } = await requirePlatformStaff(true);
  const s = z.record(z.string().regex(/^[a-z_]{2,30}$/), z.string().max(500)).safeParse(value);
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  return done(supabase.from("platform_settings").update({ value: s.data, updated_by: user.id, updated_at: new Date().toISOString() }).eq("key", key), ["/admin/settings"]);
}

export async function runLifecycleAction(): Promise<ActionResult<{ n: number }>> {
  await requirePlatformStaff(true);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_run_lifecycle");
  if (error) return fail(error.message);
  revalidatePath("/admin");
  return ok({ n: data as number });
}
