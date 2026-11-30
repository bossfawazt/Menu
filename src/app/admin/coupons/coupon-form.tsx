"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { saveCouponAction, toggleCouponAction } from "@/features/admin/actions";

export function CouponForm({ plans }: { plans: string[] }) {
  const { d } = useI18n();
  const c = d.admin.coupons;
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ code: "", percent_off: "10", max_redemptions: "", valid_until: "", plan_codes: [] as string[] });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus aria-hidden />{c.add}</Button></DialogTrigger>
      <DialogContent closeLabel={d.common.close}>
        <form onSubmit={(e) => { e.preventDefault(); run(() => saveCouponAction(v), { success: d.common.saved, onSuccess: () => setOpen(false) }); }}>
          <DialogHeader><DialogTitle>{c.add}</DialogTitle></DialogHeader>
          <DialogBody className="grid gap-3 sm:grid-cols-2">
            <Field label={c.code} htmlFor="c-code" required><Input id="c-code" dir="ltr" value={v.code} onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} required /></Field>
            <Field label={c.percentOff} htmlFor="c-pct"><Input id="c-pct" type="number" min={1} max={100} value={v.percent_off} onChange={(e) => setV({ ...v, percent_off: e.target.value })} /></Field>
            <Field label={c.maxRedemptions} htmlFor="c-max"><Input id="c-max" type="number" min={1} value={v.max_redemptions} onChange={(e) => setV({ ...v, max_redemptions: e.target.value })} /></Field>
            <Field label={c.validUntil} htmlFor="c-until"><Input id="c-until" type="date" value={v.valid_until} onChange={(e) => setV({ ...v, valid_until: e.target.value })} /></Field>
            <fieldset className="sm:col-span-2"><legend className="mb-1 text-sm font-medium">{d.admin.restaurants.plan}</legend>
              <div className="flex flex-wrap gap-3">{plans.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm"><Checkbox checked={v.plan_codes.includes(p)} onCheckedChange={(x) => setV({ ...v, plan_codes: x ? [...v.plan_codes, p] : v.plan_codes.filter((y) => y !== p) })} />{p}</label>
              ))}</div>
            </fieldset>
          </DialogBody>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>{d.common.cancel}</Button><Button type="submit" loading={pending}>{d.common.save}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  const { run } = useAction();
  return <Switch checked={active} onCheckedChange={(v) => run(() => toggleCouponAction(id, v))} aria-label="active" />;
}
