/**
 * Integration-test helpers. They talk to the LOCAL Supabase stack only (pnpm db:start).
 * The service-role client is used exclusively to provision test users (confirmed emails)
 * and to simulate time passing; every assertion runs through user or anon clients so RLS applies.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Database, Json } from "@/lib/supabase/database.types";

export type DB = SupabaseClient<Database>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!/127\.0\.0\.1|localhost/.test(url ?? "")) {
  throw new Error(`Refusing to run integration tests against non-local Supabase: ${url}`);
}

export const admin: DB = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
export const anon = (): DB => createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

export const uniq = () => randomUUID().slice(0, 8);

export async function createUser(prefix: string) {
  const email = `${prefix}-${uniq()}@test.menusaas.local`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: prefix } });
  if (error) throw error;
  const client = createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id: data.user.id, email, password, client };
}

export type TestOrg = Awaited<ReturnType<typeof createOrg>>;

export async function createOrg(prefix: string, planCode = "free", startTrial = false) {
  const owner = await createUser(`${prefix}-owner`);
  const slug = `${prefix}-${uniq()}`.toLowerCase();
  const { data, error } = await owner.client.rpc("create_organization", {
    p: { name: `${prefix} Restaurant`, slug, business_type: "restaurant", country_code: "SA", city: "Riyadh",
         phone: "+966500000000", branch_name: "Main", plan_code: planCode, start_trial: startTrial },
  });
  if (error) throw error;
  const r = data as { org_id: string; slug: string; branch_id: string };
  return { owner, orgId: r.org_id, slug: r.slug, branchId: r.branch_id };
}

/** Put an org on a paid plan directly (test shortcut; production goes through invoices/payments). */
export async function setPlan(orgId: string, code: string, days = 30) {
  const { data: plan } = await admin.from("plans").select("id").eq("code", code).single();
  const { error } = await admin.from("subscriptions").update({
    plan_id: plan!.id, status: "active", current_period_start: new Date().toISOString(),
    current_period_end: new Date(Date.now() + days * 86400_000).toISOString(), trial_ends_at: null,
  }).eq("org_id", orgId);
  if (error) throw error;
}

export async function seedMenu(org: TestOrg) {
  const c = org.owner.client;
  const { data: menu } = await c.from("menus").select("id").eq("org_id", org.orgId).single();
  const { data: cat, error: ce } = await c.from("categories")
    .insert({ org_id: org.orgId, menu_id: menu!.id, name_ar: "مشروبات باردة", name_en: "Cold drinks" })
    .select().single();
  if (ce) throw ce;
  const { data: latte, error: pe } = await c.from("products")
    .insert({ org_id: org.orgId, category_id: cat!.id, name_ar: "آيس لاتيه", name_en: "Iced latte", price_minor: 1200 })
    .select().single();
  if (pe) throw pe;
  const { data: cookie } = await c.from("products")
    .insert({ org_id: org.orgId, category_id: cat!.id, name_ar: "كوكيز", price_minor: 1000, sale_price_minor: 800 })
    .select().single();
  const { data: size } = await c.from("modifier_groups")
    .insert({ org_id: org.orgId, name_ar: "الحجم", selection_type: "single", min_select: 1, max_select: 1 }).select().single();
  const { data: sizes } = await c.from("modifier_options").insert([
    { org_id: org.orgId, group_id: size!.id, name_ar: "صغير", price_minor: 0, sort_order: 1 },
    { org_id: org.orgId, group_id: size!.id, name_ar: "وسط", price_minor: 300, sort_order: 2 },
    { org_id: org.orgId, group_id: size!.id, name_ar: "كبير", price_minor: 600, sort_order: 3 },
  ]).select();
  const { data: extras } = await c.from("modifier_groups")
    .insert({ org_id: org.orgId, name_ar: "الإضافات", selection_type: "multiple", min_select: 0, max_select: 3 }).select().single();
  const { data: extraOpts } = await c.from("modifier_options").insert([
    { org_id: org.orgId, group_id: extras!.id, name_ar: "فانيلا", price_minor: 200 },
    { org_id: org.orgId, group_id: extras!.id, name_ar: "شوت إسبريسو", price_minor: 400 },
  ]).select();
  await c.from("product_modifier_groups").insert([
    { org_id: org.orgId, product_id: latte!.id, group_id: size!.id, sort_order: 1 },
    { org_id: org.orgId, product_id: latte!.id, group_id: extras!.id, sort_order: 2 },
  ]);
  const { data: table } = await c.from("restaurant_tables")
    .insert({ org_id: org.orgId, branch_id: org.branchId, label: "T1", number: 1 }).select().single();
  const { data: qr } = await c.from("qr_codes")
    .insert({ org_id: org.orgId, kind: "table", branch_id: org.branchId, table_id: table!.id }).select().single();
  const byName = (rows: { id: string; name_ar: string }[] | null, n: string) => rows!.find((r) => r.name_ar === n)!.id;
  return {
    categoryId: cat!.id, latteId: latte!.id, cookieId: cookie!.id, tableId: table!.id, tableToken: qr!.token,
    small: byName(sizes, "صغير"), medium: byName(sizes, "وسط"), large: byName(sizes, "كبير"),
    vanilla: byName(extraOpts, "فانيلا"), shot: byName(extraOpts, "شوت إسبريسو"),
  };
}

export function orderPayload(org: TestOrg, items: Json[], extra: Record<string, Json> = {}): { [k: string]: Json; idempotency_key: string } {
  return {
    idempotency_key: randomUUID(), device_id: randomUUID(), order_type: "pickup", branch_id: org.branchId,
    customer_name: "Test Customer", items, ...extra,
  };
}

export async function addMember(org: TestOrg, role: string, opts: { allBranches?: boolean; branchIds?: string[] } = {}) {
  const user = await createUser(role);
  const { data, error } = await org.owner.client.rpc("invite_member", {
    p_org: org.orgId, p_email: user.email, p_role: role, p_all_branches: opts.allBranches ?? true,
    p_branch_ids: opts.branchIds ?? [],
  });
  if (error) throw error;
  const { error: e2 } = await user.client.rpc("accept_invitation", { p_token: (data as { token: string }).token });
  if (e2) throw e2;
  return user;
}
