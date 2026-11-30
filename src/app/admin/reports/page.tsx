import { requirePlatformStaff } from "@/server/admin";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { SimpleBarChart } from "@/features/reports/charts";
import type { Metrics } from "../page";

export default async function AdminReportsPage() {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_platform_metrics");
  const m = data as unknown as Metrics;
  return (
    <>
      <PageHeader title={d.admin.reports.title} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>{d.admin.metrics.growth}</CardTitle></CardHeader>
          <CardContent><SimpleBarChart label={d.admin.metrics.totalOrgs} dataKey="total_orgs" labelKey="month" data={m.growth.map((g) => ({ month: g.month, total_orgs: g.total_orgs }))} /></CardContent></Card>
        <Card><CardHeader><CardTitle>{d.admin.metrics.revenue}</CardTitle></CardHeader>
          <CardContent><SimpleBarChart label={d.admin.metrics.revenue} money dataKey="collected_minor" labelKey="month" data={m.growth.map((g) => ({ month: g.month, collected_minor: g.collected_minor }))} /></CardContent></Card>
      </div>
      <Card className="mt-4"><CardContent className="p-0"><Table>
        <THead><TR><TH>Month</TH><TH className="text-end">{d.admin.metrics.newOrgs}</TH><TH className="text-end">{d.admin.metrics.totalOrgs}</TH><TH className="text-end">{d.admin.metrics.revenue}</TH></TR></THead>
        <TBody>{[...m.growth].reverse().map((g) => (
          <TR key={g.month}><TD dir="ltr">{g.month}</TD><TD className="text-end tabular">{g.new_orgs}</TD><TD className="text-end tabular">{g.total_orgs}</TD><TD className="text-end tabular">{formatMoney(g.collected_minor, "SAR", locale)}</TD></TR>
        ))}</TBody>
      </Table></CardContent></Card>
      <p className="mt-4 text-xs text-muted-foreground">MRR = {formatMoney(m.mrr_minor, "SAR", locale)} · ARR = {formatMoney(m.arr_minor, "SAR", locale)} · {d.admin.metrics.churn}: {m.churn_rate_30d}%</p>
    </>
  );
}
