import { requirePlatformStaff } from "@/server/admin";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export default async function SubscriptionsPage() {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("subscriptions")
    .select("id, org_id, status, billing_cycle, current_period_end, trial_ends_at, cancel_at_period_end, discount_percent, pending_plan_id, plans!subscriptions_plan_id_fkey(code, name_ar, name_en), organizations(name)")
    .order("current_period_end", { ascending: true, nullsFirst: false }).limit(500);
  return (
    <>
      <PageHeader title={d.admin.subscriptions.title} />
      <Card className="overflow-hidden"><Table>
        <THead><TR><TH>{d.settings.name}</TH><TH>{d.admin.restaurants.plan}</TH><TH>{d.common.status}</TH><TH>{d.subscription.monthly}</TH><TH>{d.subscription.due}</TH><TH>{d.admin.restaurants.discount}</TH></TR></THead>
        <TBody>{(data ?? []).map((s) => {
          const plan = s.plans as unknown as { code: string; name_ar: string; name_en: string };
          const expired = s.current_period_end && new Date(s.current_period_end) < new Date();
          return (
            <TR key={s.id}>
              <TD><Link href={`/admin/restaurants/${s.org_id}`} className="font-semibold text-primary">{(s.organizations as unknown as { name: string }).name}</Link></TD>
              <TD>{locale === "en" ? plan.name_en : plan.name_ar}{s.pending_plan_id && <Badge variant="warning" className="ms-1">pending</Badge>}</TD>
              <TD><Badge variant={expired ? "warning" : s.status === "trialing" ? "info" : "default"}>{d.subscriptionState[s.status as keyof typeof d.subscriptionState] ?? s.status}</Badge>{s.cancel_at_period_end && <Badge variant="neutral" className="ms-1">cancel</Badge>}</TD>
              <TD>{d.subscription[s.billing_cycle]}</TD>
              <TD className="text-xs">{s.current_period_end ? formatDate(s.current_period_end, locale) : "∞"}</TD>
              <TD className="tabular">{s.discount_percent}%</TD>
            </TR>
          );
        })}</TBody>
      </Table></Card>
    </>
  );
}
