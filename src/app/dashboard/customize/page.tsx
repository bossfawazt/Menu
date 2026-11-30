import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { ThemeEditor } from "./theme-editor";

export const metadata = { title: "تخصيص المنيو" };

export default async function CustomizePage() {
  const ctx = await requirePermission("theme.manage");
  const { d } = await getI18n();
  const supabase = await createClient();
  const [{ data: theme }, { data: org }, { data: settings }, { data: products }] = await Promise.all([
    supabase.from("menu_themes").select("*").eq("org_id", ctx.orgId).single(),
    supabase.from("organizations").select("name, logo_path, cover_path").eq("id", ctx.orgId).single(),
    supabase.from("restaurant_settings").select("welcome_message_ar, welcome_message_en").eq("org_id", ctx.orgId).single(),
    supabase.from("products").select("id, name_ar, name_en, price_minor, sale_price_minor, image_path, calories, categories!inner(name_ar, name_en, sort_order)")
      .eq("org_id", ctx.orgId).is("deleted_at", null).eq("is_visible", true).order("sort_order").limit(6),
  ]);
  return (
    <>
      <PageHeader title={d.customize.title} description={d.customize.subtitle} />
      <ThemeEditor
        orgId={ctx.orgId}
        slug={ctx.org.slug}
        currency={ctx.org.currency}
        orgName={org!.name}
        advanced={ctx.has("advanced_customization")}
        canBrand={ctx.can("org.manage")}
        initialTheme={{
          template: theme!.template, primary_color: theme!.primary_color, button_color: theme!.button_color, background_color: theme!.background_color,
          font: theme!.font as "ibm_plex", product_layout: theme!.product_layout as "grid", show_cover: theme!.show_cover, show_logo: theme!.show_logo,
          show_search: theme!.show_search, show_calories: theme!.show_calories, show_featured: theme!.show_featured,
        }}
        initialBranding={{ logo_path: org!.logo_path, cover_path: org!.cover_path, welcome_ar: settings?.welcome_message_ar ?? "", welcome_en: settings?.welcome_message_en ?? "" }}
        sample={(products ?? []).map((p) => ({ id: p.id, name: p.name_ar, price: p.sale_price_minor ?? p.price_minor, image_path: p.image_path, calories: p.calories,
          category: (p.categories as unknown as { name_ar: string }).name_ar }))}
      />
    </>
  );
}
