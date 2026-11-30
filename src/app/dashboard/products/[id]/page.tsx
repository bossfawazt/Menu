import { notFound } from "next/navigation";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fromMinor } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { loadProductFormData } from "../load";
import { ProductForm } from "../product-form";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePermission("menu.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data: p } = await supabase.from("products")
    .select("*, product_branches(branch_id), product_modifier_groups(group_id, sort_order)")
    .eq("id", id).eq("org_id", ctx.orgId).is("deleted_at", null).maybeSingle();
  if (!p) notFound();
  const data = await loadProductFormData(ctx.orgId, locale);
  return (
    <>
      <PageHeader title={d.products.edit} description={p.name_ar} />
      <ProductForm
        orgId={ctx.orgId}
        {...data}
        product={{
          id: p.id, category_id: p.category_id, name_ar: p.name_ar, name_en: p.name_en ?? "", description_ar: p.description_ar ?? "",
          description_en: p.description_en ?? "", image_path: p.image_path, price: fromMinor(p.price_minor), sale_price: fromMinor(p.sale_price_minor),
          calories: p.calories?.toString() ?? "", allergens: p.allergens.join("، "), prep_minutes: p.prep_minutes?.toString() ?? "",
          is_available: p.is_available, is_visible: p.is_visible, is_featured: p.is_featured, all_branches: p.all_branches,
          branch_ids: p.product_branches.map((b) => b.branch_id),
          modifier_group_ids: p.product_modifier_groups.sort((a, b) => a.sort_order - b.sort_order).map((g) => g.group_id),
        }}
      />
    </>
  );
}
