"use client";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { updateOrderPaymentAction } from "@/features/orders/actions";

export function PaymentControl({ id, status, method, canManage }: { id: string; status: "unpaid" | "paid" | "refunded"; method: string; canManage: boolean }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const [m, setM] = useState<"cash" | "card" | "other">(method === "card" || method === "other" ? method : "cash");
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{d.orders.payment}</span>
        <Badge variant={status === "paid" ? "default" : "neutral"}>{d.paymentStatus[status]} · {d.paymentMethod[method as keyof typeof d.paymentMethod] ?? method}</Badge>
      </div>
      {canManage && (
        <div className="flex gap-2">
          {status !== "paid" && (
            <NativeSelect className="h-11 w-auto" value={m} onChange={(e) => setM(e.target.value as typeof m)} aria-label={d.admin.payments.method}>
              <option value="cash">{d.paymentMethod.cash}</option>
              <option value="card">{d.paymentMethod.card}</option>
              <option value="other">{d.paymentMethod.other}</option>
            </NativeSelect>
          )}
          <Button variant={status === "paid" ? "outline" : "secondary"} className="flex-1" loading={pending}
            onClick={() => run(() => updateOrderPaymentAction(id, status === "paid" ? "unpaid" : "paid", m), { success: d.common.saved })}>
            {status === "paid" ? d.orders.markUnpaid : d.orders.markPaid}
          </Button>
        </div>
      )}
    </div>
  );
}
