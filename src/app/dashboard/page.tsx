import Link from "next/link";
import { Banknote, CheckCircle2, Circle, Clock, Receipt, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { getOrgContext } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { resolvePeriod } from "@/lib/dates";
import { formatMoney, formatNumber, formatTime, pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PeriodFilter } from "@/features/reports/period-filter";
import { FormMessage } from "@/components/shared/form-message";
import { SalesChart } from "@/features/reports/charts";
import { statusVariant, type OrderStatus } from "@/features/orders/status";

type Dash = {
  gross_minor: number; collected_minor: number; orders_count: number; avg_order_minor: number;
  by_status: Record<OrderStatus, number>;
  top_products: { product_id: string; name_ar: string; name_en: string | null; quantity: number; revenue_minor: number }[];
  bottom_products: { product_id: string; name_ar: string; name_en: string | null; quantity: number; revenue_minor: number }[];
  branches: { id: string; name_ar: string; name_en: string | null; orders_count: number; gross_minor: number }[];
  recent_orders: { id: string; order_number: number; status: OrderStatus; total_minor: number; table_label: string | null; order_type: "dine_in" | "pickup"; created_at: string; customer_name: string | null }[];
};

export default async function DashboardHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await getOrgContext();
  const { d, locale } = await getI18n();
  const sp = await searchParams;
  const supabase = await createClient();
  const tz = ctx.org.timezone;
  const cur = ctx.org.currency;
  const period = resolvePeriod(tz, sp.period, sp.from, sp.to);
  const canSeeNumbers = ctx.can("orders.view") || ctx.can("reports.view");

  const { data: branches } = await supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order");
  const branch = sp.branch && branches?.some((b) => b.id === sp.branch) ? sp.branch : null;

  const [dashRes, seriesRes, checklist] = await Promise.all([
    canSeeNumbers ? supabase.rpc("org_dashboard", { p_org: ctx.orgId, p_branch: branch as string, p_from: period.from.toISOString(), p_to: period.to.toISOString() }) : Promise.resolve({ data: null }),
    canSeeNumbers ? supabase.rpc("org_sales_series", { p_org: ctx.orgId, p_branch: branch as string, p_from: period.from.toISOString(), p_to: period.to.toISOString(), p_bucket: period.bucket }) : Promise.resolve({ data: null }),
    loadChecklist(ctx.orgId),
  ]);
  const dash = dashRes.data as unknown as Dash | null;
  const series = ((seriesRes.data as unknown as { bucket: string; gross_minor: number; collected_minor: number; orders: number }[]) ?? []).map((p) => ({
    ...p,
    label: period.bucket === "hour" ? p.bucket.slice(11, 16) : period.bucket === "month" ? p.bucket.slice(0, 7) : p.bucket.slice(5, 10),
  }));

  const steps = [
    { done: checklist.branchReady, label: d.onboarding.checklist.branch, href: "/dashboard/branches" },
    { done: checklist.categories > 0, label: d.onboarding.checklist.category, href: "/dashboard/categories" },
    { done: checklist.products > 0, label: d.onboarding.checklist.product, href: "/dashboard/products/new" },
    { done: checklist.branding, label: d.onboarding.checklist.branding, href: "/dashboard/customize" },
    { done: checklist.tables > 0, label: d.onboarding.checklist.qr, href: "/dashboard/qr" },
    { done: checklist.orders > 0, label: d.onboarding.checklist.order, href: `/m/${ctx.org.slug}` },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader
        title={fmt(d.dashboard.welcome, { name: ctx.org.name })}
        description={d.dashboard.overview}
        actions={<PeriodFilter branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))} />}
      />

      {sp.denied && <FormMessage className="mb-4">{d.common.accessDenied}</FormMessage>}

      {doneCount < steps.length && ctx.can("menu.manage") && (
        <Card className="mb-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{d.onboarding.checklistTitle}</CardTitle>
              <span className="text-sm font-semibold text-primary tabular">{doneCount}/{steps.length}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-surface-muted" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={steps.length}>
              <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
            </div>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {steps.map((s) => (
                <li key={s.label}>
                  <Link href={s.href} target={s.href.startsWith("/m/") ? "_blank" : undefined}
                    className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-muted">
                    {s.done ? <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden /> : <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
                    <span className={s.done ? "text-muted-foreground line-through" : ""}>{s.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {dash && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={d.dashboard.salesToday} value={formatMoney(dash.gross_minor, cur, locale)} hint={d.dashboard.grossHint} icon={TrendingUp} />
            <StatCard label={d.dashboard.collected} value={formatMoney(dash.collected_minor, cur, locale)} hint={d.dashboard.collectedHint} icon={Wallet} tone="info" />
            <StatCard label={d.dashboard.ordersToday} value={formatNumber(dash.orders_count, locale)} icon={Receipt} />
            <StatCard label={d.dashboard.avgOrder} value={formatMoney(dash.avg_order_minor, cur, locale)} icon={Banknote} />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {(["new", "accepted", "preparing", "ready", "completed", "cancelled", "rejected"] as const).map((s) => (
              <Link key={s} href={`/dashboard/orders?status=${s}`} className="rounded-xl border border-border bg-surface px-3 py-2.5 hover:bg-surface-muted">
                <Badge variant={statusVariant[s]}>{d.orderStatus[s]}</Badge>
                <p className="mt-1.5 text-xl font-bold tabular">{dash.by_status[s] ?? 0}</p>
              </Link>
            ))}
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>{d.dashboard.salesTrend}</CardTitle></CardHeader>
              <CardContent>
                {series.length > 0 ? <SalesChart data={series} currency={cur} /> : (
                  <EmptyState icon={ShoppingBag} title={d.dashboard.noOrdersYet} description={d.dashboard.noOrdersBody} className="border-0" />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>{d.dashboard.recentOrders}</CardTitle></CardHeader>
              <CardContent className="pt-3">
                {dash.recent_orders.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">{d.dashboard.noOrdersYet}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {dash.recent_orders.map((o) => (
                      <li key={o.id}>
                        <Link href={`/dashboard/orders/${o.id}`} className="flex items-center gap-3 py-2.5 hover:bg-surface-muted/50">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold tabular">#{o.order_number}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {o.order_type === "dine_in" ? fmt(d.orders.table, { t: o.table_label ?? "" }) : d.orders.pickup} · <Clock className="inline size-3" aria-hidden /> {formatTime(o.created_at, locale, tz)}
                            </p>
                          </div>
                          <Badge variant={statusVariant[o.status]}>{d.orderStatus[o.status]}</Badge>
                          <span className="w-20 text-end text-sm font-semibold tabular">{formatMoney(o.total_minor, cur, locale)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <ProductList title={d.dashboard.topProducts} rows={dash.top_products} locale={locale} cur={cur} d={d} />
            <ProductList title={d.dashboard.bottomProducts} rows={dash.bottom_products} locale={locale} cur={cur} d={d} />
            <Card>
              <CardHeader><CardTitle>{d.dashboard.branchPerformance}</CardTitle></CardHeader>
              <CardContent className="pt-3">
                <ul className="space-y-3">
                  {dash.branches.map((b) => {
                    const max = Math.max(...dash.branches.map((x) => x.gross_minor), 1);
                    return (
                      <li key={b.id}>
                        <div className="flex justify-between text-sm"><span className="truncate">{pickText(b.name_ar, b.name_en, locale)}</span><span className="font-semibold tabular">{formatMoney(b.gross_minor, cur, locale)}</span></div>
                        <div className="mt-1 h-2 rounded-full bg-surface-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(b.gross_minor / max) * 100}%` }} /></div>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular">{b.orders_count} {d.nav.orders}</p>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function ProductList({ title, rows, locale, cur, d }: {
  title: string; rows: Dash["top_products"]; locale: "ar" | "en"; cur: string; d: Awaited<ReturnType<typeof getI18n>>["d"];
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="pt-3">
        {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">{d.common.none}</p> : (
          <ol className="space-y-2">
            {rows.map((r, i) => (
              <li key={r.product_id ?? i} className="flex items-center gap-3 text-sm">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-bold">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{pickText(r.name_ar, r.name_en, locale)}</span>
                <span className="text-xs text-muted-foreground tabular">×{r.quantity}</span>
                <span className="w-20 text-end font-semibold tabular">{formatMoney(r.revenue_minor, cur, locale)}</span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

async function loadChecklist(orgId: string) {
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [cats, prods, tables, orders, org, branch] = await Promise.all([
    supabase.from("categories").select("id", head).eq("org_id", orgId).is("deleted_at", null),
    supabase.from("products").select("id", head).eq("org_id", orgId).is("deleted_at", null),
    supabase.from("qr_codes").select("id", head).eq("org_id", orgId).neq("kind", "menu"),
    supabase.from("orders").select("id", head).eq("org_id", orgId),
    supabase.from("organizations").select("logo_path").eq("id", orgId).single(),
    supabase.from("branches").select("address, working_hours").eq("org_id", orgId).is("deleted_at", null).limit(1).maybeSingle(),
  ]);
  return {
    categories: cats.count ?? 0,
    products: prods.count ?? 0,
    tables: tables.count ?? 0,
    orders: orders.count ?? 0,
    branding: Boolean(org.data?.logo_path),
    branchReady: Boolean(branch.data?.address) && Object.keys((branch.data?.working_hours as object) ?? {}).length > 0,
  };
}
