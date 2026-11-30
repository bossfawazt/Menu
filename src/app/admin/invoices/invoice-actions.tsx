"use client";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { recordPaymentAction, voidInvoiceAction } from "@/features/admin/actions";

export function InvoiceActions({ id, number }: { id: string; number: string }) {
  const { d } = useI18n();
  const p = d.admin.payments;
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ method: "bank_transfer", reference: "", notes: "" });
  return (
    <div className="flex gap-1">
      <Button size="sm" onClick={() => setOpen(true)}>{p.record}</Button>
      <ConfirmDialog trigger={<Button size="sm" variant="ghost">{d.admin.invoices.voidAction}</Button>} title={d.admin.invoices.voidAction} description={number}
        onConfirm={async () => { await run(() => voidInvoiceAction(id), { success: d.common.saved }); }} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={d.common.close}>
          <form onSubmit={(e) => { e.preventDefault(); run(() => recordPaymentAction(id, v.method, v.reference, v.notes), { success: d.common.saved, onSuccess: () => setOpen(false) }); }}>
            <DialogHeader><DialogTitle>{p.record} — <span dir="ltr">{number}</span></DialogTitle></DialogHeader>
            <DialogBody className="space-y-3">
              <Field label={p.method} htmlFor="pm"><NativeSelect id="pm" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })}>{Object.entries(p.methods).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
              <Field label={p.reference} htmlFor="pr" required><Input id="pr" dir="ltr" value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} required minLength={3} /></Field>
              <Field label={d.common.notes} htmlFor="pn"><Input id="pn" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>{d.common.cancel}</Button><Button type="submit" loading={pending}>{d.common.confirm}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
