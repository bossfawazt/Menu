import Link from "next/link";
import { redirect } from "next/navigation";
import { getOrgContext } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { pickText } from "@/lib/format";
import { UpgradePrompt } from "@/components/shared/feature-gate";
import { KdsBoard } from "./kds-board";

export const metadata = { title: "شاشة المطبخ" };

export default async function KdsPage() {
  const ctx = await getOrgContext();
  if (!ctx.can("kds.use")) redirect("/dashboard?denied=1");
  const { d, locale } = await getI18n();
  if (!ctx.has("kds")) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <UpgradePrompt title={d.kds.title} body={d.common.upgradeRequired} cta={d.common.upgradeCta} canUpgrade={ctx.can("billing.manage")} />
        <p className="mt-4 text-center"><Link href="/dashboard" className="text-primary">{d.common.back}</Link></p>
      </main>
    );
  }
  const supabase = await createClient();
  const { data: branches } = await supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order");
  return (
    <KdsBoard orgId={ctx.orgId} orgName={ctx.org.name} canManage={ctx.can("orders.manage")}
      branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))} />
  );
}
