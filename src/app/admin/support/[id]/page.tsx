import { requirePlatformStaff } from "@/server/admin";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { TicketThread } from "@/features/support/thread";
import { loadThread } from "@/features/support/load-thread";
import { TicketControls } from "./ticket-controls";

export default async function AdminTicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePlatformStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { d } = await getI18n();
  const data = await loadThread(id);
  if (!data) notFound();
  const t = data.ticket;
  return (
    <>
      <PageHeader title={`#${t.number} · ${t.subject}`} description={`${(t.organizations as unknown as { name: string }).name} · ${d.support.categories[t.category as keyof typeof d.support.categories]}`}
        actions={<TicketControls id={t.id} status={t.status} priority={t.priority} />} />
      <Card><CardContent><TicketThread ticketId={t.id} orgId={t.org_id} messages={data.messages} closed={t.status === "closed"} viewerIsStaff /></CardContent></Card>
    </>
  );
}
