import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { QrManager } from "./qr-manager";

export const metadata = { title: "رموز QR" };

export default async function QrPage() {
  const ctx = await requirePermission("tables.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [{ data: codes }, { data: branches }] = await Promise.all([
    supabase.from("qr_codes").select("id, kind, token, branch_id, table_id, scan_count, is_active, restaurant_tables(label, number)").eq("org_id", ctx.orgId),
    supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order"),
  ]);
  return (
    <>
      <PageHeader title={d.qr.title} description={d.qr.subtitle} />
      <QrManager
        slug={ctx.org.slug}
        codes={(codes ?? []).map((c) => ({ ...c, table_label: (c.restaurant_tables as { label: string } | null)?.label ?? null }))}
        branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))}
      />
    </>
  );
}
