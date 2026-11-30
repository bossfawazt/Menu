import Link from "next/link";
import { Bell } from "lucide-react";
import { getOrgContext } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { MarkAllRead, MarkRead } from "./mark-read";

export const metadata = { title: "الإشعارات" };

export default async function NotificationsPage() {
  const ctx = await getOrgContext();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("id, type, title, body, link, read_at, created_at").eq("user_id", ctx.userId).order("created_at", { ascending: false }).limit(100);
  const unread = (data ?? []).filter((n) => !n.read_at).length;
  return (
    <>
      <PageHeader title={d.notifications.title} description={fmt(d.notifications.unread, { n: unread })} actions={unread > 0 && <MarkAllRead />} />
      {!data?.length ? <EmptyState icon={Bell} title={d.notifications.empty} /> : (
        <Card className="divide-y divide-border">
          {data.map((n) => (
            <div key={n.id} className={`flex items-start gap-3 p-4 ${n.read_at ? "" : "bg-primary-soft/40"}`}>
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-primary"}`} aria-hidden />
              <div className="min-w-0 flex-1">
                {n.link ? <Link href={n.link} className="font-semibold hover:text-primary">{n.title}</Link> : <p className="font-semibold">{n.title}</p>}
                {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(n.created_at, locale, ctx.org.timezone)}</p>
              </div>
              {!n.read_at && <MarkRead id={n.id} />}
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
