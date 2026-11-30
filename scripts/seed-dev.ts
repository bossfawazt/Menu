/**
 * LOCAL DEVELOPMENT SEED — refuses to run against a non-local Supabase URL.
 * Creates: platform owner, a demo café ("demo-cafe") on the Pro plan with a full menu,
 * tables + QR codes, a cashier and a kitchen user, and a few orders.
 *
 *   pnpm db:seed:dev
 */
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

config({ path: ".env.local", quiet: true });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("seed-dev only runs against a local Supabase stack");

const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
const PASSWORD = "Demo-Pass-2026";

async function user(email: string, fullName: string) {
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let u = list.users.find((x) => x.email === email);
  if (!u) {
    const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: fullName } });
    if (error) throw error;
    u = data.user;
  }
  const client = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return { id: u.id, client };
}

async function upload(c: ReturnType<typeof createClient<Database>>, orgId: string, file: string, folder: string) {
  const body = readFileSync(path.join(import.meta.dirname, "dev/assets", `${file}.jpg`));
  const p = `${orgId}/${folder}/${file}-${randomUUID().slice(0, 6)}.jpg`;
  const { error } = await c.storage.from("menu-media").upload(p, body, { contentType: "image/jpeg" });
  if (error) throw error;
  return p;
}

async function main() {
  const platform = await user("owner@menusaas.local", "Platform Owner");
  await admin.from("platform_staff").upsert({ user_id: platform.id, role: "platform_owner" });

  const { data: existing } = await admin.from("organizations").select("id").eq("slug", "demo-cafe").maybeSingle();
  if (existing) { console.log("demo-cafe already exists — skipping"); return; }

  const owner = await user("demo@menusaas.local", "صاحب المقهى");
  const c = owner.client;
  const { data: created, error } = await c.rpc("create_organization", { p: {
    name: "مقهى الواحة", slug: "demo-cafe", business_type: "cafe", country_code: "SA", city: "الرياض",
    phone: "+966500000000", branch_name: "فرع العليا", branch_address: "طريق العليا، الرياض", plan_code: "free", start_trial: false } });
  if (error) throw error;
  const { org_id: orgId, branch_id: branchId } = created as { org_id: string; branch_id: string };
  const { data: pro } = await admin.from("plans").select("id").eq("code", "pro").single();
  await admin.from("subscriptions").update({ plan_id: pro!.id, status: "active", current_period_end: new Date(Date.now() + 30 * 864e5).toISOString() }).eq("org_id", orgId);

  await c.from("organizations").update({ logo_path: await upload(c, orgId, "logo", "branding"), cover_path: await upload(c, orgId, "cover", "branding") }).eq("id", orgId);
  await c.from("branches").update({ name_en: "Olaya", working_hours: {} }).eq("id", branchId);
  const { data: b2 } = await c.from("branches").insert({ org_id: orgId, name_ar: "فرع الملقا", name_en: "Malqa", address: "حي الملقا، الرياض", city: "الرياض" }).select().single();
  await c.from("restaurant_settings").update({ welcome_message_ar: "أهلاً بك! اطلب من طاولتك ونجهزه لك فوراً.", welcome_message_en: "Welcome! Order from your table and we'll prepare it right away." }).eq("org_id", orgId);

  const { data: menu } = await c.from("menus").select("id").eq("org_id", orgId).single();
  const cats = [
    { ar: "المشروبات الساخنة", en: "Hot drinks", items: [["لاتيه", "Latte", 1500, "latte", true], ["إسبريسو", "Espresso", 1000, "espresso", false], ["موكا", "Mocha", 1700, "mocha", false]] },
    { ar: "المشروبات الباردة", en: "Cold drinks", items: [["آيس لاتيه", "Iced latte", 1200, "latte", true], ["ماتشا باردة", "Iced matcha", 1800, "matcha", false], ["عصير برتقال", "Orange juice", 1400, "orange", false], ["سموذي التوت", "Berry smoothie", 1900, "berry", false]] },
    { ar: "الحلويات", en: "Desserts", items: [["كرواسون", "Croissant", 900, "croissant", false], ["كيك الفراولة", "Strawberry cake", 2200, "cake", true], ["كوكيز", "Cookie", 800, "cookie", false]] },
    { ar: "الوجبات", en: "Meals", items: [["برجر دجاج", "Chicken burger", 3200, "burger", false], ["سلطة سيزر", "Caesar salad", 2600, "salad", false], ["ساندويتش حلومي", "Halloumi sandwich", 2400, "sandwich", false]] },
  ] as const;

  const { data: size } = await c.from("modifier_groups").insert({ org_id: orgId, name_ar: "الحجم", name_en: "Size", selection_type: "single", min_select: 1, max_select: 1 }).select().single();
  await c.from("modifier_options").insert([
    { org_id: orgId, group_id: size!.id, name_ar: "صغير", name_en: "Small", price_minor: 0, is_default: true, sort_order: 1 },
    { org_id: orgId, group_id: size!.id, name_ar: "وسط", name_en: "Medium", price_minor: 300, is_default: false, sort_order: 2 },
    { org_id: orgId, group_id: size!.id, name_ar: "كبير", name_en: "Large", price_minor: 600, is_default: false, sort_order: 3 },
  ]);
  const { data: milk } = await c.from("modifier_groups").insert({ org_id: orgId, name_ar: "نوع الحليب", name_en: "Milk", selection_type: "single", min_select: 0, max_select: 1 }).select().single();
  await c.from("modifier_options").insert([
    { org_id: orgId, group_id: milk!.id, name_ar: "عادي", name_en: "Regular", price_minor: 0, sort_order: 1 },
    { org_id: orgId, group_id: milk!.id, name_ar: "خالي الدسم", name_en: "Skimmed", price_minor: 0, sort_order: 2 },
    { org_id: orgId, group_id: milk!.id, name_ar: "شوفان", name_en: "Oat", price_minor: 300, sort_order: 3 },
  ]);
  const { data: extras } = await c.from("modifier_groups").insert({ org_id: orgId, name_ar: "الإضافات", name_en: "Extras", selection_type: "multiple", min_select: 0, max_select: 3 }).select().single();
  await c.from("modifier_options").insert([
    { org_id: orgId, group_id: extras!.id, name_ar: "فانيلا", name_en: "Vanilla", price_minor: 200, sort_order: 1 },
    { org_id: orgId, group_id: extras!.id, name_ar: "كراميل", name_en: "Caramel", price_minor: 200, sort_order: 2 },
    { org_id: orgId, group_id: extras!.id, name_ar: "شوت إسبريسو", name_en: "Espresso shot", price_minor: 400, sort_order: 3 },
  ]);

  const productIds: string[] = [];
  for (const [ci, cat] of cats.entries()) {
    const { data: catRow } = await c.from("categories").insert({ org_id: orgId, menu_id: menu!.id, name_ar: cat.ar, name_en: cat.en, sort_order: ci }).select().single();
    for (const [pi, [ar, en, price, img, featured]] of cat.items.entries()) {
      const { data: p, error: pe } = await c.from("products").insert({
        org_id: orgId, category_id: catRow!.id, name_ar: ar, name_en: en, price_minor: price, is_featured: featured, sort_order: pi,
        description_ar: `${ar} محضّر يومياً من أجود المكونات.`, description_en: `${en} freshly prepared every day.`,
        calories: 120 + pi * 80, prep_minutes: 5 + pi * 2, image_path: await upload(c, orgId, img, "products"),
        sale_price_minor: ar === "كوكيز" ? 600 : null,
      }).select().single();
      if (pe) throw pe;
      productIds.push(p.id);
      if (ci < 2) {
        await c.from("product_modifier_groups").insert([
          { org_id: orgId, product_id: p.id, group_id: size!.id, sort_order: 1 },
          { org_id: orgId, product_id: p.id, group_id: milk!.id, sort_order: 2 },
          { org_id: orgId, product_id: p.id, group_id: extras!.id, sort_order: 3 },
        ]);
      }
    }
  }

  const { data: tables } = await c.from("restaurant_tables").insert(Array.from({ length: 8 }, (_, i) => ({ org_id: orgId, branch_id: branchId, label: String(i + 1), number: i + 1, seats: 4 }))).select();
  await c.from("qr_codes").insert(tables!.map((t) => ({ org_id: orgId, kind: "table" as const, branch_id: branchId, table_id: t.id })));
  await c.from("qr_codes").insert([{ org_id: orgId, kind: "branch", branch_id: branchId }, { org_id: orgId, kind: "branch", branch_id: b2!.id }]);

  for (const [email, role, name] of [["cashier@menusaas.local", "cashier", "الكاشير"], ["kitchen@menusaas.local", "kitchen_staff", "المطبخ"]] as const) {
    const u = await user(email, name);
    const { data: inv, error: ie } = await c.rpc("invite_member", { p_org: orgId, p_email: email, p_role: role, p_all_branches: false, p_branch_ids: [branchId] });
    if (ie) throw ie;
    await u.client.rpc("accept_invitation", { p_token: (inv as { token: string }).token });
  }

  const anon = createClient<Database>(url, anonKey, { auth: { persistSession: false } });
  const { data: qr } = await c.from("qr_codes").select("token").eq("table_id", tables![2]!.id).single();
  for (let i = 0; i < 6; i++) {
    const pid = productIds[(i * 5) % productIds.length]!;
    await anon.rpc("place_order", { p_slug: "demo-cafe", p: {
      idempotency_key: randomUUID(), device_id: randomUUID(), order_type: i % 2 ? "pickup" : "dine_in", branch_id: branchId,
      table_token: i % 2 ? undefined : qr!.token, customer_name: ["سارة", "محمد", "نورة", "خالد", "ريم", "فهد"][i],
      items: [{ product_id: productIds[7 + (i % 3)]!, quantity: 1 + (i % 2) }, ...(pid === productIds[7 + (i % 3)] ? [] : [])],
    } });
  }
  console.log("Seeded demo-cafe. Logins (password %s): demo@ / cashier@ / kitchen@ / owner@menusaas.local", PASSWORD);
}

main().catch((e) => { console.error(e); process.exit(1); });
