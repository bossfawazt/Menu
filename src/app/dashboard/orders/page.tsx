import Link from "next/link";
import { Receipt } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { formatDateTime, formatMoney, pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { statusVariant } from "@/features/orders/status";
import { OrdersBoard } from "./orders-board";
import { HistoryFilters } from "./history-filters";

export const metadata = { title: "الطلبات" };
const PAGE = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requirePermission("orders.view");
  const { d, locale } = await getI18n();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: branches } = await supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order");
  const branchList = (branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }));
  const tab = sp.tab === "history" || sp.status ? "history" : "live";

  const tabs = (
    <div className="inline-flex rounded-lg bg-surface-muted p-1">
      <Link href="/dashboard/orders" className={`h-9 rounded-md px-4 text-sm font-medium leading-9 ${tab === "live" ? "bg-surface shadow-sm" : "text-muted-foreground"}`}>{d.orders.filters.active}</Link>
      <Link href="/dashboard/orders?tab=history" className={`h-9 rounded-md px-4 text-sm font-medium leading-9 ${tab === "history" ? "bg-surface shadow-sm" : "text-muted-foreground"}`}>{d.orders.filters.all}</Link>
    </div>
  );

  if (tab === "live") {
    return (
      <>
        <PageHeader title={d.orders.title} description={d.orders.subtitle} actions={tabs} />
        <OrdersBoard orgId={ctx.orgId} branches={branchList} currency={ctx.org.currency} timezone={ctx.org.timezone}
          canManage={ctx.can("orders.manage")} canUpdate={ctx.can("orders.update_status")} />
      </>
    );
  }

  const page = Math.max(1, Number(sp.page) || 1);
  let q = supabase.from("orders")
    .select("id, order_number, status, payment_status, order_type, table_label, branch_name, customer_name, total_minor, created_at", { count: "exact" })
    .eq("org_id", ctx.orgId).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.status === "cancelled") q = q.in("status", ["cancelled", "rejected"]);
  else if (sp.status && ["new", "accepted", "preparing", "ready", "completed", "rejected"].includes(sp.status)) q = q.eq("status", sp.status as "new");
  if (sp.branch) q = q.eq("branch_id", sp.branch);
  if (sp.q && /^\d{1,9}$/.test(sp.q)) q = q.eq("order_number", Number(sp.q));
  const { data: orders, count } = await q;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const link = (p: number) => `/dashboard/orders?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)) as Record<string, string>, tab: "history", page: String(p) })}`;

  return (
    <>
      <PageHeader title={d.orders.title} description={d.orders.subtitle} actions={tabs} />
      <HistoryFilters branches={branchList} />
      {!orders?.length ? <EmptyState icon={Receipt} title={d.orders.empty} description={d.orders.emptyBody} /> : (
        <Card className="overflow-hidden">
          <Table>
            <THead><TR><TH>#</TH><TH>{d.common.date}</TH><TH>{d.common.branch}</TH><TH>{d.common.status}</TH><TH>{d.orders.payment}</TH><TH className="text-end">{d.common.total}</TH></TR></THead>
            <TBody>
              {orders.map((o) => (
                <TR key={o.id}>
                  <TD><Link href={`/dashboard/orders/${o.id}`} className="font-semibold text-primary tabular">#{o.order_number}</Link></TD>
                  <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(o.created_at, locale, ctx.org.timezone)}</TD>
                  <TD className="whitespace-nowrap">{o.branch_name} · {o.order_type === "dine_in" ? o.table_label : d.orders.pickup}</TD>
                  <TD><Badge variant={statusVariant[o.status]}>{d.orderStatus[o.status]}</Badge></TD>
                  <TD><Badge variant={o.payment_status === "paid" ? "default" : "neutral"}>{d.paymentStatus[o.payment_status]}</Badge></TD>
                  <TD className="text-end font-semibold tabular">{formatMoney(o.total_minor, ctx.org.currency, locale)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
            <span className="text-muted-foreground">{d.common.page} {page} {d.common.of} {pages}</span>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm" aria-disabled={page <= 1} className={page <= 1 ? "pointer-events-none opacity-50" : ""}><Link href={link(page - 1)}>{d.common.previous}</Link></Button>
              <Button asChild variant="outline" size="sm" aria-disabled={page >= pages} className={page >= pages ? "pointer-events-none opacity-50" : ""}><Link href={link(page + 1)}>{d.common.next}</Link></Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
