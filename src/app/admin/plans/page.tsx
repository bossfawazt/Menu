import { createClient } from "@/lib/supabase/server";
import { requirePlatformStaff } from "@/server/admin";
import { getI18n } from "@/i18n/server";
import { fromMinor } from "@/lib/format";
import { PageHeader } from "@/components/shared/page-header";
import { PlansEditor } from "./plans-editor";

export default async function PlansPage() {
  const { isOwner } = await requirePlatformStaff();
  const { d } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("*, plan_features(feature_key, enabled)").order("sort_order");
  return (
    <>
      <PageHeader title={d.admin.plans.title} />
      <PlansEditor readOnly={!isOwner} plans={(data ?? []).map((p) => ({
        id: p.id, code: p.code, name_ar: p.name_ar, name_en: p.name_en, description_ar: p.description_ar ?? "", description_en: p.description_en ?? "",
        price_monthly: fromMinor(p.price_monthly_minor), price_yearly: fromMinor(p.price_yearly_minor),
        max_branches: p.max_branches?.toString() ?? "", max_products: p.max_products?.toString() ?? "", max_staff: p.max_staff?.toString() ?? "",
        trial_days: String(p.trial_days), is_active: p.is_active, is_public: p.is_public, sort_order: String(p.sort_order), is_default_free: p.is_default_free,
        features: p.plan_features.filter((f) => f.enabled).map((f) => f.feature_key),
      }))} />
    </>
  );
}
