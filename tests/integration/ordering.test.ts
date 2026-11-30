import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import type { Json } from "@/lib/supabase/database.types";
import { admin, anon, createOrg, orderPayload, seedMenu, setPlan, type TestOrg } from "./helpers";

let R: TestOrg;
let m: Awaited<ReturnType<typeof seedMenu>>;

type PlaceResult = { order_number: number; public_token: string; total_minor: number; duplicate: boolean };

async function place(p: { [k: string]: Json }) {
  return anon().rpc("place_order", { p_slug: R.slug, p });
}

beforeAll(async () => {
  R = await createOrg("ord");
  await setPlan(R.orgId, "starter");
  m = await seedMenu(R);
});

describe("server-side pricing", () => {
  it("computes totals from DB prices including modifiers (VAT inclusive 15%)", async () => {
    // latte 12.00 + large 6.00 + vanilla 2.00 + shot 4.00 = 24.00 x2 = 48.00 ; cookie sale 8.00 (list 10.00)
    const { data, error } = await place(orderPayload(R, [
      { product_id: m.latteId, quantity: 2, option_ids: [m.large, m.vanilla, m.shot] },
      { product_id: m.cookieId, quantity: 1 },
    ]));
    expect(error).toBeNull();
    const r = data as PlaceResult;
    expect(r.total_minor).toBe(4800 + 800);
    const { data: o } = await R.owner.client.from("orders")
      .select("subtotal_minor, discount_minor, tax_minor, total_minor, order_items(name_ar, unit_price_minor, unit_sale_price_minor, modifiers_total_minor, line_total_minor, order_item_modifiers(option_name_ar, price_minor))")
      .eq("public_token", r.public_token).single();
    expect(o!.subtotal_minor).toBe(4800 + 1000);
    expect(o!.discount_minor).toBe(200);
    // VAT included: 5600 * 15/115 = 730.43 -> 730
    expect(o!.tax_minor).toBe(730);
    const latte = o!.order_items.find((i) => i.name_ar === "آيس لاتيه")!;
    expect(latte.modifiers_total_minor).toBe(1200);
    expect(latte.line_total_minor).toBe(4800);
    expect(latte.order_item_modifiers).toHaveLength(3);
  });

  it("ignores any client-sent price fields (price tampering)", async () => {
    const { data, error } = await place(orderPayload(R, [
      { product_id: m.latteId, quantity: 1, option_ids: [m.small], price_minor: 1, unit_price_minor: 1, line_total_minor: 1 },
    ], { total_minor: 1, subtotal_minor: 1 }));
    expect(error).toBeNull();
    expect((data as PlaceResult).total_minor).toBe(1200);
  });

  it("applies VAT on top when prices exclude tax", async () => {
    await R.owner.client.from("restaurant_settings").update({ prices_include_tax: false }).eq("org_id", R.orgId);
    const { data } = await place(orderPayload(R, [{ product_id: m.latteId, quantity: 1, option_ids: [m.medium] }]));
    expect((data as PlaceResult).total_minor).toBe(1500 + 225);
    await R.owner.client.from("restaurant_settings").update({ prices_include_tax: true }).eq("org_id", R.orgId);
  });

  it("snapshots product names and prices so later menu edits don't change old orders", async () => {
    const { data } = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    const token = (data as PlaceResult).public_token;
    await R.owner.client.from("products").update({ name_ar: "كوكيز جديد", price_minor: 5000, sale_price_minor: null }).eq("id", m.cookieId);
    const { data: t } = await anon().rpc("get_order_tracking", { p_token: token });
    const tracking = t as { total_minor: number; items: { name_ar: string; line_total_minor: number }[] };
    expect(tracking.items[0]!.name_ar).toBe("كوكيز");
    expect(tracking.total_minor).toBe(800);
    await R.owner.client.from("products").update({ name_ar: "كوكيز", price_minor: 1000, sale_price_minor: 800 }).eq("id", m.cookieId);
  });
});

describe("modifier validation", () => {
  it("rejects a missing required selection", async () => {
    const { error } = await place(orderPayload(R, [{ product_id: m.latteId, quantity: 1, option_ids: [] }]));
    expect(error?.message).toBe("modifier_selection_invalid");
  });
  it("rejects two choices in a single-choice group", async () => {
    const { error } = await place(orderPayload(R, [{ product_id: m.latteId, quantity: 1, option_ids: [m.small, m.large] }]));
    expect(error?.message).toBe("modifier_selection_invalid");
  });
  it("rejects options that don't belong to the product", async () => {
    const { error } = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1, option_ids: [m.vanilla] }]));
    expect(error?.message).toBe("invalid_modifier");
  });
  it("rejects duplicated options and invalid quantities", async () => {
    const dup = await place(orderPayload(R, [{ product_id: m.latteId, quantity: 1, option_ids: [m.small, m.vanilla, m.vanilla] }]));
    expect(dup.error?.message).toBe("invalid_modifier");
    const q = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 0 }]));
    expect(q.error?.message).toBe("invalid_quantity");
    const q2 = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1000 }]));
    expect(q2.error?.message).toBe("invalid_quantity");
  });
  it("rejects unavailable or hidden products", async () => {
    await R.owner.client.from("products").update({ is_available: false }).eq("id", m.cookieId);
    const { error } = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    expect(error?.message).toBe("product_unavailable");
    await R.owner.client.from("products").update({ is_available: true }).eq("id", m.cookieId);
  });
});

describe("idempotency & abuse protection", () => {
  it("returns the same order for a repeated submission (double click)", async () => {
    const p = orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]);
    const [a, b] = await Promise.all([place(p), place(p)]);
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    const ra = a.data as PlaceResult;
    const rb = b.data as PlaceResult;
    expect(ra.order_number).toBe(rb.order_number);
    expect(ra.public_token).toBe(rb.public_token);
    expect([ra.duplicate, rb.duplicate].sort()).toEqual([false, true]);
    const { count } = await admin.from("orders").select("id", { count: "exact", head: true })
      .eq("org_id", R.orgId).eq("idempotency_key", p.idempotency_key);
    expect(count).toBe(1);
  });

  it("rejects reuse of an idempotency key with a different payload", async () => {
    const p = orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]);
    await place(p);
    const { error } = await place({ ...p, items: [{ product_id: m.cookieId, quantity: 2 }] });
    expect(error?.message).toBe("idempotency_conflict");
  });

  it("rate-limits a single device", async () => {
    const device = randomUUID();
    const results = [];
    for (let i = 0; i < 6; i++) {
      results.push(await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }], { device_id: device })));
    }
    expect(results.slice(0, 5).every((r) => r.error === null)).toBe(true);
    expect(results[5]!.error?.message).toBe("rate_limited");
  });
});

describe("branch, table and plan rules", () => {
  it("dine-in requires a valid table token from the same branch", async () => {
    const bad = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }], { order_type: "dine_in", table_token: "ffffffffffffffffffffffff" }));
    expect(bad.error?.message).toBe("table_required");
    const good = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }], { order_type: "dine_in", table_token: m.tableToken }));
    expect(good.error).toBeNull();
    const { data: o } = await R.owner.client.from("orders").select("table_id, table_label").eq("public_token", (good.data as PlaceResult).public_token).single();
    expect(o!.table_id).toBe(m.tableId);
    expect(o!.table_label).toBe("T1");
  });

  it("rejects orders when the branch paused ordering or is closed", async () => {
    await R.owner.client.from("branches").update({ accepting_orders: false }).eq("id", R.branchId);
    const r1 = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    expect(r1.error?.message).toBe("branch_closed");
    // closed every day at all hours: empty slots for all 7 days
    await R.owner.client.from("branches").update({ accepting_orders: true, working_hours: { "0": [], "1": [], "2": [], "3": [], "4": [], "5": [], "6": [] } }).eq("id", R.branchId);
    const r2 = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    expect(r2.error?.message).toBe("branch_closed");
    await R.owner.client.from("branches").update({ working_hours: {} }).eq("id", R.branchId);
  });

  it("requires name/phone according to restaurant settings", async () => {
    await R.owner.client.from("restaurant_settings").update({ require_customer_phone: true }).eq("org_id", R.orgId);
    const r = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    expect(r.error?.message).toBe("phone_required");
    const bad = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }], { customer_phone: "abc" }));
    expect(bad.error?.message).toBe("invalid_phone");
    const ok = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }], { customer_phone: "+966 50 123 4567" }));
    expect(ok.error).toBeNull();
    await R.owner.client.from("restaurant_settings").update({ require_customer_phone: false }).eq("org_id", R.orgId);
  });

  it("the free plan cannot receive online orders (menu browsing only)", async () => {
    const F = await createOrg("free-ord");
    const fm = await seedMenu(F);
    const { error } = await anon().rpc("place_order", { p_slug: F.slug, p: orderPayload(F, [{ product_id: fm.cookieId, quantity: 1 }]) });
    expect(error?.message).toBe("ordering_disabled");
    const { data: menu } = await anon().rpc("get_public_menu", { p_slug: F.slug });
    expect((menu as { org: { ordering_enabled: boolean } }).org.ordering_enabled).toBe(false);
  });

  it("suspended restaurants are not orderable and their menu is unavailable", async () => {
    const S = await createOrg("susp");
    await setPlan(S.orgId, "starter");
    const sm = await seedMenu(S);
    await admin.from("organizations").update({ status: "suspended", suspension_reason: "test" }).eq("id", S.orgId);
    const { error } = await anon().rpc("place_order", { p_slug: S.slug, p: orderPayload(S, [{ product_id: sm.cookieId, quantity: 1 }]) });
    expect(error?.message).toBe("restaurant_unavailable");
    const { data } = await anon().rpc("get_public_menu", { p_slug: S.slug });
    expect((data as { unavailable?: boolean }).unavailable).toBe(true);
  });
});

describe("order lifecycle", () => {
  it("new → accepted → preparing → ready → completed with history and timestamps", async () => {
    const { data } = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    const token = (data as PlaceResult).public_token;
    const { data: o } = await R.owner.client.from("orders").select("id").eq("public_token", token).single();
    for (const s of ["accepted", "preparing", "ready", "completed"]) {
      const { error } = await R.owner.client.rpc("update_order_status", { p_order: o!.id, p_status: s });
      expect(error, s).toBeNull();
    }
    const { error: bad } = await R.owner.client.rpc("update_order_status", { p_order: o!.id, p_status: "preparing" });
    expect(bad?.message).toBe("invalid_transition");
    const { data: hist } = await R.owner.client.from("order_status_history").select("to_status").eq("order_id", o!.id).order("created_at");
    expect(hist!.map((h) => h.to_status)).toEqual(["new", "accepted", "preparing", "ready", "completed"]);
    const { data: t } = await anon().rpc("get_order_tracking", { p_token: token });
    const tr = t as { status: string; accepted_at: string; ready_at: string; completed_at: string };
    expect(tr.status).toBe("completed");
    expect(tr.accepted_at && tr.ready_at && tr.completed_at).toBeTruthy();
  });

  it("payment status is separate from order status; online payment can't be faked", async () => {
    const { data } = await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    const { data: o } = await R.owner.client.from("orders").select("id").eq("public_token", (data as PlaceResult).public_token).single();
    const fake = await R.owner.client.rpc("update_order_payment", { p_order: o!.id, p_status: "paid", p_method: "online" });
    expect(fake.error?.message).toBe("online_payment_requires_provider");
    const cash = await R.owner.client.rpc("update_order_payment", { p_order: o!.id, p_status: "paid", p_method: "cash" });
    expect(cash.error).toBeNull();
    const { data: after } = await R.owner.client.from("orders").select("status, payment_status").eq("id", o!.id).single();
    expect(after).toEqual({ status: "new", payment_status: "paid" });
  });

  it("new orders notify staff in-app", async () => {
    await place(orderPayload(R, [{ product_id: m.cookieId, quantity: 1 }]));
    const { data } = await R.owner.client.from("notifications").select("type").eq("type", "order_new").limit(1);
    expect(data!.length).toBe(1);
  });
});
