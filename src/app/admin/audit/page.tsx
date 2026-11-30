import { requirePlatformStaff } from "@/server/admin";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string; admin?: string }> }) {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let q = supabase.from("audit_logs").select("id, org_id, actor_id, action, entity_type, entity_id, metadata, created_at, organizations(name)")
    .order("created_at", { ascending: false }).range((page - 1) * 50, page * 50 - 1);
  if (sp.admin) q = q.like("action", "admin.%");
  const { data } = await q;
  const actorIds = [...new Set((data ?? []).map((a) => a.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, email").in("id", actorIds) : { data: [] };
  return (
    <>
      <PageHeader title={d.admin.audit.title} actions={<Button asChild variant="outline" size="sm"><Link href={sp.admin ? "?" : "?admin=1"}>{sp.admin ? d.common.all : "admin.*"}</Link></Button>} />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>{d.common.date}</TH><TH>{d.admin.audit.actor}</TH><TH>{d.settings.name}</TH><TH>{d.admin.audit.action}</TH><TH>{d.common.notes}</TH></TR></THead>
        <TBody>{(data ?? []).map((a) => (
          <TR key={a.id}>
            <TD className="whitespace-nowrap text-xs">{formatDateTime(a.created_at, locale)}</TD>
            <TD className="text-xs" dir="ltr">{actors?.find((x) => x.id === a.actor_id)?.email ?? "system"}</TD>
            <TD className="text-xs">{(a.organizations as unknown as { name: string } | null)?.name ?? "—"}</TD>
            <TD className="font-mono text-xs" dir="ltr">{a.action}</TD>
            <TD className="max-w-xs truncate font-mono text-[11px] text-muted-foreground" dir="ltr">{JSON.stringify(a.metadata)}</TD>
          </TR>
        ))}</TBody>
      </Table>
      <div className="flex justify-end gap-2 border-t border-border p-3">
        {page > 1 && <Button asChild variant="outline" size="sm"><Link href={`?page=${page - 1}${sp.admin ? "&admin=1" : ""}`}>{d.common.previous}</Link></Button>}
        {(data?.length ?? 0) === 50 && <Button asChild variant="outline" size="sm"><Link href={`?page=${page + 1}${sp.admin ? "&admin=1" : ""}`}>{d.common.next}</Link></Button>}
      </div></Card>
    </>
  );
}
