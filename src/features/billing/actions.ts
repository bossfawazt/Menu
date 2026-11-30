"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { fail, ok, type ActionResult } from "@/server/action";

export async function requestPlanAction(input: { plan_code: string; cycle: "monthly" | "yearly"; coupon?: string; trial?: boolean }): Promise<ActionResult<{ result: string }>> {
  const ctx = await getOrgContext();
  if (!ctx.can("billing.manage")) return fail("forbidden");
  const s = z.object({ plan_code: z.string().regex(/^[a-z0-9_]{2,30}$/), cycle: z.enum(["monthly", "yearly"]), coupon: z.string().trim().max(30).optional(), trial: z.boolean().optional() }).safeParse(input);
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_plan_change", {
    p_org: ctx.orgId, p_plan_code: s.data.plan_code, p_cycle: s.data.cycle,
    p_coupon: (s.data.coupon || null) as string, p_start_trial: Boolean(s.data.trial),
  });
  if (error) return fail(error.message);
  revalidatePath("/dashboard", "layout");
  return ok({ result: (data as { result: string }).result });
}

export async function setCancelAction(cancel: boolean): Promise<ActionResult> {
  const ctx = await getOrgContext();
  if (!ctx.can("billing.manage")) return fail("forbidden");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_cancel_at_period_end", { p_org: ctx.orgId, p_cancel: cancel });
  if (error) return fail(error.message);
  revalidatePath("/dashboard/subscription");
  return ok(undefined);
}
