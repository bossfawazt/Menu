import { beforeAll, describe, expect, it } from "vitest";
import { addMember, admin, anon, createOrg, createUser, orderPayload, seedMenu, setPlan, uniq, type TestOrg } from "./helpers";

type PlaceResult = { public_token: string };

describe("staff permissions (RBAC)", () => {
  let R: TestOrg;
  let m: Awaited<ReturnType<typeof seedMenu>>;
  let branch2: string;

  beforeAll(async () => {
    R = await createOrg("rbac");
    await setPlan(R.orgId, "pro");
    m = await seedMenu(R);
    const { data, error } = await R.owner.client.from("branches").insert({ org_id: R.orgId, name_ar: "فرع 2" }).select().single();
    if (error) throw error;
    branch2 = data.id;
  });

  it("cashier: can see/progress orders but cannot edit the menu or manage staff", async () => {
    const cashier = await addMember(R, "cashier", { allBranches: true });
    const { data } = await cashier.client.from("products").update({ price_minor: 1 }).eq("id", m.latteId).select();
    expect(data).toEqual([]);
    const { error } = await cashier.client.from("categories").insert({ org_id: R.orgId, menu_id: (await admin.from("menus").select("id").eq("org_id", R.orgId).single()).data!.id, name_ar: "x" });
    expect(error).not.toBeNull();
    const inv = await cashier.client.rpc("invite_member", { p_org: R.orgId, p_email: "a@b.cc", p_role: "kitchen_staff", p_all_branches: true, p_branch_ids: [] });
    expect(inv.error?.message).toBe("forbidden");
    const { data: subs } = await cashier.client.from("subscriptions").select("id");
    expect(subs).toEqual([]);
  });

  it("kitchen staff can move status forward but cannot cancel or take payments", async () => {
    const kitchen = await addMember(R, "kitchen_staff", { allBranches: true });
    const { data } = await anon().rpc("place_order", { p_slug: R.slug, p: orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]) });
    const { data: o } = await R.owner.client.from("orders").select("id").eq("public_token", (data as PlaceResult).public_token).single();
    expect((await kitchen.client.rpc("update_order_status", { p_order: o!.id, p_status: "preparing" })).error).toBeNull();
    expect((await kitchen.client.rpc("update_order_status", { p_order: o!.id, p_status: "cancelled" })).error?.message).toBe("forbidden");
    expect((await kitchen.client.rpc("update_order_payment", { p_order: o!.id, p_status: "paid", p_method: "cash" })).error?.message).toBe("forbidden");
  });

  it("branch-scoped staff only see orders of their branch", async () => {
    const cashier2 = await addMember(R, "cashier", { allBranches: false, branchIds: [branch2] });
    const { data } = await anon().rpc("place_order", { p_slug: R.slug, p: orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]) });
    const { data: o } = await R.owner.client.from("orders").select("id, branch_id").eq("public_token", (data as PlaceResult).public_token).single();
    expect(o!.branch_id).toBe(R.branchId);
    const { data: visible } = await cashier2.client.from("orders").select("id").eq("id", o!.id);
    expect(visible).toEqual([]);
    const { error } = await cashier2.client.rpc("update_order_status", { p_order: o!.id, p_status: "accepted" });
    expect(error?.message).toBe("forbidden");
  });

  it("branch-scoped roles require at least one branch", async () => {
    const u = await createUser("nob");
    const { error } = await R.owner.client.rpc("invite_member", { p_org: R.orgId, p_email: u.email, p_role: "cashier", p_all_branches: false, p_branch_ids: [] });
    expect(error?.message).toBe("branches_required");
  });

  it("prevents privilege escalation", async () => {
    const manager = await addMember(R, "restaurant_manager");
    // manager cannot create another manager or an owner
    const r1 = await manager.client.rpc("invite_member", { p_org: R.orgId, p_email: "m2@x.io", p_role: "restaurant_manager", p_all_branches: true, p_branch_ids: [] });
    expect(r1.error?.message).toBe("role_escalation");
    const r2 = await manager.client.rpc("invite_member", { p_org: R.orgId, p_email: "o2@x.io", p_role: "restaurant_owner", p_all_branches: true, p_branch_ids: [] });
    expect(r2.error?.message).toBe("cannot_assign_owner");
    // manager cannot modify own membership
    const { data: me } = await manager.client.from("organization_members").select("id").eq("user_id", manager.id).single();
    const r3 = await manager.client.rpc("update_member", { p_member: me!.id, p_role: "restaurant_manager", p_status: "active", p_all_branches: true, p_branch_ids: [] });
    expect(r3.error?.message).toBe("cannot_modify_self");
    // nobody can write organization_members directly
    const r4 = await manager.client.from("organization_members").update({ role_key: "restaurant_owner" }).eq("id", me!.id).select();
    expect(r4.error !== null || r4.data?.length === 0).toBe(true);
    const { data: still } = await admin.from("organization_members").select("role_key").eq("id", me!.id).single();
    expect(still!.role_key).toBe("restaurant_manager");
  });

  it("disabled members lose access immediately", async () => {
    const editor = await addMember(R, "menu_editor");
    const { data: mem } = await admin.from("organization_members").select("id").eq("user_id", editor.id).single();
    expect((await R.owner.client.rpc("update_member", { p_member: mem!.id, p_role: "menu_editor", p_status: "disabled", p_all_branches: true, p_branch_ids: [] })).error).toBeNull();
    const { data } = await editor.client.from("products").select("id").eq("org_id", R.orgId);
    expect(data).toEqual([]);
  });

  it("invitations can only be accepted by the invited email", async () => {
    const { data } = await R.owner.client.rpc("invite_member", { p_org: R.orgId, p_email: "someone-else@test.menusaas.local", p_role: "cashier", p_all_branches: true, p_branch_ids: [] });
    const intruder = await createUser("intruder");
    const { error } = await intruder.client.rpc("accept_invitation", { p_token: (data as { token: string }).token });
    expect(error?.message).toBe("invitation_email_mismatch");
  });
});

describe("plan limits (enforced in the database)", () => {
  it("free plan: 1 branch and 20 products", async () => {
    const F = await createOrg("limits");
    const c = F.owner.client;
    const b = await c.from("branches").insert({ org_id: F.orgId, name_ar: "فرع 2" });
    expect(b.error?.message).toBe("plan_limit:branches");
    const { data: menu } = await c.from("menus").select("id").eq("org_id", F.orgId).single();
    const { data: cat } = await c.from("categories").insert({ org_id: F.orgId, menu_id: menu!.id, name_ar: "قسم" }).select().single();
    const rows = Array.from({ length: 20 }, (_, i) => ({ org_id: F.orgId, category_id: cat!.id, name_ar: `p${i}`, price_minor: 100 }));
    expect((await c.from("products").insert(rows)).error).toBeNull();
    const over = await c.from("products").insert({ org_id: F.orgId, category_id: cat!.id, name_ar: "p21", price_minor: 100 });
    expect(over.error?.message).toBe("plan_limit:products");
  });

  it("free plan cannot invite staff; pro can", async () => {
    const F = await createOrg("staff-limit");
    const r = await F.owner.client.rpc("invite_member", { p_org: F.orgId, p_email: "c@x.io", p_role: "cashier", p_all_branches: true, p_branch_ids: [] });
    expect(r.error?.message).toBe("feature_required:staff_management");
    await setPlan(F.orgId, "pro");
    const r2 = await F.owner.client.rpc("invite_member", { p_org: F.orgId, p_email: "c@x.io", p_role: "cashier", p_all_branches: true, p_branch_ids: [] });
    expect(r2.error).toBeNull();
  });

  it("advanced theme options are blocked on plans without advanced customization", async () => {
    const F = await createOrg("theme");
    const basic = await F.owner.client.from("menu_themes").update({ primary_color: "#112233", template: "classic" }).eq("org_id", F.orgId);
    expect(basic.error).toBeNull();
    const adv = await F.owner.client.from("menu_themes").update({ font: "cairo" }).eq("org_id", F.orgId);
    expect(adv.error?.message).toBe("feature_required:advanced_customization");
    const xss = await F.owner.client.from("menu_themes").update({ primary_color: "red;}</style><script>" }).eq("org_id", F.orgId);
    expect(xss.error).not.toBeNull();
  });
});

describe("subscription lifecycle", () => {
  it("trial unlocks paid features; expiry falls back to free limits without deleting data", async () => {
    const T = await createOrg("trial", "pro", true);
    const { data: ent } = await T.owner.client.rpc("get_org_entitlements", { p_org: T.orgId });
    const e = ent as { state: string; plan: { code: string }; features: string[] };
    expect(e.state).toBe("trialing");
    expect(e.plan.code).toBe("pro");
    expect(e.features).toContain("kds");

    // Use pro limits: create 2 extra branches
    const c = T.owner.client;
    expect((await c.from("branches").insert([{ org_id: T.orgId, name_ar: "ب2" }, { org_id: T.orgId, name_ar: "ب3" }])).error).toBeNull();

    // Simulate the trial ending (and grace passing)
    await admin.from("subscriptions").update({
      trial_ends_at: new Date(Date.now() - 20 * 86400_000).toISOString(),
      current_period_end: new Date(Date.now() - 20 * 86400_000).toISOString(),
    }).eq("org_id", T.orgId);
    const { data: ent2 } = await c.rpc("get_org_entitlements", { p_org: T.orgId });
    const e2 = ent2 as { state: string; plan: { code: string }; features: string[] };
    expect(e2.state).toBe("expired");
    expect(e2.plan.code).toBe("free");
    expect(e2.features).not.toContain("kds");
    // data is kept
    const { count } = await c.from("branches").select("id", { count: "exact", head: true }).is("deleted_at", null);
    expect(count).toBe(3);
    // but new branches are blocked by free limits
    expect((await c.from("branches").insert({ org_id: T.orgId, name_ar: "ب4" })).error?.message).toBe("plan_limit:branches");
  });

  it("grace period keeps the paid plan for a few days after period end", async () => {
    const G = await createOrg("grace");
    await setPlan(G.orgId, "starter");
    await admin.from("subscriptions").update({ current_period_end: new Date(Date.now() - 2 * 86400_000).toISOString(), grace_days: 7 }).eq("org_id", G.orgId);
    const { data } = await G.owner.client.rpc("get_org_entitlements", { p_org: G.orgId });
    expect((data as { state: string }).state).toBe("grace");
    expect((data as { plan: { code: string } }).plan.code).toBe("starter");
  });

  it("paid plan requests issue an invoice and do NOT activate without a recorded payment", async () => {
    const P = await createOrg("pay");
    const { data, error } = await P.owner.client.rpc("request_plan_change", { p_org: P.orgId, p_plan_code: "pro", p_cycle: "monthly", p_coupon: null as unknown as string, p_start_trial: false });
    expect(error).toBeNull();
    expect((data as { result: string }).result).toBe("invoice_issued");
    const { data: ent } = await P.owner.client.rpc("get_org_entitlements", { p_org: P.orgId });
    expect((ent as { plan: { code: string } }).plan.code).toBe("free");
    const { data: inv } = await P.owner.client.from("invoices").select("id, total_minor, status").eq("org_id", P.orgId).single();
    expect(inv!.status).toBe("issued");
    expect(inv!.total_minor).toBe(9900 + 1485);

    // restaurant owner cannot record their own payment
    const self = await P.owner.client.rpc("admin_record_payment", { p_invoice: inv!.id, p_method: "bank_transfer", p_reference: `TRX-${uniq()}`, p_notes: "" });
    expect(self.error?.message).toBe("forbidden");

    // platform owner records a verified manual payment → plan activates
    const owner = await createUser("platform");
    await admin.from("platform_staff").insert({ user_id: owner.id, role: "platform_owner" });
    const rec = await owner.client.rpc("admin_record_payment", { p_invoice: inv!.id, p_method: "bank_transfer", p_reference: `TRX-${uniq()}`, p_notes: "verified" });
    expect(rec.error).toBeNull();
    const { data: ent2 } = await P.owner.client.rpc("get_org_entitlements", { p_org: P.orgId });
    expect((ent2 as { plan: { code: string }; state: string }).plan.code).toBe("pro");
    expect((ent2 as { state: string }).state).toBe("active");
  });
});
