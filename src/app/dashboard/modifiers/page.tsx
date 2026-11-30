import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { ModifiersManager } from "./modifiers-manager";

export const metadata = { title: "الإضافات والخيارات" };

export default async function ModifiersPage() {
  const ctx = await requirePermission("menu.manage");
  const { d } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("modifier_groups")
    .select("id, name_ar, name_en, selection_type, min_select, max_select, modifier_options(id, name_ar, name_en, price_minor, is_default, is_available, sort_order, deleted_at), product_modifier_groups(product_id)")
    .eq("org_id", ctx.orgId).is("deleted_at", null).order("created_at");
  return (
    <>
      <PageHeader title={d.modifiers.title} description={d.modifiers.subtitle} />
      <ModifiersManager
        currency={ctx.org.currency}
        groups={(data ?? []).map((g) => ({
          ...g,
          options: g.modifier_options.filter((o) => !o.deleted_at).sort((a, b) => a.sort_order - b.sort_order),
          linked: g.product_modifier_groups.length,
        }))}
      />
    </>
  );
}
