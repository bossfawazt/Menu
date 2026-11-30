"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { getPlatformRole } from "@/server/auth";
import { fail, ok, type ActionResult } from "@/server/action";

const attachment = z.string().regex(/^[0-9a-f-]{36}\/support\/[0-9a-f-]{36}\.(webp|png|jpg|jpeg|pdf)$/).nullable().optional();

export async function createTicketAction(input: { subject: string; category: string; body: string; attachment?: string | null }): Promise<ActionResult<{ id: string }>> {
  const ctx = await getOrgContext();
  const s = z.object({ subject: z.string().trim().min(3).max(150), category: z.enum(["technical", "billing", "menu", "orders", "account", "other"]), body: z.string().trim().min(1).max(5000), attachment }).safeParse(input);
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_support_ticket", { p_org: ctx.orgId, p_subject: s.data.subject, p_category: s.data.category, p_body: s.data.body, p_attachment: (s.data.attachment ?? null) as string });
  if (error) return fail(error.message);
  revalidatePath("/dashboard/support");
  return ok({ id: data as string });
}

export async function replyTicketAction(ticketId: string, body: string, attachmentPath?: string | null): Promise<ActionResult> {
  const staff = await getPlatformRole();
  if (!staff) await getOrgContext();
  const s = z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(5000), attachment }).safeParse({ id: ticketId, body, attachment: attachmentPath });
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_support_message", { p_ticket: s.data.id, p_body: s.data.body, p_attachment: (s.data.attachment ?? null) as string });
  if (error) return fail(error.message);
  revalidatePath(`/dashboard/support/${ticketId}`);
  revalidatePath(`/admin/support/${ticketId}`);
  return ok(undefined);
}

export async function closeTicketAction(ticketId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(ticketId).success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_support_ticket", { p_ticket: ticketId });
  if (error) return fail(error.message);
  revalidatePath(`/dashboard/support/${ticketId}`);
  revalidatePath(`/admin/support/${ticketId}`);
  return ok(undefined);
}
