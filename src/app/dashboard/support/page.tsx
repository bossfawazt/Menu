import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { NewTicket } from "./new-ticket";

export const metadata = { title: "الدعم الفني" };

export default async function SupportPage() {
  const ctx = await requirePermission("support.use");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data: tickets } = await supabase.from("support_tickets").select("id, number, subject, category, status, priority, last_message_at").eq("org_id", ctx.orgId).order("last_message_at", { ascending: false }).limit(100);
  return (
    <>
      <PageHeader title={d.support.title} description={d.support.subtitle} actions={<NewTicket orgId={ctx.orgId} />} />
      {!tickets?.length ? <EmptyState icon={LifeBuoy} title={d.support.empty} description={d.support.emptyBody} /> : (
        <Card className="divide-y divide-border">
          {tickets.map((t) => (
            <Link key={t.id} href={`/dashboard/support/${t.id}`} className="flex items-center gap-3 p-4 hover:bg-surface-muted/50">
              <span className="text-sm text-muted-foreground tabular">#{t.number}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t.subject}</p>
                <p className="text-xs text-muted-foreground">{d.support.categories[t.category as keyof typeof d.support.categories]} · {formatDateTime(t.last_message_at, locale)}</p>
              </div>
              <Badge variant={t.status === "answered" ? "default" : t.status === "closed" ? "neutral" : "warning"}>{d.support.status[t.status]}</Badge>
            </Link>
          ))}
        </Card>
      )}
    </>
  );
}
