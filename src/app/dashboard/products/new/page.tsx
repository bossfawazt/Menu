import { redirect } from "next/navigation";
import { requirePermission } from "@/server/org-context";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { loadProductFormData } from "../load";
import { ProductForm } from "../product-form";

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const ctx = await requirePermission("menu.manage");
  const { d, locale } = await getI18n();
  const data = await loadProductFormData(ctx.orgId, locale);
  if (data.categories.length === 0) redirect("/dashboard/categories");
  const sp = await searchParams;
  return (
    <>
      <PageHeader title={d.products.add} />
      <ProductForm orgId={ctx.orgId} {...data} product={null} defaultCategory={sp.category} />
    </>
  );
}
