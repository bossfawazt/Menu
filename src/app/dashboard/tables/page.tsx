import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { TablesManager } from "./tables-manager";

export const metadata = { title: "الطاولات" };

export default async function TablesPage() {
  const ctx = await requirePermission("tables.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [{ data: branches }, { data: tables }] = await Promise.all([
    supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order"),
    supabase.from("restaurant_tables").select("id, branch_id, label, number, seats, is_active, qr_codes(token, scan_count)")
      .eq("org_id", ctx.orgId).is("deleted_at", null).order("number", { nullsFirst: false }).order("label"),
  ]);
  return (
    <>
      <PageHeader title={d.tables.title} description={d.tables.subtitle} />
      <TablesManager
        branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))}
        tables={(tables ?? []).map((t) => ({ ...t, token: t.qr_codes[0]?.token ?? null, scans: t.qr_codes[0]?.scan_count ?? 0 }))}
      />
    </>
  );
}
