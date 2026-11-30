"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { fail, ok, type ActionResult } from "@/server/action";

const statusSchema = z.enum(["accepted", "preparing", "ready", "completed", "rejected", "cancelled"]);

export async function updateOrderStatusAction(orderId: string, status: string, note?: string): Promise<ActionResult> {
  await getOrgContext();
  const parsed = z.object({ id: z.string().uuid(), status: statusSchema, note: z.string().max(300).optional() }).safeParse({ id: orderId, status, note });
  if (!parsed.success) return fail("validation");
  const supabase = await createClient();
  // Authorization (permission, branch scope, valid transition) is enforced inside the RPC.
  const { error } = await supabase.rpc("update_order_status", { p_order: parsed.data.id, p_status: parsed.data.status, p_note: parsed.data.note ?? (null as unknown as string) });
  if (error) return fail(error.message);
  revalidatePath(`/dashboard/orders/${orderId}`);
  return ok(undefined);
}

export async function updateOrderPaymentAction(orderId: string, status: "paid" | "unpaid", method: "cash" | "card" | "other"): Promise<ActionResult> {
  await getOrgContext();
  const parsed = z.object({ id: z.string().uuid(), status: z.enum(["paid", "unpaid"]), method: z.enum(["cash", "card", "other"]) }).safeParse({ id: orderId, status, method });
  if (!parsed.success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_order_payment", { p_order: orderId, p_status: status, p_method: method });
  if (error) return fail(error.message);
  revalidatePath(`/dashboard/orders/${orderId}`);
  return ok(undefined);
}
