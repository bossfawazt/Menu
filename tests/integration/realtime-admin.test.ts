import { beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createOrg, createUser, orderPayload, seedMenu, setPlan, type TestOrg } from "./helpers";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("realtime does not leak across tenants", () => {
  let A: TestOrg;
  let B: TestOrg;
  let mB: Awaited<ReturnType<typeof seedMenu>>;

  beforeAll(async () => {
    A = await createOrg("rt-a");
    B = await createOrg("rt-b");
    await setPlan(A.orgId, "pro");
    await setPlan(B.orgId, "pro");
    await seedMenu(A);
    mB = await seedMenu(B);
  });

  it("A's subscription receives none of B's order events, B's receives its own", async () => {
    const received = { a: [] as unknown[], b: [] as unknown[] };
    const subscribe = async (client: TestOrg["owner"]["client"], key: "a" | "b", filterOrg?: string) => {
      const session = (await client.auth.getSession()).data.session!;
      client.realtime.setAuth(session.access_token);
      return new Promise<ReturnType<typeof client.channel>>((resolve, reject) => {
        const ch = client
          .channel(`orders-${key}-${Date.now()}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "orders", ...(filterOrg ? { filter: `org_id=eq.${filterOrg}` } : {}) },
            (payload) => received[key].push(payload))
          .subscribe((status) => {
            if (status === "SUBSCRIBED") resolve(ch);
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error(status));
          });
      });
    };
    // A deliberately subscribes WITHOUT a filter and also WITH B's org id as filter
    const chA1 = await subscribe(A.owner.client, "a");
    const chA2 = await subscribe(A.owner.client, "a", B.orgId);
    const chB = await subscribe(B.owner.client, "b", B.orgId);
    await wait(1500);

    const { error } = await anon().rpc("place_order", { p_slug: B.slug, p: orderPayload(B, [{ product_id: mB.cookieId, quantity: 1 }]) });
    expect(error).toBeNull();

    for (let i = 0; i < 40 && received.b.length === 0; i++) await wait(250);
    await wait(1000);
    expect(received.b.length).toBeGreaterThan(0);
    expect(received.a).toEqual([]);

    await A.owner.client.removeChannel(chA1);
    await A.owner.client.removeChannel(chA2);
    await B.owner.client.removeChannel(chB);
  }, 40_000);
});

describe("platform administration boundaries", () => {
  let R: TestOrg;
  let ownerUser: Awaited<ReturnType<typeof createUser>>;
  let supportUser: Awaited<ReturnType<typeof createUser>>;

  beforeAll(async () => {
    R = await createOrg("adm");
    await setPlan(R.orgId, "starter");
    const m = await seedMenu(R);
    await anon().rpc("place_order", { p_slug: R.slug, p: orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]) });
    ownerUser = await createUser("pown");
    supportUser = await createUser("psup");
    await admin.from("platform_staff").insert([
      { user_id: ownerUser.id, role: "platform_owner" },
      { user_id: supportUser.id, role: "platform_support" },
    ]);
  });

  it("restaurant users cannot call admin RPCs", async () => {
    for (const [fn, args] of [
      ["admin_platform_metrics", {}],
      ["admin_list_organizations", {}],
      ["admin_set_org_status", { p_org: R.orgId, p_status: "suspended", p_reason: "x" }],
      ["admin_change_plan", { p_org: R.orgId, p_plan_code: "business", p_cycle: "monthly", p_days: 30, p_reason: "free" }],
    ] as const) {
      const { error } = await R.owner.client.rpc(fn as "admin_platform_metrics", args as never);
      expect(error?.message, fn).toBe("forbidden");
    }
  });

  it("platform staff see aggregates but NOT tenant orders or products without a support grant", async () => {
    const { data, error } = await supportUser.client.rpc("admin_get_organization", { p_org: R.orgId });
    expect(error).toBeNull();
    expect((data as { counts: { orders_total: number } }).counts.orders_total).toBeGreaterThan(0);
    const { data: orders } = await supportUser.client.from("orders").select("id").eq("org_id", R.orgId);
    expect(orders).toEqual([]);
    const { data: products } = await supportUser.client.from("products").select("id").eq("org_id", R.orgId);
    expect(products).toEqual([]);
  });

  it("support access grant is time-boxed, read-only, audited and visible to the restaurant", async () => {
    const { error } = await supportUser.client.rpc("admin_request_support_access", { p_org: R.orgId, p_hours: 1, p_reason: "Customer asked for help with menu" });
    expect(error).toBeNull();
    const { data: products } = await supportUser.client.from("products").select("id").eq("org_id", R.orgId);
    expect(products!.length).toBeGreaterThan(0);
    // still read-only
    const { data: upd } = await supportUser.client.from("products").update({ price_minor: 1 }).eq("org_id", R.orgId).select();
    expect(upd).toEqual([]);
    const { data: o } = await supportUser.client.from("orders").select("id").eq("org_id", R.orgId).limit(1).single();
    expect((await supportUser.client.rpc("update_order_status", { p_order: o!.id, p_status: "accepted" })).error?.message).toBe("forbidden");
    // visible to owner + audited
    const { data: grants } = await R.owner.client.from("support_access_grants").select("reason").eq("org_id", R.orgId);
    expect(grants!.length).toBe(1);
    const { data: audit } = await R.owner.client.from("audit_logs").select("action").eq("org_id", R.orgId).eq("action", "admin.support_access_granted");
    expect(audit!.length).toBe(1);
  });

  it("only the platform owner can suspend; suspension requires a reason and is audited", async () => {
    expect((await supportUser.client.rpc("admin_set_org_status", { p_org: R.orgId, p_status: "suspended", p_reason: "abuse" })).error?.message).toBe("forbidden");
    expect((await ownerUser.client.rpc("admin_set_org_status", { p_org: R.orgId, p_status: "suspended", p_reason: "" })).error?.message).toBe("reason_required");
    expect((await ownerUser.client.rpc("admin_set_org_status", { p_org: R.orgId, p_status: "suspended", p_reason: "Unpaid invoices" })).error).toBeNull();
    const { data: org } = await admin.from("organizations").select("status, suspension_reason").eq("id", R.orgId).single();
    expect(org).toEqual({ status: "suspended", suspension_reason: "Unpaid invoices" });
    expect((await ownerUser.client.rpc("admin_set_org_status", { p_org: R.orgId, p_status: "active", p_reason: "" })).error).toBeNull();
  });

  it("metrics are computed from the database", async () => {
    const { data, error } = await ownerUser.client.rpc("admin_platform_metrics");
    expect(error).toBeNull();
    const m = data as { total_orgs: number; mrr_minor: number; growth: unknown[] };
    expect(m.total_orgs).toBeGreaterThan(0);
    expect(m.mrr_minor).toBeGreaterThanOrEqual(4900);
    expect(m.growth).toHaveLength(12);
  });

  it("users cannot make themselves platform staff", async () => {
    const u = await createUser("wannabe");
    const { error } = await u.client.from("platform_staff").insert({ user_id: u.id, role: "platform_owner" });
    expect(error).not.toBeNull();
  });
});
