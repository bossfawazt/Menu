import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId, getMemberships } from "@/server/auth";

/** CSV export of orders for the active organization. RLS limits rows to what the user may see. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const parsed = z.object({ from: z.string().datetime(), to: z.string().datetime(), branch: z.string().uuid().optional() })
    .safeParse({ from: sp.get("from"), to: sp.get("to"), branch: sp.get("branch") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const memberships = await getMemberships();
  const active = await getActiveOrgId();
  const m = memberships.find((x) => x.org_id === active) ?? memberships[0];
  if (!m) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data: perm } = await supabase.from("role_permissions").select("permission_key").eq("role_key", m.role_key).eq("permission_key", "reports.view").maybeSingle();
  if (!perm) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let q = supabase.from("orders")
    .select("order_number, created_at, branch_name, order_type, table_label, status, payment_status, payment_method, subtotal_minor, discount_minor, tax_minor, total_minor, currency")
    .eq("org_id", m.org_id).gte("created_at", parsed.data.from).lt("created_at", parsed.data.to).order("created_at").limit(50000);
  if (parsed.data.branch) q = q.eq("branch_id", parsed.data.branch);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "failed" }, { status: 500 });

  // CSV-injection safe: prefix cells starting with = + - @ with a quote.
  const esc = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const money = (m: number) => (m / 100).toFixed(2);
  const header = ["order_number", "created_at_utc", "branch", "type", "table", "status", "payment_status", "payment_method", "subtotal", "discount", "vat", "total", "currency"];
  const rows = (data ?? []).map((o) => [o.order_number, o.created_at, o.branch_name, o.order_type, o.table_label, o.status, o.payment_status, o.payment_method,
    money(o.subtotal_minor), money(o.discount_minor), money(o.tax_minor), money(o.total_minor), o.currency].map(esc).join(","));
  const csv = "﻿" + [header.join(","), ...rows].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${m.org.slug}-${parsed.data.from.slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
