"use client";
import { useState } from "react";
import { Check } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { requestPlanAction, setCancelAction } from "@/features/billing/actions";

type Plan = { code: string; name_ar: string; name_en: string; price_monthly_minor: number; price_yearly_minor: number; max_branches: number | null; max_products: number | null; max_staff: number | null; trial_days: number; is_default_free: boolean; features: string[] };

export function PlanPicker({ plans, currentPlanCode, trialAvailable }: { plans: Plan[]; currentPlanCode: string; trialAvailable: boolean }) {
  const { d, locale } = useI18n();
  const { pending, run } = useAction();
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [coupon, setCoupon] = useState("");
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg bg-surface-muted p-1">
          {(["monthly", "yearly"] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCycle(c)} aria-pressed={cycle === c}
              className={cn("h-9 rounded-md px-4 text-sm font-medium", cycle === c ? "bg-surface shadow-sm" : "text-muted-foreground")}>{d.subscription[c]}</button>
          ))}
        </div>
        <Input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder={d.subscription.coupon} className="h-10 w-44" aria-label={d.subscription.coupon} dir="ltr" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => {
          const current = p.code === currentPlanCode;
          const price = cycle === "yearly" ? p.price_yearly_minor : p.price_monthly_minor;
          const canTrial = trialAvailable && p.trial_days > 0 && currentPlanCode === "free";
          return (
            <Card key={p.code} className={cn(current && "border-primary ring-2 ring-primary/20")}>
              <CardContent className="flex h-full flex-col gap-3">
                <div>
                  <p className="font-bold">{locale === "en" ? p.name_en : p.name_ar}</p>
                  <p className="mt-1 text-2xl font-extrabold tabular">{formatMoney(price, "SAR", locale)}<span className="text-xs font-normal text-muted-foreground"> {cycle === "yearly" ? d.subscription.perYear : d.subscription.perMonth}</span></p>
                </div>
                <ul className="flex-1 space-y-1 text-sm">
                  <li>{d.subscription.limits.branches}: <b>{p.max_branches ?? d.common.unlimited}</b></li>
                  <li>{d.subscription.limits.products}: <b>{p.max_products ?? d.common.unlimited}</b></li>
                  {p.features.map((f) => <li key={f} className="flex gap-1.5"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{d.subscription.features[f as keyof typeof d.subscription.features] ?? f}</li>)}
                </ul>
                {current ? <Button variant="secondary" disabled>{d.subscription.current}</Button> : (
                  <div className="flex flex-col gap-2">
                    {canTrial && (
                      <Button loading={pending} onClick={() => run(() => requestPlanAction({ plan_code: p.code, cycle, trial: true }), { success: d.subscription.trialStarted })}>{d.subscription.startTrial}</Button>
                    )}
                    <ConfirmDialog
                      destructive={false}
                      trigger={<Button variant={canTrial ? "outline" : "default"} disabled={pending}>{d.subscription.choose}</Button>}
                      title={locale === "en" ? p.name_en : p.name_ar}
                      description={p.is_default_free ? d.subscription.cancelConfirm : d.subscription.payInstructions}
                      onConfirm={async () => {
                        await run(() => requestPlanAction({ plan_code: p.code, cycle, coupon: coupon || undefined }), { success: p.is_default_free ? d.subscription.downgradeScheduled : d.subscription.invoiceIssued });
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function CancelToggle({ cancel }: { cancel: boolean }) {
  const { d } = useI18n();
  const { run } = useAction();
  return cancel ? (
    <Button variant="outline" onClick={() => run(() => setCancelAction(false), { success: d.common.saved })}>{d.subscription.resume}</Button>
  ) : (
    <ConfirmDialog trigger={<Button variant="ghost" className="text-danger">{d.subscription.cancel}</Button>} title={d.subscription.cancel} description={d.subscription.cancelConfirm}
      onConfirm={async () => { await run(() => setCancelAction(true), { success: d.subscription.cancelScheduled }); }} />
  );
}
