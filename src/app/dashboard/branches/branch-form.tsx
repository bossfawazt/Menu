"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ImageInput } from "@/features/uploads/image-input";
import { deleteBranchAction, saveBranchAction } from "@/features/branches/actions";

type Slot = { open: string; close: string };
type Hours = Record<string, Slot[]>;
export type BranchValues = {
  name_ar: string; name_en: string; address: string; city: string; phone: string; latitude: string; longitude: string;
  image_path: string | null; status: "active" | "inactive"; accepting_orders: boolean; accepts_dine_in: boolean;
  accepts_pickup: boolean; working_hours: Hours; holidays: string[];
};

const DAYS = ["0", "1", "2", "3", "4", "5", "6"] as const;

export function BranchForm({ orgId, branch, canDelete = false }: { orgId: string; branch: (BranchValues & { id: string }) | null; canDelete?: boolean }) {
  const { d } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [v, setV] = useState<BranchValues>(branch ?? {
    name_ar: "", name_en: "", address: "", city: "", phone: "", latitude: "", longitude: "", image_path: null, status: "active",
    accepting_orders: true, accepts_dine_in: true, accepts_pickup: true, working_hours: {}, holidays: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newHoliday, setNewHoliday] = useState("");
  const set = <K extends keyof BranchValues>(k: K, val: BranchValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const always = Object.keys(v.working_hours).length === 0;

  function setDay(day: string, slots: Slot[]) {
    set("working_hours", { ...v.working_hours, [day]: slots });
  }
  function toggleAlways(on: boolean) {
    set("working_hours", on ? {} : Object.fromEntries(DAYS.map((day) => [day, [{ open: "08:00", close: "23:00" }]])));
  }

  function locate() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setV((s) => ({ ...s, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) })),
      () => toast.error(d.common.unknownError),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await saveBranchAction(branch?.id ?? null, v);
          if (!r.ok) setErrors(r.fieldErrors ?? {});
          return r;
        }, { success: d.common.saved, onSuccess: () => router.push("/dashboard/branches") });
      }}
      className="grid gap-4 lg:grid-cols-3"
    >
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={d.common.nameAr} htmlFor="b-name-ar" required error={errors.name_ar ? d.errors.validation : null}>
              <Input id="b-name-ar" value={v.name_ar} onChange={(e) => set("name_ar", e.target.value)} maxLength={80} required />
            </Field>
            <Field label={d.common.nameEn} htmlFor="b-name-en">
              <Input id="b-name-en" dir="ltr" value={v.name_en} onChange={(e) => set("name_en", e.target.value)} maxLength={80} />
            </Field>
            <Field label={d.branches.address} htmlFor="b-address" className="sm:col-span-2">
              <Input id="b-address" value={v.address} onChange={(e) => set("address", e.target.value)} maxLength={300} />
            </Field>
            <Field label={d.common.city} htmlFor="b-city">
              <Input id="b-city" value={v.city} onChange={(e) => set("city", e.target.value)} maxLength={80} />
            </Field>
            <Field label={d.common.phone} htmlFor="b-phone" error={errors.phone ? d.errors.invalid_phone : null}>
              <Input id="b-phone" type="tel" dir="ltr" value={v.phone} onChange={(e) => set("phone", e.target.value)} />
            </Field>
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium">{d.branches.location}</legend>
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                <Input aria-label={d.branches.latitude} placeholder={d.branches.latitude} dir="ltr" inputMode="decimal" value={v.latitude} onChange={(e) => set("latitude", e.target.value)} />
                <Input aria-label={d.branches.longitude} placeholder={d.branches.longitude} dir="ltr" inputMode="decimal" value={v.longitude} onChange={(e) => set("longitude", e.target.value)} />
                <Button type="button" variant="outline" onClick={locate} aria-label={d.branches.useMyLocation} title={d.branches.useMyLocation}><LocateFixed aria-hidden /></Button>
              </div>
              {(errors.latitude || errors.longitude) && <p className="mt-1 text-xs text-danger">{d.errors.validation}</p>}
            </fieldset>
            <div className="sm:col-span-2">
              <ImageInput orgId={orgId} folder="branches" value={v.image_path} onChange={(p) => set("image_path", p)} label={d.branches.image} aspect="wide" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{d.branches.workingHours}</CardTitle>
            <p className="text-xs text-muted-foreground">{d.branches.workingHoursHint}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
              {d.branches.open24}
              <Switch checked={always} onCheckedChange={toggleAlways} />
            </label>
            {!always && (
              <ul className="divide-y divide-border">
                {DAYS.map((day) => {
                  const slots = v.working_hours[day] ?? [];
                  return (
                    <li key={day} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-start">
                      <span className="w-24 shrink-0 pt-2 text-sm font-medium">{d.branches.days[Number(day)]}</span>
                      <div className="flex flex-1 flex-col gap-2">
                        {slots.length === 0 && <span className="pt-2 text-sm text-muted-foreground">{d.branches.closed}</span>}
                        {slots.map((s, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <Input type="time" className="h-10 w-32" value={s.open} aria-label={d.common.from}
                              onChange={(e) => setDay(day, slots.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)))} />
                            <span className="text-muted-foreground">–</span>
                            <Input type="time" className="h-10 w-32" value={s.close} aria-label={d.common.to}
                              onChange={(e) => setDay(day, slots.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)))} />
                            <Button type="button" variant="ghost" size="icon-sm" onClick={() => setDay(day, slots.filter((_, j) => j !== i))} aria-label={d.common.remove}><X aria-hidden /></Button>
                          </div>
                        ))}
                      </div>
                      <Button type="button" variant="ghost" size="sm" disabled={slots.length >= 4} onClick={() => setDay(day, [...slots, { open: "08:00", close: "23:00" }])}>
                        <Plus aria-hidden />{d.branches.addSlot}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{d.branches.holidays}</CardTitle>
            <p className="text-xs text-muted-foreground">{d.branches.holidaysHint}</p>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input type="date" className="h-10 w-48" value={newHoliday} onChange={(e) => setNewHoliday(e.target.value)} aria-label={d.branches.addHoliday} />
              <Button type="button" variant="outline" disabled={!newHoliday || v.holidays.includes(newHoliday)}
                onClick={() => { set("holidays", [...v.holidays, newHoliday].sort()); setNewHoliday(""); }}>
                <Plus aria-hidden />{d.branches.addHoliday}
              </Button>
            </div>
            {v.holidays.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {v.holidays.map((h) => (
                  <li key={h} className="flex items-center gap-1 rounded-full bg-surface-muted ps-3 text-sm tabular" dir="ltr">
                    {h}
                    <button type="button" className="flex size-8 items-center justify-center rounded-full hover:bg-border" onClick={() => set("holidays", v.holidays.filter((x) => x !== h))} aria-label={d.common.remove}>
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-3">
            <Field label={d.common.status} htmlFor="b-status">
              <NativeSelect id="b-status" value={v.status} onChange={(e) => set("status", e.target.value as "active" | "inactive")}>
                <option value="active">{d.common.active}</option>
                <option value="inactive">{d.common.inactive}</option>
              </NativeSelect>
            </Field>
            {([["accepting_orders", d.branches.acceptingOrders], ["accepts_dine_in", d.branches.dineIn], ["accepts_pickup", d.branches.pickup]] as const).map(([k, label]) => (
              <label key={k} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
                {label}
                <Switch checked={v[k]} onCheckedChange={(x) => set(k, x)} />
              </label>
            ))}
          </CardContent>
        </Card>
        <div className="sticky bottom-20 flex gap-2 lg:bottom-4">
          <Button type="button" variant="outline" className="flex-1" onClick={() => router.back()}>{d.common.cancel}</Button>
          <Button type="submit" className="flex-1" loading={pending}>{d.common.save}</Button>
        </div>
        {branch && canDelete && (
          <ConfirmDialog
            trigger={<Button type="button" variant="ghost" className="w-full text-danger"><Trash2 aria-hidden />{d.common.delete}</Button>}
            title={d.common.delete}
            description={d.branches.deleteConfirm}
            onConfirm={async () => { await run(() => deleteBranchAction(branch.id), { success: d.common.saved, onSuccess: () => router.push("/dashboard/branches") }); }}
          />
        )}
      </div>
    </form>
  );
}
