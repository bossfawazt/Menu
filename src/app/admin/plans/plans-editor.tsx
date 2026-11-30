"use client";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { savePlanAction } from "@/features/admin/actions";

const FEATURES = ["basic_customization", "online_orders", "basic_reports", "staff_management", "kds", "advanced_reports", "advanced_customization", "branch_reports", "advanced_permissions", "remove_branding"] as const;
type P = { id?: string; code: string; name_ar: string; name_en: string; description_ar: string; description_en: string; price_monthly: string; price_yearly: string;
  max_branches: string; max_products: string; max_staff: string; trial_days: string; is_active: boolean; is_public: boolean; sort_order: string; is_default_free?: boolean; features: string[] };

export function PlansEditor({ plans, readOnly }: { plans: P[]; readOnly: boolean }) {
  const { d } = useI18n();
  const [edit, setEdit] = useState<P | null>(null);
  const blank: P = { code: "", name_ar: "", name_en: "", description_ar: "", description_en: "", price_monthly: "0", price_yearly: "0", max_branches: "1", max_products: "", max_staff: "", trial_days: "14", is_active: true, is_public: true, sort_order: String(plans.length + 1), features: [] };
  return (
    <>
      {!readOnly && <div className="mb-3 flex justify-end"><Button onClick={() => setEdit(blank)}><Plus aria-hidden />{d.admin.plans.add}</Button></div>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => (
          <Card key={p.code}><CardContent className="space-y-2">
            <div className="flex items-start justify-between">
              <div><p className="font-bold">{p.name_ar} / {p.name_en}</p><p className="font-mono text-xs text-muted-foreground">{p.code}</p></div>
              {!readOnly && <Button variant="ghost" size="icon-sm" onClick={() => setEdit(p)} aria-label={d.common.edit}><Pencil aria-hidden /></Button>}
            </div>
            <p className="text-lg font-bold tabular">{p.price_monthly} / {p.price_yearly} {d.common.currency}</p>
            <div className="flex flex-wrap gap-1">{!p.is_active && <Badge variant="danger">{d.common.inactive}</Badge>}{!p.is_public && <Badge variant="neutral">private</Badge>}{p.is_default_free && <Badge>default free</Badge>}</div>
            <p className="text-xs text-muted-foreground">{d.admin.plans.maxBranches}: {p.max_branches || "∞"} · {d.admin.plans.maxProducts}: {p.max_products || "∞"} · {d.admin.plans.maxStaff}: {p.max_staff || "∞"} · {d.admin.plans.trialDays}: {p.trial_days}</p>
            <div className="flex flex-wrap gap-1">{p.features.map((f) => <Badge key={f} variant="neutral">{d.subscription.features[f as keyof typeof d.subscription.features] ?? f}</Badge>)}</div>
          </CardContent></Card>
        ))}
      </div>
      {edit && <PlanDialog plan={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function PlanDialog({ plan, onClose }: { plan: P; onClose: () => void }) {
  const { d } = useI18n();
  const a = d.admin.plans;
  const { pending, run } = useAction();
  const [v, setV] = useState(plan);
  const text = (k: keyof P, label: string, ltr = false) => (
    <Field label={label} htmlFor={`pl-${k}`}><Input id={`pl-${k}`} dir={ltr ? "ltr" : undefined} value={String(v[k] ?? "")} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl" closeLabel={d.common.close}>
        <form onSubmit={(e) => { e.preventDefault(); run(() => savePlanAction(plan.id ?? null, v), { success: d.common.saved, onSuccess: onClose }); }}>
          <DialogHeader><DialogTitle>{plan.id ? d.common.edit : a.add}</DialogTitle></DialogHeader>
          <DialogBody className="grid gap-3 sm:grid-cols-2">
            {text("code", a.code, true)}{text("sort_order", "Sort", true)}
            {text("name_ar", d.common.nameAr)}{text("name_en", d.common.nameEn, true)}
            {text("price_monthly", a.priceMonthly, true)}{text("price_yearly", a.priceYearly, true)}
            {text("max_branches", a.maxBranches, true)}{text("max_products", a.maxProducts, true)}
            {text("max_staff", a.maxStaff, true)}{text("trial_days", a.trialDays, true)}
            <p className="text-xs text-muted-foreground sm:col-span-2">{a.emptyIsUnlimited}</p>
            <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">{d.common.active}<Switch checked={v.is_active} onCheckedChange={(x) => setV({ ...v, is_active: x })} /></label>
            <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">{a.isPublic}<Switch checked={v.is_public} onCheckedChange={(x) => setV({ ...v, is_public: x })} /></label>
            <fieldset className="sm:col-span-2"><legend className="mb-1 text-sm font-semibold">{a.features}</legend>
              <div className="grid gap-1 sm:grid-cols-2">{FEATURES.map((f) => (
                <label key={f} className="flex items-center gap-2 text-sm"><Checkbox checked={v.features.includes(f)} onCheckedChange={(c) => setV({ ...v, features: c ? [...v.features, f] : v.features.filter((x) => x !== f) })} />{d.subscription.features[f]}</label>
              ))}</div>
            </fieldset>
          </DialogBody>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>{d.common.cancel}</Button><Button type="submit" loading={pending}>{d.common.save}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
