"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { BranchSelect } from "@/components/shared/branch-select";
import { ImageInput } from "@/features/uploads/image-input";
import { saveProductAction } from "@/features/menu/actions";

type FormValues = {
  category_id: string; name_ar: string; name_en: string; description_ar: string; description_en: string; image_path: string | null;
  price: string; sale_price: string; calories: string; allergens: string; prep_minutes: string;
  is_available: boolean; is_visible: boolean; is_featured: boolean; all_branches: boolean; branch_ids: string[]; modifier_group_ids: string[];
};

export function ProductForm({
  orgId, categories, branches, groups, product, defaultCategory,
}: {
  orgId: string;
  categories: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  groups: { id: string; name: string; required: boolean; selection_type: string; options: string }[];
  product: (FormValues & { id: string }) | null;
  defaultCategory?: string;
}) {
  const { d } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const { register, handleSubmit, control, watch, setValue, setError, formState: { errors } } = useForm<FormValues>({
    defaultValues: product ?? {
      category_id: defaultCategory && categories.some((c) => c.id === defaultCategory) ? defaultCategory : categories[0]?.id ?? "",
      name_ar: "", name_en: "", description_ar: "", description_en: "", image_path: null, price: "", sale_price: "",
      calories: "", allergens: "", prep_minutes: "", is_available: true, is_visible: true, is_featured: false,
      all_branches: true, branch_ids: [], modifier_group_ids: [],
    },
  });
  const priceRule = { required: d.errors.validation, pattern: { value: /^\d{1,7}([.,]\d{1,2})?$/, message: d.errors.validation } };

  const onSubmit = handleSubmit((v) =>
    run(async () => {
      const r = await saveProductAction(product?.id ?? null, v);
      if (!r.ok && r.fieldErrors) {
        for (const k of Object.keys(r.fieldErrors)) setError(k as keyof FormValues, { message: d.errors.validation });
      }
      return r;
    }, { success: d.common.saved, onSuccess: () => router.push("/dashboard/products") }),
  );

  const selectedGroups = watch("modifier_group_ids");
  return (
    <form onSubmit={onSubmit} className="grid gap-4 lg:grid-cols-3" noValidate>
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={d.common.nameAr} htmlFor="name_ar" required error={errors.name_ar?.message}>
                <Input id="name_ar" {...register("name_ar", { required: d.errors.validation, maxLength: 120 })} aria-invalid={!!errors.name_ar} />
              </Field>
              <Field label={d.common.nameEn} htmlFor="name_en">
                <Input id="name_en" dir="ltr" {...register("name_en", { maxLength: 120 })} />
              </Field>
              <Field label={d.common.descriptionAr} htmlFor="description_ar">
                <Textarea id="description_ar" {...register("description_ar", { maxLength: 1000 })} />
              </Field>
              <Field label={d.common.descriptionEn} htmlFor="description_en">
                <Textarea id="description_en" dir="ltr" {...register("description_en", { maxLength: 1000 })} />
              </Field>
            </div>
            <Controller control={control} name="image_path" render={({ field }) => (
              <ImageInput orgId={orgId} folder="products" value={field.value} onChange={field.onChange} label={d.products.image} />
            )} />
            <p className="text-xs text-muted-foreground">{d.products.imageHint}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{d.common.price}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={`${d.common.price} (${d.common.currency})`} htmlFor="price" required error={errors.price?.message}>
              <Input id="price" inputMode="decimal" dir="ltr" {...register("price", priceRule)} aria-invalid={!!errors.price} />
            </Field>
            <Field label={d.products.salePrice} htmlFor="sale_price" hint={d.products.salePriceHint} error={errors.sale_price?.message}>
              <Input id="sale_price" inputMode="decimal" dir="ltr" {...register("sale_price", { pattern: priceRule.pattern })} />
            </Field>
            <Field label={d.products.calories} htmlFor="calories">
              <Input id="calories" inputMode="numeric" dir="ltr" {...register("calories", { pattern: /^\d{0,5}$/ })} />
            </Field>
            <Field label={d.products.prepMinutes} htmlFor="prep_minutes">
              <Input id="prep_minutes" inputMode="numeric" dir="ltr" {...register("prep_minutes", { pattern: /^\d{0,3}$/ })} />
            </Field>
            <Field label={d.products.allergens} htmlFor="allergens" hint={d.products.allergensHint} className="sm:col-span-2">
              <Input id="allergens" {...register("allergens", { maxLength: 300 })} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{d.products.modifierGroups}</CardTitle></CardHeader>
          <CardContent>
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {d.products.noModifierGroups} <Link href="/dashboard/modifiers" className="font-semibold text-primary">{d.nav.modifiers}</Link>
              </p>
            ) : (
              <ul className="space-y-1">
                {groups.map((g) => (
                  <li key={g.id}>
                    <label className="flex min-h-12 items-start gap-3 rounded-lg px-2 py-2 hover:bg-surface-muted">
                      <Checkbox
                        className="mt-0.5"
                        checked={selectedGroups.includes(g.id)}
                        onCheckedChange={(c) => setValue("modifier_group_ids", c ? [...selectedGroups, g.id] : selectedGroups.filter((x) => x !== g.id))}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          {g.name}
                          <Badge variant={g.required ? "warning" : "neutral"}>{g.required ? d.common.required : d.common.optional}</Badge>
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">{g.options}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-4">
            <Field label={d.products.category} htmlFor="category_id" required>
              <NativeSelect id="category_id" {...register("category_id", { required: true })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </Field>
            {([["is_available", d.products.isAvailable], ["is_visible", d.products.isVisible], ["is_featured", d.products.featured]] as const).map(([k, label]) => (
              <Controller key={k} control={control} name={k} render={({ field }) => (
                <label className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
                  {label}
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </label>
              )} />
            ))}
          </CardContent>
        </Card>
        {branches.length > 1 && (
          <Card>
            <CardContent>
              <BranchSelect branches={branches} all={watch("all_branches")} ids={watch("branch_ids")}
                onAll={(v) => setValue("all_branches", v)} onIds={(v) => setValue("branch_ids", v)} label={d.products.branchesLabel} />
            </CardContent>
          </Card>
        )}
        <div className="sticky bottom-20 flex gap-2 lg:bottom-4">
          <Button type="button" variant="outline" className="flex-1" asChild><Link href="/dashboard/products">{d.common.cancel}</Link></Button>
          <Button type="submit" className="flex-1" loading={pending}>{d.common.save}</Button>
        </div>
      </div>
    </form>
  );
}
