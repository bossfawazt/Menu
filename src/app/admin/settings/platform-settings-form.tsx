"use client";
import { useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { runLifecycleAction, savePlatformSettingAction } from "@/features/admin/actions";

function KVForm({ title, settingKey, fields, initial, readOnly }: { title: string; settingKey: "billing.bank_transfer" | "support.contact"; fields: string[]; initial: Record<string, string>; readOnly: boolean }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(fields.map((f) => [f, initial[f] ?? ""])));
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => savePlatformSettingAction(settingKey, v), { success: d.common.saved }); }}>
          {fields.map((f) => (
            <Field key={f} label={f} htmlFor={`${settingKey}-${f}`}>
              <Input id={`${settingKey}-${f}`} value={v[f]} disabled={readOnly} dir={/iban|email|whatsapp/.test(f) ? "ltr" : undefined} onChange={(e) => setV({ ...v, [f]: e.target.value })} />
            </Field>
          ))}
          {!readOnly && <div className="sm:col-span-2"><Button type="submit" loading={pending}>{d.common.save}</Button></div>}
        </form>
      </CardContent>
    </Card>
  );
}

export function PlatformSettingsForm({ bank, contact, readOnly }: { bank: Record<string, string>; contact: Record<string, string>; readOnly: boolean }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  return (
    <div className="space-y-4">
      <KVForm title={d.admin.settings.bank} settingKey="billing.bank_transfer" fields={["bank_name", "account_name", "iban", "instructions_ar", "instructions_en"]} initial={bank} readOnly={readOnly} />
      <KVForm title={d.admin.settings.contact} settingKey="support.contact" fields={["email", "whatsapp", "hours_ar", "hours_en"]} initial={contact} readOnly={readOnly} />
      {!readOnly && (
        <Button variant="outline" loading={pending} onClick={() => run(async () => {
          const r = await runLifecycleAction();
          if (r.ok) toast.success(fmt(d.admin.settings.lifecycleDone, { n: r.data.n }));
          return r;
        })}>{d.admin.settings.runLifecycle}</Button>
      )}
    </div>
  );
}
