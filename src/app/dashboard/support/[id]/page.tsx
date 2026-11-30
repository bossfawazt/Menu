import { notFound } from "next/navigation";
import { requirePermission } from "@/server/org-context";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TicketThread } from "@/features/support/thread";
import { loadThread } from "@/features/support/load-thread";
import { CloseTicket } from "./close-ticket";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePermission("support.use");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { d } = await getI18n();
  const data = await loadThread(id);
  if (!data || data.ticket.org_id !== ctx.orgId) notFound();
  const t = data.ticket;
  return (
    <>
      <PageHeader title={`#${t.number} · ${t.subject}`} description={d.support.categories[t.category as keyof typeof d.support.categories]}
        actions={<><Badge variant={t.status === "closed" ? "neutral" : "warning"}>{d.support.status[t.status]}</Badge>{t.status !== "closed" && <CloseTicket id={t.id} />}</>} />
      <Card><CardContent><TicketThread ticketId={t.id} orgId={ctx.orgId} messages={data.messages} closed={t.status === "closed"} viewerIsStaff={false} /></CardContent></Card>
    </>
  );
}
