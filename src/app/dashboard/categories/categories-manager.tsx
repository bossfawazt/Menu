"use client";
import Image from "next/image";
import { useState } from "react";
import { Clock, FolderTree, ImageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { mediaUrl } from "@/lib/supabase/storage";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SortableList } from "@/components/shared/sortable-list";
import { BranchSelect } from "@/components/shared/branch-select";
import { ImageInput } from "@/features/uploads/image-input";
import { deleteCategoryAction, reorderAction, saveCategoryAction, toggleCategoryVisibilityAction } from "@/features/menu/actions";

type Category = {
  id: string; name_ar: string; name_en: string | null; description_ar: string | null; description_en: string | null;
  image_path: string | null; is_visible: boolean; available_from: string | null; available_to: string | null;
  all_branches: boolean; branch_ids: string[]; products_count: number;
};

export function CategoriesManager({ orgId, categories, branches }: { orgId: string; categories: Category[]; branches: { id: string; name: string }[] }) {
  const { d, locale } = useI18n();
  const [items, setItems] = useState(categories);
  const [prev, setPrev] = useState(categories);
  if (prev !== categories) { setPrev(categories); setItems(categories); }
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const { run } = useAction();

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEditing("new")}><Plus aria-hidden />{d.categories.add}</Button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={FolderTree} title={d.categories.empty} description={d.categories.emptyBody}
          action={<Button onClick={() => setEditing("new")}><Plus aria-hidden />{d.categories.add}</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <SortableList
            items={items}
            onReorder={(next) => {
              setItems(next);
              run(() => reorderAction("categories", next.map((i) => i.id)), { refresh: false });
            }}
            render={(c, handle) => (
              <div className="flex items-center gap-3 px-3 py-2.5">
                {handle}
                <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                  {c.image_path ? <Image src={mediaUrl(c.image_path)!} alt="" fill sizes="48px" className="object-cover" /> :
                    <ImageIcon className="m-auto size-5 h-full text-muted-foreground" aria-hidden />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{locale === "en" && c.name_en ? c.name_en : c.name_ar}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>{fmt(d.categories.productsCount, { n: c.products_count })}</span>
                    {c.available_from && <Badge variant="neutral"><Clock className="size-3" aria-hidden />{c.available_from}–{c.available_to}</Badge>}
                    {!c.all_branches && <Badge variant="neutral">{c.branch_ids.length} {d.nav.branches}</Badge>}
                  </div>
                </div>
                <Switch
                  checked={c.is_visible}
                  aria-label={d.common.visible}
                  onCheckedChange={(v) => {
                    setItems((all) => all.map((x) => (x.id === c.id ? { ...x, is_visible: v } : x)));
                    run(() => toggleCategoryVisibilityAction(c.id, v));
                  }}
                />
                <Button variant="ghost" size="icon-sm" onClick={() => setEditing(c)} aria-label={d.common.edit}><Pencil aria-hidden /></Button>
                <ConfirmDialog
                  trigger={<Button variant="ghost" size="icon-sm" aria-label={d.common.delete}><Trash2 aria-hidden /></Button>}
                  title={d.common.delete}
                  description={d.categories.deleteConfirm}
                  onConfirm={async () => {
                    const r = await deleteCategoryAction(c.id);
                    if (!r.ok) { toast.error(r.error === "has_products" ? d.categories.hasProducts : r.error); return false; }
                    toast.success(d.common.saved);
                    setItems((all) => all.filter((x) => x.id !== c.id));
                  }}
                />
              </div>
            )}
          />
        </Card>
      )}
      {editing && (
        <CategoryDialog orgId={orgId} branches={branches} category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function CategoryDialog({ orgId, branches, category, onClose }: { orgId: string; branches: { id: string; name: string }[]; category: Category | null; onClose: () => void }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  const [v, setV] = useState({
    name_ar: category?.name_ar ?? "", name_en: category?.name_en ?? "", description_ar: category?.description_ar ?? "",
    description_en: category?.description_en ?? "", image_path: category?.image_path ?? null, is_visible: category?.is_visible ?? true,
    available_from: category?.available_from ?? "", available_to: category?.available_to ?? "",
    all_branches: category?.all_branches ?? true, branch_ids: category?.branch_ids ?? [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={d.common.close}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await saveCategoryAction(category?.id ?? null, v);
              if (!r.ok) setErrors(r.fieldErrors ?? {});
              return r;
            }, { success: d.common.saved, onSuccess: onClose });
          }}
        >
          <DialogHeader><DialogTitle>{category ? d.categories.edit : d.categories.add}</DialogTitle></DialogHeader>
          <DialogBody className="space-y-4">
            <ImageInput orgId={orgId} folder="categories" value={v.image_path} onChange={(p) => set("image_path", p)} label={d.products.image} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={d.common.nameAr} htmlFor="c-name-ar" required error={errors.name_ar ? d.errors.validation : null}>
                <Input id="c-name-ar" value={v.name_ar} onChange={(e) => set("name_ar", e.target.value)} required maxLength={80} />
              </Field>
              <Field label={d.common.nameEn} htmlFor="c-name-en">
                <Input id="c-name-en" dir="ltr" value={v.name_en} onChange={(e) => set("name_en", e.target.value)} maxLength={80} />
              </Field>
              <Field label={d.common.descriptionAr} htmlFor="c-desc-ar">
                <Textarea id="c-desc-ar" value={v.description_ar} onChange={(e) => set("description_ar", e.target.value)} maxLength={300} className="min-h-16" />
              </Field>
              <Field label={d.common.descriptionEn} htmlFor="c-desc-en">
                <Textarea id="c-desc-en" dir="ltr" value={v.description_en} onChange={(e) => set("description_en", e.target.value)} maxLength={300} className="min-h-16" />
              </Field>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">{d.categories.availability}</legend>
              <p className="mb-2 text-xs text-muted-foreground">{d.categories.availabilityHint}</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label={d.categories.availableFrom} htmlFor="c-from">
                  <Input id="c-from" type="time" value={v.available_from} onChange={(e) => set("available_from", e.target.value)} />
                </Field>
                <Field label={d.categories.availableTo} htmlFor="c-to" error={errors.available_to ? d.errors.validation : null}>
                  <Input id="c-to" type="time" value={v.available_to} onChange={(e) => set("available_to", e.target.value)} />
                </Field>
              </div>
            </fieldset>
            {branches.length > 1 && (
              <BranchSelect branches={branches} all={v.all_branches} ids={v.branch_ids} onAll={(x) => set("all_branches", x)} onIds={(x) => set("branch_ids", x)} label={d.categories.branchesLabel} />
            )}
            <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
              {d.common.visible}
              <Switch checked={v.is_visible} onCheckedChange={(x) => set("is_visible", x)} />
            </label>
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
