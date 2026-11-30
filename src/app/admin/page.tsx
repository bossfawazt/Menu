import { requirePlatformStaff } from "@/server/admin";
import { AlertTriangle, Ban, CalendarClock, CreditCard, Receipt, Repeat, Store, TrendingDown, TrendingUp, UserPlus, Wallet, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatMoney, formatNumber } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SimpleBarChart } from "@/features/reports/charts";

export type Metrics = {
  total_orgs: number; active_orgs: number; suspended_orgs: number; trial_orgs: number; paid_orgs: number; new_orgs_30d: number;
  expired_subs: number; expiring_7d: number; mrr_minor: number; arr_minor: number; collected_30d_minor: number; collected_total_minor: number;
  platform_orders_30d: number; platform_orders_total: number; churn_rate_30d: number;
  growth: { month: string; new_orgs: number; total_orgs: number; collected_minor: number }[];
  plans_breakdown: { code: string; name_ar: string; name_en: string; orgs: number }[];
};

export default async function AdminHome() {
  await requirePlatformStaff();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_platform_metrics");
  if (error) throw new Error(error.message);
  const m = data as unknown as Metrics;
  const sar = (v: number) => formatMoney(v, "SAR", locale);
  const n = (v: number) => formatNumber(v, locale);
  return (
    <>
      <PageHeader title={d.admin.title} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <StatCard label={d.admin.metrics.totalOrgs} value={n(m.total_orgs)} icon={Store} />
        <StatCard label={d.admin.metrics.activeOrgs} value={n(m.active_orgs)} icon={TrendingUp} />
        <StatCard label={d.admin.metrics.suspendedOrgs} value={n(m.suspended_orgs)} icon={Ban} tone="danger" />
        <StatCard label={d.admin.metrics.trialOrgs} value={n(m.trial_orgs)} icon={Clock} tone="info" />
        <StatCard label={d.admin.metrics.paidOrgs} value={n(m.paid_orgs)} icon={CreditCard} />
        <StatCard label={d.admin.metrics.newOrgs} value={n(m.new_orgs_30d)} icon={UserPlus} />
        <StatCard label={d.admin.metrics.expiredSubs} value={n(m.expired_subs)} icon={AlertTriangle} tone="warning" />
        <StatCard label={d.admin.metrics.expiringSoon} value={n(m.expiring_7d)} icon={CalendarClock} tone="warning" />
        <StatCard label={d.admin.metrics.mrr} value={sar(m.mrr_minor)} icon={Repeat} />
        <StatCard label={d.admin.metrics.arr} value={sar(m.arr_minor)} icon={Repeat} />
        <StatCard label={d.admin.metrics.collected30} value={sar(m.collected_30d_minor)} hint={`${d.admin.metrics.collectedTotal}: ${sar(m.collected_total_minor)}`} icon={Wallet} tone="info" />
        <StatCard label={d.admin.metrics.orders30} value={n(m.platform_orders_30d)} hint={n(m.platform_orders_total)} icon={Receipt} />
        <StatCard label={d.admin.metrics.churn} value={`${m.churn_rate_30d}%`} icon={TrendingDown} tone="danger" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{d.admin.metrics.growth}</CardTitle></CardHeader>
          <CardContent><SimpleBarChart label={d.admin.metrics.newOrgs} dataKey="new_orgs" labelKey="month" data={m.growth.map((g) => ({ month: g.month.slice(2), new_orgs: g.new_orgs }))} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.admin.metrics.revenue}</CardTitle></CardHeader>
          <CardContent><SimpleBarChart label={d.admin.metrics.revenue} dataKey="collected_minor" labelKey="month" money data={m.growth.map((g) => ({ month: g.month.slice(2), collected_minor: g.collected_minor }))} /></CardContent>
        </Card>
      </div>
      <Card className="mt-4">
        <CardHeader><CardTitle>{d.admin.metrics.plansBreakdown}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {m.plans_breakdown.map((p) => (
            <div key={p.code} className="rounded-xl bg-surface-muted p-3">
              <p className="text-sm text-muted-foreground">{locale === "en" ? p.name_en : p.name_ar}</p>
              <p className="text-2xl font-bold tabular">{p.orgs}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
