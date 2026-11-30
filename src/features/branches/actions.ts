"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { fail, ok, validationFail, type ActionResult } from "@/server/action";
import { branchSchema, type BranchInput } from "./schema";

async function branchCtx() {
  const ctx = await getOrgContext();
  if (!ctx.can("branches.manage")) return null;
  return { ctx, supabase: await createClient() };
}

export async function saveBranchAction(id: string | null, input: BranchInput): Promise<ActionResult<{ id: string }>> {
  const c = await branchCtx();
  if (!c) return fail("forbidden");
  const parsed = branchSchema.safeParse(input);
  if (!parsed.success) return validationFail(parsed.error);
  const row = { ...parsed.data, image_path: parsed.data.image_path?.startsWith(`${c.ctx.orgId}/`) ? parsed.data.image_path : null };
  if (id) {
    const { error } = await c.supabase.from("branches").update(row).eq("id", id).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else {
    const { data, error } = await c.supabase.from("branches").insert({ ...row, org_id: c.ctx.orgId }).select("id").single();
    if (error) return fail(error.message);
    id = data.id;
  }
  revalidatePath("/dashboard/branches");
  revalidatePath(`/m/${c.ctx.org.slug}`);
  return ok({ id: id! });
}

export async function setAcceptingOrdersAction(id: string, value: boolean): Promise<ActionResult> {
  const ctx = await getOrgContext();
  // Branch managers (tables.manage) can pause their own branch too.
  if (!ctx.can("branches.manage") && !ctx.can("orders.manage")) return fail("forbidden");
  const supabase = await createClient();
  const { data, error } = await supabase.from("branches").update({ accepting_orders: value }).eq("id", id).eq("org_id", ctx.orgId).select("id");
  if (error) return fail(error.message);
  if (!data?.length) return fail("forbidden");
  revalidatePath("/dashboard/branches");
  revalidatePath(`/m/${ctx.org.slug}`);
  return ok(undefined);
}

export async function deleteBranchAction(id: string): Promise<ActionResult> {
  const c = await branchCtx();
  if (!c) return fail("forbidden");
  const { count } = await c.supabase.from("branches").select("id", { count: "exact", head: true }).eq("org_id", c.ctx.orgId).is("deleted_at", null);
  if ((count ?? 0) <= 1) return fail("forbidden");
  const { error } = await c.supabase.from("branches").update({ deleted_at: new Date().toISOString(), status: "inactive", accepting_orders: false }).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  await c.supabase.from("qr_codes").update({ is_active: false }).eq("branch_id", id).eq("org_id", c.ctx.orgId);
  revalidatePath("/dashboard/branches");
  return ok(undefined);
}

/** Per-branch product availability. Converts "all branches" products to an explicit list when needed. */
export async function setProductBranchAvailabilityAction(productId: string, branchId: string, available: boolean): Promise<ActionResult> {
  const ctx = await getOrgContext();
  if (!ctx.can("menu.manage") && !ctx.can("branches.manage")) return fail("forbidden");
  const supabase = await createClient();
  const { data: p } = await supabase.from("products").select("id, all_branches, product_branches(branch_id, is_available)").eq("id", productId).eq("org_id", ctx.orgId).single();
  if (!p) return fail("forbidden");
  if (p.all_branches) {
    if (available) return ok(undefined);
    const { data: branches } = await supabase.from("branches").select("id").eq("org_id", ctx.orgId).is("deleted_at", null);
    const { error } = await supabase.from("product_branches").upsert(
      (branches ?? []).map((b) => ({ org_id: ctx.orgId, product_id: productId, branch_id: b.id, is_available: b.id !== branchId })));
    if (error) return fail(error.message);
    const { error: e2 } = await supabase.from("products").update({ all_branches: false }).eq("id", productId);
    if (e2) return fail(e2.message);
  } else {
    const { error } = await supabase.from("product_branches").upsert({ org_id: ctx.orgId, product_id: productId, branch_id: branchId, is_available: available });
    if (error) return fail(error.message);
  }
  revalidatePath(`/dashboard/branches/${branchId}`);
  revalidatePath(`/m/${ctx.org.slug}`);
  return ok(undefined);
}
