"use client";
import { useState } from "react";
import { useFieldArray, useForm, Controller } from "react-hook-form";
import { Pencil, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatMoney, fromMinor } from "@/lib/format";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { deleteModifierGroupAction, saveModifierGroupAction } from "@/features/menu/actions";

type Option = { id: string; name_ar: string; name_en: string | null; price_minor: number; is_default: boolean; is_available: boolean };
type Group = { id: string; name_ar: string; name_en: string | null; selection_type: "single" | "multiple"; min_select: number; max_select: number; options: Option[]; linked: number };

export function ModifiersManager({ groups, currency }: { groups: Group[]; currency: string }) {
  const { d, locale } = useI18n();
  const [editing, setEditing] = useState<Group | "new" | null>(null);
  const { run } = useAction();
  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEditing("new")}><Plus aria-hidden />{d.modifiers.addGroup}</Button>
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={SlidersHorizontal} title={d.modifiers.empty} description={d.modifiers.emptyBody}
          action={<Button onClick={() => setEditing("new")}><Plus aria-hidden />{d.modifiers.addGroup}</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {groups.map((g) => (
            <Card key={g.id}>
              <CardContent>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold">{locale === "en" && g.name_en ? g.name_en : g.name_ar}</h3>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge variant={g.min_select > 0 ? "warning" : "neutral"}>{g.min_select > 0 ? d.common.required : d.common.optional}</Badge>
                      <Badge variant="neutral">{g.selection_type === "single" ? d.modifiers.single : `${d.modifiers.multiple} (${g.min_select}–${g.max_select})`}</Badge>
                      <Badge variant="info">{fmt(d.modifiers.linkedProducts, { n: g.linked })}</Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon-sm" onClick={() => setEditing(g)} aria-label={d.common.edit}><Pencil aria-hidden /></Button>
                  <ConfirmDialog
                    trigger={<Button variant="ghost" size="icon-sm" aria-label={d.common.delete}><Trash2 aria-hidden /></Button>}
                    title={d.common.delete} description={d.modifiers.deleteConfirm}
                    onConfirm={async () => { await run(() => deleteModifierGroupAction(g.id), { success: d.common.saved }); }}
                  />
                </div>
                <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
                  {g.options.map((o) => (
                    <li key={o.id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className={o.is_available ? "" : "text-muted-foreground line-through"}>
                        {locale === "en" && o.name_en ? o.name_en : o.name_ar}
                        {o.is_default && <Badge variant="neutral" className="ms-2">{d.modifiers.isDefault}</Badge>}
                      </span>
                      <span className="tabular text-muted-foreground">{o.price_minor === 0 ? d.modifiers.free : `+${formatMoney(o.price_minor, currency, locale)}`}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {editing && <GroupDialog group={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

type FormValues = {
  name_ar: string; name_en: string; selection_type: "single" | "multiple"; min_select: number; max_select: number;
  options: { id?: string; name_ar: string; name_en: string; price: string; is_default: boolean; is_available: boolean }[];
};

function GroupDialog({ group, onClose }: { group: Group | null; onClose: () => void }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<FormValues>({
    defaultValues: group
      ? { name_ar: group.name_ar, name_en: group.name_en ?? "", selection_type: group.selection_type, min_select: group.min_select, max_select: group.max_select,
          options: group.options.map((o) => ({ id: o.id, name_ar: o.name_ar, name_en: o.name_en ?? "", price: fromMinor(o.price_minor), is_default: o.is_default, is_available: o.is_available })) }
      : { name_ar: "", name_en: "", selection_type: "single", min_select: 1, max_select: 1, options: [{ name_ar: "", name_en: "", price: "0", is_default: true, is_available: true }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "options" });
  const type = watch("selection_type");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl" closeLabel={d.common.close}>
        <form onSubmit={handleSubmit((v) => run(() => saveModifierGroupAction(group?.id ?? null, v), { success: d.common.saved, onSuccess: onClose }))} noValidate>
          <DialogHeader><DialogTitle>{group ? d.modifiers.editGroup : d.modifiers.addGroup}</DialogTitle></DialogHeader>
          <DialogBody className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={d.common.nameAr} htmlFor="g-name-ar" required error={errors.name_ar ? d.errors.validation : null}>
                <Input id="g-name-ar" {...register("name_ar", { required: true, maxLength: 80 })} placeholder="الحجم" />
              </Field>
              <Field label={d.common.nameEn} htmlFor="g-name-en">
                <Input id="g-name-en" dir="ltr" {...register("name_en", { maxLength: 80 })} placeholder="Size" />
              </Field>
              <Field label={d.modifiers.selectionType} htmlFor="g-type">
                <NativeSelect id="g-type" {...register("selection_type")}>
                  <option value="single">{d.modifiers.single}</option>
                  <option value="multiple">{d.modifiers.multiple}</option>
                </NativeSelect>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={d.modifiers.minSelect} htmlFor="g-min">
                  <Input id="g-min" type="number" min={0} max={type === "single" ? 1 : 50} {...register("min_select", { valueAsNumber: true })} />
                </Field>
                <Field label={d.modifiers.maxSelect} htmlFor="g-max">
                  <Input id="g-max" type="number" min={1} max={50} disabled={type === "single"} {...register("max_select", { valueAsNumber: true })} />
                </Field>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{d.modifiers.requiredHint}</p>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{d.modifiers.options}</legend>
              <div className="space-y-2">
                {fields.map((f, i) => (
                  <div key={f.id} className="grid grid-cols-[1fr_1fr_6rem_auto] items-center gap-2 rounded-lg border border-border p-2 max-sm:grid-cols-2">
                    <Input aria-label={d.common.nameAr} {...register(`options.${i}.name_ar`, { required: true })} placeholder={d.common.nameAr} />
                    <Input aria-label={d.common.nameEn} dir="ltr" {...register(`options.${i}.name_en`)} placeholder={d.common.nameEn} />
                    <Input aria-label={d.modifiers.optionPrice} dir="ltr" inputMode="decimal" {...register(`options.${i}.price`, { pattern: /^\d{1,6}([.,]\d{1,2})?$/ })} placeholder="0" />
                    <div className="flex items-center gap-1">
                      <Controller control={control} name={`options.${i}.is_available`} render={({ field }) => (
                        <Switch checked={field.value} onCheckedChange={field.onChange} aria-label={d.common.available} />
                      )} />
                      <Controller control={control} name={`options.${i}.is_default`} render={({ field }) => (
                        <label className="flex items-center gap-1 px-1 text-xs"><Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(Boolean(c))} />{d.modifiers.isDefault}</label>
                      )} />
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(i)} disabled={fields.length === 1} aria-label={d.common.remove}><X aria-hidden /></Button>
                    </div>
                  </div>
                ))}
              </div>
              <Button type="button" variant="outline" size="sm" className="mt-2"
                onClick={() => append({ name_ar: "", name_en: "", price: "0", is_default: false, is_available: true })}>
                <Plus aria-hidden />{d.modifiers.addOption}
              </Button>
            </fieldset>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{d.common.cancel}</Button>
            <Button type="submit" loading={pending}>{d.common.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
