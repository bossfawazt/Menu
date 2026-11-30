import Link from "next/link";
import { Bell } from "lucide-react";
import { requirePlatformStaff } from "@/server/admin";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { MarkAllRead } from "@/app/dashboard/notifications/mark-read";

export default async function AdminNotificationsPage() {
  const { user } = await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("id, title, body, link, read_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageHeader title={d.notifications.title} actions={<MarkAllRead />} />
      {!data?.length ? <EmptyState icon={Bell} title={d.notifications.empty} /> : (
        <Card className="divide-y divide-border">{data.map((n) => (
          <div key={n.id} className={`p-4 ${n.read_at ? "" : "bg-primary-soft/40"}`}>
            {n.link ? <Link href={n.link} className="font-semibold hover:text-primary">{n.title}</Link> : <p className="font-semibold">{n.title}</p>}
            {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
            <p className="text-xs text-muted-foreground">{formatDateTime(n.created_at, locale)}</p>
          </div>
        ))}</Card>
      )}
    </>
  );
}
