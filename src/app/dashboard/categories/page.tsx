import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { pickText } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { CategoriesManager } from "./categories-manager";

export const metadata = { title: "الأقسام" };

export default async function CategoriesPage() {
  const ctx = await requirePermission("menu.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [{ data: categories }, { data: branches }] = await Promise.all([
    supabase.from("categories")
      .select("id, name_ar, name_en, description_ar, description_en, image_path, is_visible, available_from, available_to, all_branches, sort_order, category_branches(branch_id), products(count)")
      .eq("org_id", ctx.orgId).is("deleted_at", null).is("products.deleted_at", null).order("sort_order"),
    supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order"),
  ]);
  return (
    <>
      <PageHeader title={d.categories.title} description={d.categories.subtitle} />
      <CategoriesManager
        orgId={ctx.orgId}
        categories={(categories ?? []).map((c) => ({
          ...c,
          available_from: c.available_from?.slice(0, 5) ?? null,
          available_to: c.available_to?.slice(0, 5) ?? null,
          branch_ids: c.category_branches.map((b) => b.branch_id),
          products_count: (c.products as unknown as { count: number }[])[0]?.count ?? 0,
        }))}
        branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))}
      />
    </>
  );
}
