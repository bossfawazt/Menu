"use client";
import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { saveSettingsAction, updateProfileAction, type SettingsInput } from "@/features/settings/actions";

type V = Omit<SettingsInput, "tax_rate"> & { tax_rate: string };

export function SettingsForm({ initial }: { initial: V }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const [v, setV] = useState<V>(initial);
  const set = <K extends keyof V>(k: K, val: V[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveSettingsAction(v), { success: d.common.saved }); }}>
      <Card>
        <CardHeader><CardTitle>{d.settings.profile}</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label={d.settings.name} htmlFor="s-name" required><Input id="s-name" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required /></Field>
          <Field label={d.onboarding.businessType} htmlFor="s-type">
            <NativeSelect id="s-type" value={v.business_type} onChange={(e) => set("business_type", e.target.value as V["business_type"])}>
              {Object.entries(d.businessTypes).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field label={d.common.city} htmlFor="s-city"><Input id="s-city" value={v.city} onChange={(e) => set("city", e.target.value)} maxLength={80} /></Field>
          <Field label={d.common.phone} htmlFor="s-phone"><Input id="s-phone" type="tel" dir="ltr" value={v.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label={d.settings.timezone} htmlFor="s-tz">
            <NativeSelect id="s-tz" value={v.timezone} onChange={(e) => set("timezone", e.target.value as V["timezone"])} dir="ltr">
              {["Asia/Riyadh", "Asia/Dubai", "Asia/Kuwait", "Asia/Qatar", "Asia/Bahrain", "Asia/Muscat"].map((z) => <option key={z} value={z}>{z}</option>)}
            </NativeSelect>
          </Field>
          <Field label={d.settings.defaultLocale} htmlFor="s-locale">
            <NativeSelect id="s-locale" value={v.default_locale} onChange={(e) => set("default_locale", e.target.value as "ar" | "en")}>
              <option value="ar">العربية</option><option value="en">English</option>
            </NativeSelect>
          </Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{d.settings.tax}</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label={d.settings.taxRate} htmlFor="s-tax"><Input id="s-tax" inputMode="decimal" dir="ltr" value={v.tax_rate} onChange={(e) => set("tax_rate", e.target.value)} /></Field>
          <Field label={d.settings.taxNumber} htmlFor="s-vat"><Input id="s-vat" dir="ltr" value={v.tax_number} onChange={(e) => set("tax_number", e.target.value)} maxLength={30} /></Field>
          <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm sm:col-span-2">{d.settings.pricesIncludeTax}<Switch checked={v.prices_include_tax} onCheckedChange={(x) => set("prices_include_tax", x)} /></label>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{d.settings.ordering}</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {([["require_customer_name", d.settings.requireName], ["require_customer_phone", d.settings.requirePhone], ["allow_order_notes", d.settings.allowNotes]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">{l}<Switch checked={v[k]} onCheckedChange={(x) => set(k, x)} /></label>
          ))}
        </CardContent>
      </Card>
      <Button type="submit" loading={pending}>{d.common.save}</Button>
    </form>
  );
}

export function ProfileForm({ initial }: { initial: { full_name: string; phone: string } }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const [v, setV] = useState(initial);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => updateProfileAction(v), { success: d.common.saved }); }}>
      <Field label={d.auth.fullName} htmlFor="p-name"><Input id="p-name" value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} /></Field>
      <Field label={d.common.phone} htmlFor="p-phone"><Input id="p-phone" dir="ltr" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
      <Button type="submit" variant="outline" size="sm" loading={pending}>{d.common.save}</Button>
    </form>
  );
}

export function CopyLink({ url }: { url: string }) {
  const { d } = useI18n();
  return (
    <div className="flex gap-2">
      <Input readOnly value={url} dir="ltr" className="text-xs" aria-label={d.settings.menuUrl} />
      <Button type="button" variant="outline" size="icon" aria-label={d.common.copy} onClick={async () => { await navigator.clipboard.writeText(url); toast.success(d.common.copied); }}><Copy aria-hidden /></Button>
    </div>
  );
}
