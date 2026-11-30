import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ProductsTable } from "./products-table";

export const metadata = { title: "المنتجات" };

export default async function ProductsPage() {
  const ctx = await requirePermission("menu.manage");
  const { d } = await getI18n();
  const supabase = await createClient();
  const [{ data: products }, { data: categories }] = await Promise.all([
    supabase.from("products")
      .select("id, name_ar, name_en, image_path, price_minor, sale_price_minor, is_available, is_visible, is_featured, category_id, sort_order")
      .eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order").limit(1000),
    supabase.from("categories").select("id, name_ar, name_en, sort_order").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order"),
  ]);
  const limit = ctx.entitlements.plan.max_products;
  return (
    <>
      <PageHeader
        title={d.products.title}
        description={limit ? fmt(d.products.usage, { used: ctx.entitlements.usage.products, limit }) : d.products.subtitle}
        actions={(categories ?? []).length > 0 && (
          <Button asChild><Link href="/dashboard/products/new"><Plus aria-hidden />{d.products.add}</Link></Button>
        )}
      />
      <ProductsTable products={products ?? []} categories={categories ?? []} currency={ctx.org.currency} />
    </>
  );
}
