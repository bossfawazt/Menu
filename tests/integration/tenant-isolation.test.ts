import { beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createOrg, createUser, orderPayload, seedMenu, setPlan, type TestOrg } from "./helpers";

/**
 * Two independent restaurants (A and B). Every test attempts DIRECT access to B's data
 * from A's authenticated session through the API (PostgREST/RPC/Storage) — not the UI.
 */
let A: TestOrg;
let B: TestOrg;
let menuA: Awaited<ReturnType<typeof seedMenu>>;
let menuB: Awaited<ReturnType<typeof seedMenu>>;
let orderBId: string;

beforeAll(async () => {
  A = await createOrg("iso-a");
  B = await createOrg("iso-b");
  await setPlan(A.orgId, "pro");
  await setPlan(B.orgId, "pro");
  menuA = await seedMenu(A);
  menuB = await seedMenu(B);
  const { data, error } = await anon().rpc("place_order", {
    p_slug: B.slug,
    p: orderPayload(B, [{ product_id: menuB.cookieId, quantity: 1 }]),
  });
  if (error) throw error;
  const { data: o } = await B.owner.client.from("orders").select("id").eq("order_number", (data as { order_number: number }).order_number).eq("org_id", B.orgId).single();
  orderBId = o!.id;
});

describe("tenant isolation (RLS)", () => {
  it("A cannot read B's rows by id or by org filter", async () => {
    const c = A.owner.client;
    for (const [table, id] of [
      ["products", menuB.latteId], ["categories", menuB.categoryId], ["branches", B.branchId],
      ["restaurant_tables", menuB.tableId], ["orders", orderBId],
    ] as const) {
      const { data, error } = await c.from(table).select("id").eq("id", id);
      expect(error).toBeNull();
      expect(data, `${table} leaked`).toEqual([]);
    }
    const { data: orgs } = await c.from("organizations").select("id").eq("id", B.orgId);
    expect(orgs).toEqual([]);
    const { data: subs } = await c.from("subscriptions").select("id").eq("org_id", B.orgId);
    expect(subs).toEqual([]);
    const { data: items } = await c.from("order_items").select("id").eq("org_id", B.orgId);
    expect(items).toEqual([]);
    const { data: qr } = await c.from("qr_codes").select("token").eq("org_id", B.orgId);
    expect(qr).toEqual([]);
  });

  it("A sees only its own rows when listing without filters", async () => {
    const { data } = await A.owner.client.from("products").select("org_id");
    expect(data!.length).toBeGreaterThan(0);
    expect(new Set(data!.map((r) => r.org_id))).toEqual(new Set([A.orgId]));
  });

  it("A cannot insert rows into B's tenant", async () => {
    const { data: menuBRow } = await admin.from("menus").select("id").eq("org_id", B.orgId).single();
    const { error } = await A.owner.client.from("categories").insert({ org_id: B.orgId, menu_id: menuBRow!.id, name_ar: "x" });
    expect(error).not.toBeNull();
    const { error: e2 } = await A.owner.client.from("products").insert({ org_id: B.orgId, category_id: menuB.categoryId, name_ar: "x", price_minor: 1 });
    expect(e2).not.toBeNull();
  });

  it("A cannot link its product to B's category (composite FK) or attach B's modifier group", async () => {
    const { error } = await A.owner.client.from("products").insert({ org_id: A.orgId, category_id: menuB.categoryId, name_ar: "x", price_minor: 1 });
    expect(error).not.toBeNull();
    const { data: groupB } = await admin.from("modifier_groups").select("id").eq("org_id", B.orgId).limit(1).single();
    const { error: e2 } = await A.owner.client.from("product_modifier_groups").insert({ org_id: A.orgId, product_id: menuA.latteId, group_id: groupB!.id });
    expect(e2).not.toBeNull();
  });

  it("A cannot update or soft-delete B's rows (0 rows affected)", async () => {
    const { data } = await A.owner.client.from("products").update({ price_minor: 1 }).eq("id", menuB.latteId).select();
    expect(data).toEqual([]);
    const { data: d2 } = await A.owner.client.from("organizations").update({ name: "hacked" }).eq("id", B.orgId).select();
    expect(d2).toEqual([]);
    const { data: still } = await admin.from("products").select("price_minor").eq("id", menuB.latteId).single();
    expect(still!.price_minor).toBe(1200);
  });

  it("A cannot change B's order status or payment via RPC", async () => {
    const { error } = await A.owner.client.rpc("update_order_status", { p_order: orderBId, p_status: "accepted" });
    expect(error?.message).toBe("forbidden");
    const { error: e2 } = await A.owner.client.rpc("update_order_payment", { p_order: orderBId, p_status: "paid", p_method: "cash" });
    expect(e2?.message).toBe("forbidden");
  });

  it("A cannot read B's reports or entitlements", async () => {
    const from = new Date(Date.now() - 86400_000).toISOString();
    const to = new Date(Date.now() + 86400_000).toISOString();
    const { error } = await A.owner.client.rpc("org_dashboard", { p_org: B.orgId, p_branch: null as unknown as string, p_from: from, p_to: to });
    expect(error?.message).toBe("forbidden");
    const { error: e2 } = await A.owner.client.rpc("get_org_entitlements", { p_org: B.orgId });
    expect(e2?.message).toBe("forbidden");
  });

  it("A cannot invite staff into B or open tickets for B", async () => {
    const { error } = await A.owner.client.rpc("invite_member", { p_org: B.orgId, p_email: "x@y.zz", p_role: "cashier", p_all_branches: true, p_branch_ids: [] });
    expect(error?.message).toBe("forbidden");
    const { error: e2 } = await A.owner.client.rpc("create_support_ticket", { p_org: B.orgId, p_subject: "hello", p_category: "other", p_body: "x" });
    expect(e2?.message).toBe("forbidden");
  });

  it("A cannot reorder B's products through the reorder RPC", async () => {
    const { error } = await A.owner.client.rpc("reorder_items", { p_org: B.orgId, p_table: "products", p_ids: [menuB.latteId] });
    expect(error?.message).toBe("forbidden");
  });

  it("a user with no membership sees nothing", async () => {
    const stranger = await createUser("stranger");
    for (const t of ["organizations", "products", "orders", "branches", "subscriptions", "invoices", "audit_logs"] as const) {
      const { data } = await stranger.client.from(t).select("*").limit(5);
      expect(data, t).toEqual([]);
    }
  });

  it("anonymous key has no direct table access at all", async () => {
    const a = anon();
    for (const t of ["organizations", "products", "orders", "categories", "plans", "profiles"] as const) {
      const { data, error } = await a.from(t).select("*").limit(1);
      expect(error !== null || (data ?? []).length === 0, t).toBe(true);
    }
  });

  it("anonymous order tracking only works with the exact secret token", async () => {
    const a = anon();
    const { data } = await a.rpc("get_order_tracking", { p_token: "0".repeat(48) });
    expect(data).toBeNull();
    const { data: d2 } = await a.rpc("get_order_tracking", { p_token: "' or 1=1 --" });
    expect(d2).toBeNull();
  });
});

describe("storage isolation", () => {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

  it("A can upload into its own folder but not into B's", async () => {
    const own = await A.owner.client.storage.from("menu-media").upload(`${A.orgId}/test-${Date.now()}.png`, png, { contentType: "image/png" });
    expect(own.error).toBeNull();
    const other = await A.owner.client.storage.from("menu-media").upload(`${B.orgId}/evil-${Date.now()}.png`, png, { contentType: "image/png" });
    expect(other.error).not.toBeNull();
    const noFolder = await A.owner.client.storage.from("menu-media").upload(`evil-${Date.now()}.png`, png, { contentType: "image/png" });
    expect(noFolder.error).not.toBeNull();
  });

  it("A cannot delete or list B's files", async () => {
    const path = `${B.orgId}/keep-${Date.now()}.png`;
    expect((await B.owner.client.storage.from("menu-media").upload(path, png, { contentType: "image/png" })).error).toBeNull();
    await A.owner.client.storage.from("menu-media").remove([path]);
    const { data: list } = await B.owner.client.storage.from("menu-media").list(B.orgId);
    expect(list!.some((f) => path.endsWith(f.name))).toBe(true);
    const { data: aList } = await A.owner.client.storage.from("menu-media").list(B.orgId);
    expect(aList ?? []).toEqual([]);
  });

  it("support attachments are private to the tenant", async () => {
    const path = `${B.orgId}/ticket-${Date.now()}.png`;
    expect((await B.owner.client.storage.from("support-files").upload(path, png, { contentType: "image/png" })).error).toBeNull();
    const { error } = await A.owner.client.storage.from("support-files").download(path);
    expect(error).not.toBeNull();
    const { error: e2 } = await anon().storage.from("support-files").download(path);
    expect(e2).not.toBeNull();
    const { error: e3 } = await B.owner.client.storage.from("support-files").download(path);
    expect(e3).toBeNull();
  });

  it("rejects non-image uploads to the menu bucket", async () => {
    const { error } = await A.owner.client.storage.from("menu-media")
      .upload(`${A.orgId}/x-${Date.now()}.html`, new TextEncoder().encode("<script>alert(1)</script>"), { contentType: "text/html" });
    expect(error).not.toBeNull();
  });
});
