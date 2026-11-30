import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { formatDateTime, formatMoney, pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { statusVariant } from "@/features/orders/status";
import { OrderActions } from "@/features/orders/order-actions";
import { PaymentControl } from "./payment-control";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePermission("orders.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data: o } = await supabase.from("orders")
    .select("*, order_items(id, name_ar, name_en, quantity, unit_price_minor, unit_sale_price_minor, modifiers_total_minor, line_total_minor, notes, order_item_modifiers(group_name_ar, group_name_en, option_name_ar, option_name_en, price_minor)), order_status_history(id, from_status, to_status, note, created_at, changed_by)")
    .eq("id", id).eq("org_id", ctx.orgId).maybeSingle();
  if (!o) notFound();
  const tz = ctx.org.timezone;
  const cur = o.currency;
  const history = [...o.order_status_history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <>
      <PageHeader
        title={<span className="tabular">{fmt(d.orders.orderNo, { n: o.order_number })}</span>}
        description={`${o.branch_name ?? ""} · ${o.order_type === "dine_in" ? fmt(d.orders.table, { t: o.table_label ?? "" }) : d.orders.pickup} · ${formatDateTime(o.created_at, locale, tz)}`}
        actions={<Button asChild variant="outline"><Link href="/dashboard/orders"><ArrowRight className="ltr:rotate-180" aria-hidden />{d.common.back}</Link></Button>}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{d.orders.items}</CardTitle>
              <Badge variant={statusVariant[o.status]}>{d.orderStatus[o.status]}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {o.order_items.map((i) => (
                <li key={i.id} className="flex gap-3 py-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted font-bold tabular">{i.quantity}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{pickText(i.name_ar, i.name_en, locale)}</p>
                    {i.order_item_modifiers.map((m, k) => (
                      <p key={k} className="text-xs text-muted-foreground">
                        {pickText(m.group_name_ar, m.group_name_en, locale)}: {pickText(m.option_name_ar, m.option_name_en, locale)}
                        {m.price_minor > 0 && ` (+${formatMoney(m.price_minor, cur, locale)})`}
                      </p>
                    ))}
                    {i.notes && <p className="mt-1 text-xs text-warning-foreground">“{i.notes}”</p>}
                  </div>
                  <span className="font-semibold tabular">{formatMoney(i.line_total_minor, cur, locale)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">{d.orders.subtotal}</dt><dd className="tabular">{formatMoney(o.subtotal_minor, cur, locale)}</dd></div>
              {o.discount_minor > 0 && <div className="flex justify-between text-primary"><dt>{d.orders.discount}</dt><dd className="tabular">−{formatMoney(o.discount_minor, cur, locale)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">{fmt(d.orders.tax, { rate: o.tax_rate_bps / 100 })}{o.prices_include_tax ? ` — ${d.orders.taxIncluded}` : ""}</dt><dd className="tabular">{formatMoney(o.tax_minor, cur, locale)}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>{d.common.total}</dt><dd className="tabular">{formatMoney(o.total_minor, cur, locale)}</dd></div>
            </dl>
            {o.notes && <p className="mt-3 rounded-lg bg-warning-soft p-3 text-sm text-warning-foreground"><b>{d.orders.noteFromCustomer}:</b> {o.notes}</p>}
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3">
              <OrderActions id={o.id} status={o.status} canManage={ctx.can("orders.manage")} canUpdate={ctx.can("orders.update_status")} />
              <PaymentControl id={o.id} status={o.payment_status} method={o.payment_method} canManage={ctx.can("orders.manage")} />
            </CardContent>
          </Card>
          {(o.customer_name || o.customer_phone) && (
            <Card>
              <CardHeader><CardTitle>{d.orders.customer}</CardTitle></CardHeader>
              <CardContent className="text-sm">
                {o.customer_name && <p>{o.customer_name}</p>}
                {o.customer_phone && <a href={`tel:${o.customer_phone}`} className="text-primary" dir="ltr">{o.customer_phone}</a>}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>{d.orders.history}</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-3 border-s border-border ps-4">
                {history.map((h) => (
                  <li key={h.id} className="text-sm">
                    <span className="absolute -start-1.5 mt-1.5 size-3 rounded-full bg-primary" aria-hidden />
                    <p className="font-semibold">{d.orderStatus[h.to_status]}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(h.created_at, locale, tz)}</p>
                    {h.note && <p className="text-xs">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
