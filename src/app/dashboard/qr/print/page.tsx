import Image from "next/image";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { mediaUrl } from "@/lib/supabase/storage";
import { siteUrl } from "@/lib/supabase/env";
import { PrintButton, QrSvg } from "./print-client";

export const metadata = { title: "طباعة بطاقات QR" };

export default async function PrintCardsPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const ctx = await requirePermission("tables.manage");
  const { d } = await getI18n();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("name, logo_path").eq("id", ctx.orgId).single();
  let q = supabase.from("qr_codes").select("token, kind, branch_id, restaurant_tables(label, number), branches(name_ar)").eq("org_id", ctx.orgId).eq("is_active", true);
  if (sp.branch) q = q.eq("branch_id", sp.branch);
  const { data: codes } = await q;
  const cards = (codes ?? []).filter((c) => c.kind === "table" || c.kind === "menu")
    .map((c) => ({ token: c.token, table: (c.restaurant_tables as { label: string } | null)?.label ?? null, branch: (c.branches as { name_ar: string } | null)?.name_ar ?? null }))
    .sort((a, b) => (a.table ?? "").localeCompare(b.table ?? "", undefined, { numeric: true }));
  const logo = mediaUrl(org?.logo_path);
  return (
    <div className="mx-auto max-w-5xl p-6">
      <div className="no-print mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">{d.qr.printCards}</h1>
        <PrintButton label={d.common.print} />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 print:grid-cols-3">
        {cards.map((c) => (
          <div key={c.token} className="flex break-inside-avoid flex-col items-center gap-2 rounded-2xl border-2 border-brand-900 bg-white p-4 text-center text-gray-900">
            {logo ? <Image src={logo} alt="" width={56} height={56} className="size-14 rounded-xl object-cover" /> : <span className="text-lg font-bold">{org?.name}</span>}
            <QrSvg value={`${siteUrl()}/q/${c.token}`} />
            <p className="text-lg font-bold">{c.table ? fmt(d.orders.table, { t: c.table }) : d.qr.menuQr}</p>
            {c.branch && <p className="text-xs text-gray-500">{c.branch}</p>}
            <p className="text-xs text-gray-600">{d.qr.scanToOrder}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
