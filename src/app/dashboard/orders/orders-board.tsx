"use client";
import Link from "next/link";
import { useState } from "react";
import { Receipt, Wifi, WifiOff } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatMoney, formatTime, pickText } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { useLiveOrders } from "@/features/orders/use-live-orders";
import { OrderActions } from "@/features/orders/order-actions";
import { Elapsed } from "@/features/orders/elapsed";
import { activeStatuses, statusVariant } from "@/features/orders/status";

export function OrdersBoard({ orgId, branches, currency, timezone, canManage, canUpdate }: {
  orgId: string; branches: { id: string; name: string }[]; currency: string; timezone: string; canManage: boolean; canUpdate: boolean;
}) {
  const { d, locale } = useI18n();
  const [branch, setBranch] = useState("");
  const { orders, connected, loading, resync } = useLiveOrders({ orgId, statuses: activeStatuses, branchId: branch || null });

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${connected ? "bg-primary-soft text-primary-soft-foreground" : "bg-warning-soft text-warning-foreground"}`} role="status">
          {connected ? <Wifi className="size-3.5" aria-hidden /> : <WifiOff className="size-3.5" aria-hidden />}
          {connected ? d.orders.live : d.orders.reconnecting}
        </span>
        {branches.length > 1 && (
          <NativeSelect className="h-9 w-auto" value={branch} onChange={(e) => setBranch(e.target.value)} aria-label={d.common.branch}>
            <option value="">{d.common.allBranches}</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </NativeSelect>
        )}
      </div>
      {loading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}</div>
      ) : orders.length === 0 ? (
        <EmptyState icon={Receipt} title={d.orders.empty} description={d.orders.emptyBody} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[...orders].reverse().map((o) => (
            <Card key={o.id} className={o.status === "new" ? "border-info ring-2 ring-info/20" : ""}>
              <div className="flex items-start justify-between gap-2 p-4 pb-2">
                <div>
                  <Link href={`/dashboard/orders/${o.id}`} className="text-lg font-bold tabular hover:text-primary">#{o.order_number}</Link>
                  <p className="text-xs text-muted-foreground">
                    {o.order_type === "dine_in" ? fmt(d.orders.table, { t: o.table_label ?? "" }) : d.orders.pickup} · {o.branch_name} · {formatTime(o.created_at, locale, timezone)}
                  </p>
                  {o.customer_name && <p className="text-xs text-muted-foreground">{o.customer_name}</p>}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant={statusVariant[o.status]}>{d.orderStatus[o.status]}</Badge>
                  <Elapsed since={o.created_at} />
                </div>
              </div>
              <ul className="space-y-1 px-4 text-sm">
                {o.order_items.map((i) => (
                  <li key={i.id}>
                    <span className="font-semibold tabular">{i.quantity}×</span> {pickText(i.name_ar, i.name_en, locale)}
                    {i.order_item_modifiers.length > 0 && <span className="block ps-5 text-xs text-muted-foreground">{i.order_item_modifiers.map((m) => pickText(m.option_name_ar, m.option_name_en, locale)).join("، ")}</span>}
                    {i.notes && <span className="block ps-5 text-xs text-warning-foreground">“{i.notes}”</span>}
                  </li>
                ))}
              </ul>
              {o.notes && <p className="mx-4 mt-2 rounded-lg bg-warning-soft px-2 py-1.5 text-xs text-warning-foreground">{o.notes}</p>}
              <div className="mt-3 flex items-center justify-between border-t border-border px-4 py-2 text-sm">
                <Badge variant={o.payment_status === "paid" ? "default" : "neutral"}>{d.paymentStatus[o.payment_status]}</Badge>
                <span className="font-bold tabular">{formatMoney(o.total_minor, currency, locale)}</span>
              </div>
              <div className="px-4 pb-4"><OrderActions id={o.id} status={o.status} canManage={canManage} canUpdate={canUpdate} onDone={resync} /></div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
