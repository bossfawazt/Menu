"use client";
import { Ban, Check, ChefHat, CircleCheckBig, PackageCheck, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { updateOrderStatusAction } from "./actions";
import type { OrderStatus } from "./status";

/** Primary "next step" button + cancel/reject. Server re-validates every transition. */
export function OrderActions({ id, status, canManage, canUpdate, size = "default", onDone }: {
  id: string; status: OrderStatus; canManage: boolean; canUpdate: boolean; size?: "default" | "sm" | "xl"; onDone?: () => void;
}) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const go = (s: OrderStatus) => run(() => updateOrderStatusAction(id, s), { onSuccess: onDone });
  const primary: { to: OrderStatus; label: string; icon: typeof Check } | null =
    status === "new" ? { to: "accepted", label: d.orders.accept, icon: Check }
    : status === "accepted" ? { to: "preparing", label: d.orders.startPreparing, icon: ChefHat }
    : status === "preparing" ? { to: "ready", label: d.orders.markReady, icon: PackageCheck }
    : status === "ready" ? { to: "completed", label: d.orders.complete, icon: CircleCheckBig }
    : null;
  if (!primary && !canManage) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {primary && canUpdate && (
        <Button size={size} className="flex-1" loading={pending} onClick={() => go(primary.to)}>
          <primary.icon aria-hidden />{primary.label}
        </Button>
      )}
      {canManage && status === "new" && (
        <ConfirmDialog
          trigger={<Button size={size} variant="outline" disabled={pending}><X aria-hidden />{d.orders.reject}</Button>}
          title={d.orders.reject} onConfirm={async () => { await go("rejected"); }}
        />
      )}
      {canManage && ["accepted", "preparing", "ready"].includes(status) && (
        <ConfirmDialog
          trigger={<Button size={size === "xl" ? "default" : size} variant="ghost" disabled={pending} aria-label={d.orders.cancelOrder}><Ban aria-hidden />{size !== "sm" && d.orders.cancelOrder}</Button>}
          title={d.orders.cancelOrder} description={d.orders.cancelConfirm} onConfirm={async () => { await go("cancelled"); }}
        />
      )}
    </div>
  );
}
