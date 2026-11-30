"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { getOrgContext } from "@/server/org-context";
import { ACTIVE_ORG_COOKIE, requireUser } from "@/server/auth";
import { fail, ok, type ActionResult } from "@/server/action";

const roles = z.enum(["restaurant_manager", "branch_manager", "cashier", "kitchen_staff", "menu_editor", "reports_viewer"]);

export async function inviteMemberAction(input: { email: string; role: string; all_branches: boolean; branch_ids: string[] }): Promise<ActionResult<{ link: string }>> {
  const ctx = await getOrgContext();
  const s = z.object({ email: z.string().trim().toLowerCase().email(), role: roles, all_branches: z.boolean(), branch_ids: z.array(z.string().uuid()).max(100) }).safeParse(input);
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  // Escalation, plan limits and feature checks run inside invite_member().
  const { data, error } = await supabase.rpc("invite_member", { p_org: ctx.orgId, p_email: s.data.email, p_role: s.data.role, p_all_branches: s.data.all_branches, p_branch_ids: s.data.branch_ids });
  if (error) return fail(error.message);
  revalidatePath("/dashboard/staff");
  return ok({ link: `${siteUrl()}/invite/${(data as { token: string }).token}` });
}

export async function updateMemberAction(memberId: string, input: { role: string; status: "active" | "disabled"; all_branches: boolean; branch_ids: string[] }): Promise<ActionResult> {
  await getOrgContext();
  const s = z.object({ id: z.string().uuid(), role: roles, status: z.enum(["active", "disabled"]), all_branches: z.boolean(), branch_ids: z.array(z.string().uuid()).max(100) }).safeParse({ id: memberId, ...input });
  if (!s.success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_member", { p_member: s.data.id, p_role: s.data.role, p_status: s.data.status, p_all_branches: s.data.all_branches, p_branch_ids: s.data.branch_ids });
  if (error) return fail(error.message);
  revalidatePath("/dashboard/staff");
  return ok(undefined);
}

export async function removeMemberAction(memberId: string): Promise<ActionResult> {
  await getOrgContext();
  if (!z.string().uuid().safeParse(memberId).success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_member: memberId });
  if (error) return fail(error.message);
  revalidatePath("/dashboard/staff");
  return ok(undefined);
}

export async function revokeInvitationAction(id: string): Promise<ActionResult> {
  await getOrgContext();
  if (!z.string().uuid().safeParse(id).success) return fail("validation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { p_invitation: id });
  if (error) return fail(error.message);
  revalidatePath("/dashboard/staff");
  return ok(undefined);
}

export async function acceptInvitationAction(token: string): Promise<ActionResult> {
  await requireUser(`/invite/${token}`);
  if (!/^[0-9a-f]{48}$/.test(token)) return fail("invitation_invalid");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) return fail(error.message);
  (await cookies()).set(ACTIVE_ORG_COOKIE, data as string, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 31536000 });
  return ok(undefined);
}
