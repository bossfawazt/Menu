import { Banknote, Ban, Clock, Download, Receipt, TrendingUp, Wallet } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { resolvePeriod } from "@/lib/dates";
import { formatMoney, formatNumber, pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { UpgradePrompt } from "@/components/shared/feature-gate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PeriodFilter } from "@/features/reports/period-filter";
import { SalesChart, SimpleBarChart } from "@/features/reports/charts";
import { PrintButton } from "../qr/print/print-client";

export const metadata = { title: "التقارير" };

type Advanced = {
  categories: { id: string; name_ar: string; name_en: string | null; quantity: number; revenue_minor: number }[];
  peak_hours: { hour: number; orders: number }[];
  cancelled_count: number; cancelled_minor: number; avg_prep_minutes: number | null;
  previous_period: { gross_minor: number; collected_minor: number; orders_count: number };
  products: { product_id: string; name_ar: string; name_en: string | null; quantity: number; revenue_minor: number }[];
};

function delta(cur: number, prev: number) {
  if (!prev) return null;
  const p = Math.round(((cur - prev) / prev) * 100);
  return `${p > 0 ? "+" : ""}${p}%`;
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requirePermission("reports.view");
  const { d, locale } = await getI18n();
  if (!ctx.has("basic_reports")) {
    return (<><PageHeader title={d.reports.title} /><UpgradePrompt title={d.reports.title} body={d.common.upgradeRequired} cta={d.common.upgradeCta} canUpgrade={ctx.can("billing.manage")} /></>);
  }
  const sp = await searchParams;
  const supabase = await createClient();
  const tz = ctx.org.timezone;
  const cur = ctx.org.currency;
  const period = resolvePeriod(tz, sp.period ?? "30d", sp.from, sp.to);
  const { data: branches } = await supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order");
  const branch = sp.branch && branches?.some((b) => b.id === sp.branch) ? sp.branch : null;
  const args = { p_org: ctx.orgId, p_branch: branch as string, p_from: period.from.toISOString(), p_to: period.to.toISOString() };
  const bucket = sp.bucket === "hour" || sp.bucket === "week" || sp.bucket === "month" || sp.bucket === "day" ? sp.bucket : period.bucket;
  const advancedAllowed = ctx.has("advanced_reports");
  const [{ data: dash }, { data: series }, adv] = await Promise.all([
    supabase.rpc("org_dashboard", args),
    supabase.rpc("org_sales_series", { ...args, p_bucket: bucket }),
    advancedAllowed ? supabase.rpc("org_advanced_report", args) : Promise.resolve({ data: null }),
  ]);
  const s = dash as unknown as { gross_minor: number; collected_minor: number; orders_count: number; avg_order_minor: number; branches: { id: string; name_ar: string; name_en: string | null; orders_count: number; gross_minor: number }[] };
  const a = adv.data as unknown as Advanced | null;
  const points = ((series as unknown as { bucket: string; gross_minor: number; collected_minor: number; orders: number }[]) ?? [])
    .map((p) => ({ ...p, label: bucket === "hour" ? p.bucket.slice(11, 16) : bucket === "month" ? p.bucket.slice(0, 7) : p.bucket.slice(5, 10) }));
  const exportQs = new URLSearchParams({ from: period.from.toISOString(), to: period.to.toISOString(), ...(branch ? { branch } : {}) });

  return (
    <>
      <PageHeader
        title={d.reports.title}
        description={d.reports.subtitle}
        actions={<>
          <PeriodFilter branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))} showYear />
          <Button asChild variant="outline" className="no-print"><a href={`/api/reports/export?${exportQs}`}><Download aria-hidden />{d.common.exportCsv}</a></Button>
          <span className="no-print"><PrintButton label={d.common.print} /></span>
        </>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={d.reports.gross} value={formatMoney(s.gross_minor, cur, locale)} icon={TrendingUp} hint={a ? `${d.reports.comparison}: ${delta(s.gross_minor, a.previous_period.gross_minor) ?? "—"}` : d.dashboard.grossHint} />
        <StatCard label={d.reports.collected} value={formatMoney(s.collected_minor, cur, locale)} icon={Wallet} tone="info" hint={a ? `${d.reports.comparison}: ${delta(s.collected_minor, a.previous_period.collected_minor) ?? "—"}` : d.dashboard.collectedHint} />
        <StatCard label={d.reports.ordersCount} value={formatNumber(s.orders_count, locale)} icon={Receipt} hint={a ? `${d.reports.comparison}: ${delta(s.orders_count, a.previous_period.orders_count) ?? "—"}` : undefined} />
        <StatCard label={d.reports.avgOrder} value={formatMoney(s.avg_order_minor, cur, locale)} icon={Banknote} />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{d.dashboard.salesTrend}</CardTitle>
            <div className="flex gap-1 no-print">
              {(["hour", "day", "week", "month"] as const).map((b) => (
                <a key={b} href={`?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)) as Record<string, string>, bucket: b })}`}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${bucket === b ? "bg-primary-soft text-primary-soft-foreground" : "text-muted-foreground hover:bg-surface-muted"}`}>{d.reports.granularity[b]}</a>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent><SalesChart data={points} currency={cur} /></CardContent>
      </Card>

      {!advancedAllowed ? (
        <div className="mt-4"><UpgradePrompt title={d.reports.categories} body={d.reports.advancedLocked} cta={d.common.upgradeCta} canUpgrade={ctx.can("billing.manage")} /></div>
      ) : a && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard label={d.reports.cancelled} value={formatNumber(a.cancelled_count, locale)} hint={formatMoney(a.cancelled_minor, cur, locale)} icon={Ban} tone="danger" />
            <StatCard label={d.reports.avgPrep} value={a.avg_prep_minutes !== null ? `${a.avg_prep_minutes} ${d.common.minutes}` : "—"} icon={Clock} tone="warning" />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>{d.reports.peakHours}</CardTitle></CardHeader>
              <CardContent>
                <SimpleBarChart label={d.reports.ordersCount} dataKey="orders" labelKey="hour"
                  data={Array.from({ length: 24 }, (_, h) => ({ hour: String(h).padStart(2, "0"), orders: a.peak_hours.find((x) => x.hour === h)?.orders ?? 0 }))} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>{d.reports.categories}</CardTitle></CardHeader>
              <CardContent>
                <SimpleBarChart label={d.dashboard.revenue} dataKey="revenue_minor" labelKey="name" money currency={cur}
                  data={a.categories.map((c) => ({ name: pickText(c.name_ar, c.name_en, locale), revenue_minor: c.revenue_minor }))} />
              </CardContent>
            </Card>
          </div>
          <Card className="mt-4">
            <CardHeader><CardTitle>{d.reports.products}</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <THead><TR><TH>#</TH><TH>{d.products.title}</TH><TH className="text-end">{d.dashboard.qty}</TH><TH className="text-end">{d.dashboard.revenue}</TH></TR></THead>
                <TBody>
                  {a.products.map((p, i) => (
                    <TR key={p.product_id ?? i}><TD className="tabular text-muted-foreground">{i + 1}</TD><TD>{pickText(p.name_ar, p.name_en, locale)}</TD>
                      <TD className="text-end tabular">{p.quantity}</TD><TD className="text-end font-semibold tabular">{formatMoney(p.revenue_minor, cur, locale)}</TD></TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {(ctx.has("branch_reports") || (branches?.length ?? 0) > 1) && s.branches.length > 0 && (
        <Card className="mt-4">
          <CardHeader><CardTitle>{d.dashboard.branchPerformance}</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead><TR><TH>{d.common.branch}</TH><TH className="text-end">{d.reports.ordersCount}</TH><TH className="text-end">{d.reports.gross}</TH></TR></THead>
              <TBody>{s.branches.map((b) => (
                <TR key={b.id}><TD>{pickText(b.name_ar, b.name_en, locale)}</TD><TD className="text-end tabular">{b.orders_count}</TD><TD className="text-end font-semibold tabular">{formatMoney(b.gross_minor, cur, locale)}</TD></TR>
              ))}</TBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <p className="mt-6 text-xs text-muted-foreground">{d.reports.disclaimer}</p>
    </>
  );
}
