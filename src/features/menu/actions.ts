"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { fail, ok, validationFail, type ActionResult } from "@/server/action";
import { categorySchema, modifierGroupSchema, productSchema, type CategoryInput, type ModifierGroupInput, type ProductInput } from "./schemas";

const uuid = z.string().uuid();

/** Every action resolves the org from the session, never from client input. */
async function menuCtx() {
  const ctx = await getOrgContext();
  if (!ctx.can("menu.manage")) return null;
  return { ctx, supabase: await createClient() };
}

function ownPath(orgId: string, p: string | null | undefined) {
  return p && p.startsWith(`${orgId}/`) ? p : null;
}

function revalidateMenu(slug: string) {
  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard/products");
  revalidatePath("/dashboard/menu");
  revalidatePath(`/m/${slug}`);
}

// ---------------------------------------------------------------- categories
export async function saveCategoryAction(id: string | null, input: CategoryInput): Promise<ActionResult<{ id: string }>> {
  const c = await menuCtx();
  if (!c) return fail("forbidden");
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return validationFail(parsed.error);
  const { branch_ids, ...v } = parsed.data;
  const row = { ...v, image_path: ownPath(c.ctx.orgId, v.image_path) };
  let categoryId = id;
  if (id) {
    if (!uuid.safeParse(id).success) return fail("forbidden");
    const { error } = await c.supabase.from("categories").update(row).eq("id", id).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else {
    const { data: menu } = await c.supabase.from("menus").select("id").eq("org_id", c.ctx.orgId).eq("is_default", true).single();
    const { data: last } = await c.supabase.from("categories").select("sort_order").eq("org_id", c.ctx.orgId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await c.supabase.from("categories")
      .insert({ ...row, org_id: c.ctx.orgId, menu_id: menu!.id, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single();
    if (error) return fail(error.message);
    categoryId = data.id;
  }
  await c.supabase.from("category_branches").delete().eq("category_id", categoryId!);
  if (!row.all_branches && branch_ids.length) {
    const { error } = await c.supabase.from("category_branches").insert(branch_ids.map((b) => ({ org_id: c.ctx.orgId, category_id: categoryId!, branch_id: b })));
    if (error) return fail(error.message);
  }
  revalidateMenu(c.ctx.org.slug);
  return ok({ id: categoryId! });
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const c = await menuCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const { count } = await c.supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id).is("deleted_at", null);
  if ((count ?? 0) > 0) return { ok: false, error: "has_products" };
  const { error } = await c.supabase.from("categories").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  revalidateMenu(c.ctx.org.slug);
  return ok(undefined);
}

export async function toggleCategoryVisibilityAction(id: string, visible: boolean): Promise<ActionResult> {
  const c = await menuCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const { error } = await c.supabase.from("categories").update({ is_visible: visible }).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  revalidateMenu(c.ctx.org.slug);
  return ok(undefined);
}

export async function reorderAction(table: "categories" | "products", ids: string[]): Promise<ActionResult> {
  const c = await menuCtx();
  if (!c || !z.array(uuid).max(1000).safeParse(ids).success) return fail("forbidden");
  const { error } = await c.supabase.rpc("reorder_items", { p_org: c.ctx.orgId, p_table: table, p_ids: ids });
  if (error) return fail(error.message);
  revalidateMenu(c.ctx.org.slug);
  return ok(undefined);
}

// ---------------------------------------------------------------- products
export async function saveProductAction(id: string | null, input: ProductInput): Promise<ActionResult<{ id: string }>> {
  const c = await menuCtx();
  if (!c) return fail("forbidden");
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return validationFail(parsed.error);
  const { branch_ids, modifier_group_ids, price, sale_price, ...v } = parsed.data;
  const row = { ...v, price_minor: price, sale_price_minor: sale_price, image_path: ownPath(c.ctx.orgId, v.image_path) };
  let productId = id;
  if (id) {
    if (!uuid.safeParse(id).success) return fail("forbidden");
    const { error } = await c.supabase.from("products").update(row).eq("id", id).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else {
    const { data: last } = await c.supabase.from("products").select("sort_order").eq("category_id", v.category_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await c.supabase.from("products").insert({ ...row, org_id: c.ctx.orgId, sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single();
    if (error) return fail(error.message);
    productId = data.id;
  }
  const pid = productId!;
  await c.supabase.from("product_branches").delete().eq("product_id", pid);
  if (!row.all_branches && branch_ids.length) {
    const { error } = await c.supabase.from("product_branches").insert(branch_ids.map((b) => ({ org_id: c.ctx.orgId, product_id: pid, branch_id: b })));
    if (error) return fail(error.message);
  }
  await c.supabase.from("product_modifier_groups").delete().eq("product_id", pid);
  if (modifier_group_ids.length) {
    const { error } = await c.supabase.from("product_modifier_groups")
      .insert(modifier_group_ids.map((g, i) => ({ org_id: c.ctx.orgId, product_id: pid, group_id: g, sort_order: i })));
    if (error) return fail(error.message);
  }
  revalidateMenu(c.ctx.org.slug);
  return ok({ id: pid });
}

export async function duplicateProductAction(id: string): Promise<ActionResult<{ id: string }>> {
  const c = await menuCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const { data: p } = await c.supabase.from("products").select("*, product_branches(branch_id, is_available), product_modifier_groups(group_id, sort_order)").eq("id", id).eq("org_id", c.ctx.orgId).single();
  if (!p) return fail("forbidden");
  const { id: _id, created_at: _c, updated_at: _u, deleted_at: _d, product_branches, product_modifier_groups, ...rest } = p;
  const { data, error } = await c.supabase.from("products")
    .insert({ ...rest, name_ar: `${rest.name_ar} (2)`, name_en: rest.name_en ? `${rest.name_en} (2)` : null, is_visible: false, sort_order: rest.sort_order + 1 })
    .select("id").single();
  if (error) return fail(error.message);
  if (product_branches.length) await c.supabase.from("product_branches").insert(product_branches.map((b) => ({ ...b, org_id: c.ctx.orgId, product_id: data.id })));
  if (product_modifier_groups.length) await c.supabase.from("product_modifier_groups").insert(product_modifier_groups.map((g) => ({ ...g, org_id: c.ctx.orgId, product_id: data.id })));
  revalidateMenu(c.ctx.org.slug);
  return ok({ id: data.id });
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  const c = await menuCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const { error } = await c.supabase.from("products").update({ deleted_at: new Date().toISOString(), is_featured: false }).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  revalidateMenu(c.ctx.org.slug);
  return ok(undefined);
}

const bulkSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("available"), value: z.boolean() }),
  z.object({ op: z.literal("visible"), value: z.boolean() }),
  z.object({ op: z.literal("move"), category_id: z.string().uuid() }),
  z.object({ op: z.literal("price"), percent: z.number().min(-90).max(500) }),
]);

export async function bulkProductsAction(ids: string[], op: z.input<typeof bulkSchema>): Promise<ActionResult<{ count: number }>> {
  const c = await menuCtx();
  if (!c) return fail("forbidden");
  const idsOk = z.array(uuid).min(1).max(500).safeParse(ids);
  const opOk = bulkSchema.safeParse(op);
  if (!idsOk.success || !opOk.success) return fail("validation");
  const o = opOk.data;
  const base = () => c.supabase.from("products");
  if (o.op === "available") {
    const { error } = await base().update({ is_available: o.value }).in("id", ids).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else if (o.op === "visible") {
    const { error } = await base().update({ is_visible: o.value }).in("id", ids).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else if (o.op === "move") {
    const { error } = await base().update({ category_id: o.category_id }).in("id", ids).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else {
    // Integer arithmetic on minor units, rounded to whole halalas.
    const { data: rows } = await base().select("id, price_minor, sale_price_minor").in("id", ids).eq("org_id", c.ctx.orgId);
    for (const r of rows ?? []) {
      const price = Math.max(0, Math.round((r.price_minor * (100 + o.percent)) / 100));
      const sale = r.sale_price_minor === null ? null : Math.max(0, Math.round((r.sale_price_minor * (100 + o.percent)) / 100));
      const { error } = await base().update({ price_minor: price, sale_price_minor: sale !== null && sale < price ? sale : null }).eq("id", r.id);
      if (error) return fail(error.message);
    }
  }
  revalidateMenu(c.ctx.org.slug);
  return ok({ count: ids.length });
}

export async function setProductFlagAction(id: string, field: "is_available" | "is_visible" | "is_featured", value: boolean): Promise<ActionResult> {
  const c = await menuCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const patch = field === "is_available" ? { is_available: value } : field === "is_visible" ? { is_visible: value } : { is_featured: value };
  const { error } = await c.supabase.from("products").update(patch).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  revalidateMenu(c.ctx.org.slug);
  return ok(undefined);
}

// ---------------------------------------------------------------- modifiers
export async function saveModifierGroupAction(id: string | null, input: ModifierGroupInput): Promise<ActionResult<{ id: string }>> {
  const c = await menuCtx();
  if (!c) return fail("forbidden");
  const parsed = modifierGroupSchema.safeParse(input);
  if (!parsed.success) return validationFail(parsed.error);
  const { options, ...g } = parsed.data;
  let groupId = id;
  if (id) {
    if (!uuid.safeParse(id).success) return fail("forbidden");
    const { error } = await c.supabase.from("modifier_groups").update(g).eq("id", id).eq("org_id", c.ctx.orgId);
    if (error) return fail(error.message);
  } else {
    const { data, error } = await c.supabase.from("modifier_groups").insert({ ...g, org_id: c.ctx.orgId }).select("id").single();
    if (error) return fail(error.message);
    groupId = data.id;
  }
  const gid = groupId!;
  const { data: existing } = await c.supabase.from("modifier_options").select("id").eq("group_id", gid).is("deleted_at", null);
  const keep = new Set(options.filter((o) => o.id).map((o) => o.id!));
  const removed = (existing ?? []).filter((e) => !keep.has(e.id)).map((e) => e.id);
  if (removed.length) {
    // soft delete keeps historical order references valid
    await c.supabase.from("modifier_options").update({ deleted_at: new Date().toISOString() }).in("id", removed).eq("org_id", c.ctx.orgId);
  }
  for (const [i, o] of options.entries()) {
    const row = { name_ar: o.name_ar, name_en: o.name_en, price_minor: o.price, is_default: o.is_default, is_available: o.is_available, sort_order: i };
    const { error } = o.id && (existing ?? []).some((e) => e.id === o.id)
      ? await c.supabase.from("modifier_options").update(row).eq("id", o.id).eq("org_id", c.ctx.orgId)
      : await c.supabase.from("modifier_options").insert({ ...row, org_id: c.ctx.orgId, group_id: gid });
    if (error) return fail(error.message);
  }
  revalidatePath("/dashboard/modifiers");
  revalidatePath(`/m/${c.ctx.org.slug}`);
  return ok({ id: gid });
}

export async function deleteModifierGroupAction(id: string): Promise<ActionResult> {
  const c = await menuCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  await c.supabase.from("product_modifier_groups").delete().eq("group_id", id).eq("org_id", c.ctx.orgId);
  const { error } = await c.supabase.from("modifier_groups").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  revalidatePath("/dashboard/modifiers");
  revalidatePath(`/m/${c.ctx.org.slug}`);
  return ok(undefined);
}
