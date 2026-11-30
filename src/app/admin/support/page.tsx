import { requirePlatformStaff } from "@/server/admin";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("support_tickets").select("id, number, subject, category, status, priority, last_message_at, organizations(name)").order("last_message_at", { ascending: false }).limit(200);
  if (sp.status && ["open", "pending", "answered", "closed"].includes(sp.status)) q = q.eq("status", sp.status as "open");
  const { data } = await q;
  return (
    <>
      <PageHeader title={d.admin.support.title} actions={<div className="flex gap-1">{["", "open", "answered", "closed"].map((s) => (
        <Link key={s} href={s ? `?status=${s}` : "?"} className={`rounded-md px-3 py-1.5 text-sm ${sp.status === s || (!sp.status && !s) ? "bg-primary-soft text-primary-soft-foreground" : "text-muted-foreground"}`}>{s ? d.support.status[s as "open"] : d.common.all}</Link>
      ))}</div>} />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>#</TH><TH>{d.support.subject}</TH><TH>{d.settings.name}</TH><TH>{d.admin.support.setPriority}</TH><TH>{d.common.status}</TH><TH>{d.common.date}</TH></TR></THead>
        <TBody>{(data ?? []).map((t) => (
          <TR key={t.id}>
            <TD className="tabular">{t.number}</TD>
            <TD><Link href={`/admin/support/${t.id}`} className="font-semibold text-primary">{t.subject}</Link><p className="text-xs text-muted-foreground">{d.support.categories[t.category as keyof typeof d.support.categories]}</p></TD>
            <TD>{(t.organizations as unknown as { name: string }).name}</TD>
            <TD><Badge variant={t.priority === "urgent" || t.priority === "high" ? "danger" : "neutral"}>{d.support.priority[t.priority]}</Badge></TD>
            <TD><Badge variant={t.status === "open" ? "warning" : t.status === "closed" ? "neutral" : "default"}>{d.support.status[t.status]}</Badge></TD>
            <TD className="whitespace-nowrap text-xs">{formatDateTime(t.last_message_at, locale)}</TD>
          </TR>
        ))}</TBody>
      </Table></Card>
    </>
  );
}
