"use client";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  changePlanAction, extendSubscriptionAction, grantTrialAction, issueInvoiceAction, requestSupportAccessAction,
  revokeSupportAccessAction, setDiscountAction, setOrgStatusAction,
} from "@/features/admin/actions";

type Kind = "suspend" | "activate" | "extend" | "plan" | "trial" | "discount" | "invoice" | "access";

export function OrgActions({ orgId, status, isOwner, plans, grants }: {
  orgId: string; status: "active" | "suspended"; isOwner: boolean; plans: { code: string; name: string }[];
  grants: { id: string; reason: string; expires_at: string; revoked_at: string | null; staff_email: string }[];
}) {
  const { d, locale } = useI18n();
  const r = d.admin.restaurants;
  const { pending, run } = useAction();
  const [kind, setKind] = useState<Kind | null>(null);
  const [f, setF] = useState({ reason: "", days: "30", plan: plans[1]?.code ?? "starter", cycle: "monthly" as "monthly" | "yearly", percent: "10", hours: "4" });

  const submit = () => {
    const days = Number(f.days);
    const close = { success: d.common.saved, onSuccess: () => setKind(null) };
    switch (kind) {
      case "suspend": return run(() => setOrgStatusAction(orgId, "suspended", f.reason), close);
      case "activate": return run(() => setOrgStatusAction(orgId, "active", f.reason), close);
      case "extend": return run(() => extendSubscriptionAction(orgId, days, f.reason), close);
      case "plan": return run(() => changePlanAction(orgId, f.plan, f.cycle, f.days ? days : null, f.reason), close);
      case "trial": return run(() => grantTrialAction(orgId, f.plan, days, f.reason), close);
      case "discount": return run(() => setDiscountAction(orgId, Number(f.percent), f.reason), close);
      case "invoice": return run(() => issueInvoiceAction(orgId, f.plan, f.cycle), close);
      case "access": return run(() => requestSupportAccessAction(orgId, Number(f.hours), f.reason), close);
    }
  };
  const titles: Record<Kind, string> = { suspend: r.suspend, activate: r.activate, extend: r.extend, plan: r.changePlan, trial: r.grantTrial, discount: r.discount, invoice: r.issueInvoice, access: r.supportAccess };
  const needsPlan = kind === "plan" || kind === "trial" || kind === "invoice";
  const needsDays = kind === "extend" || kind === "plan" || kind === "trial";

  return (
    <Card className="mt-4">
      <CardHeader><CardTitle>{d.common.actions}</CardTitle></CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {isOwner && (status === "active"
          ? <Button variant="destructive" onClick={() => setKind("suspend")}>{r.suspend}</Button>
          : <Button onClick={() => setKind("activate")}>{r.activate}</Button>)}
        {isOwner && <>
          <Button variant="outline" onClick={() => setKind("extend")}>{r.extend}</Button>
          <Button variant="outline" onClick={() => setKind("plan")}>{r.changePlan}</Button>
          <Button variant="outline" onClick={() => setKind("trial")}>{r.grantTrial}</Button>
          <Button variant="outline" onClick={() => setKind("discount")}>{r.discount}</Button>
          <Button variant="outline" onClick={() => setKind("invoice")}>{r.issueInvoice}</Button>
        </>}
        <Button variant="secondary" onClick={() => setKind("access")}>{r.supportAccess}</Button>
      </CardContent>
      {grants.length > 0 && (
        <CardContent className="border-t border-border pt-4">
          <p className="mb-2 text-sm font-semibold">{r.supportGrants}</p>
          <ul className="space-y-2 text-sm">
            {grants.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-muted p-2">
                <span>{g.reason} — <span dir="ltr">{g.staff_email}</span> — {formatDateTime(g.expires_at, locale)}</span>
                {!g.revoked_at && new Date(g.expires_at) > new Date() && <Button size="sm" variant="ghost" onClick={() => run(() => revokeSupportAccessAction(g.id, orgId))}>{d.staff.revoke}</Button>}
              </li>
            ))}
          </ul>
        </CardContent>
      )}
      <Dialog open={kind !== null} onOpenChange={(o) => !o && setKind(null)}>
        <DialogContent closeLabel={d.common.close}>
          <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <DialogHeader><DialogTitle>{kind && titles[kind]}</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              {needsPlan && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label={r.plan} htmlFor="a-plan"><NativeSelect id="a-plan" value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })}>{plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</NativeSelect></Field>
                  {kind !== "trial" && <Field label={d.subscription.monthly} htmlFor="a-cycle"><NativeSelect id="a-cycle" value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value as "monthly" })}><option value="monthly">{d.subscription.monthly}</option><option value="yearly">{d.subscription.yearly}</option></NativeSelect></Field>}
                </div>
              )}
              {needsDays && <Field label={r.days} htmlFor="a-days"><Input id="a-days" type="number" min={1} max={366} value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} /></Field>}
              {kind === "discount" && <Field label={r.discount} htmlFor="a-pct"><Input id="a-pct" type="number" min={0} max={100} value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} /></Field>}
              {kind === "access" && <Field label={r.hours} htmlFor="a-hours"><Input id="a-hours" type="number" min={1} max={72} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></Field>}
              {kind !== "invoice" && (
                <Field label={kind === "suspend" ? r.suspendReason : d.common.reason} htmlFor="a-reason" required={kind !== "activate"}>
                  <Input id="a-reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} maxLength={300} required={kind !== "activate"} minLength={kind === "access" ? 5 : 3} />
                </Field>
              )}
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setKind(null)}>{d.common.cancel}</Button>
              <Button type="submit" variant={kind === "suspend" ? "destructive" : "default"} loading={pending}>{d.common.confirm}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
