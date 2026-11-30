import "server-only";
import { createClient } from "@/lib/supabase/server";
import { pickText } from "@/lib/format";
import type { Locale } from "@/i18n/config";

export async function loadProductFormData(orgId: string, locale: Locale) {
  const supabase = await createClient();
  const [{ data: categories }, { data: branches }, { data: groups }] = await Promise.all([
    supabase.from("categories").select("id, name_ar, name_en").eq("org_id", orgId).is("deleted_at", null).order("sort_order"),
    supabase.from("branches").select("id, name_ar, name_en").eq("org_id", orgId).is("deleted_at", null).order("sort_order"),
    supabase.from("modifier_groups").select("id, name_ar, name_en, selection_type, min_select, max_select, modifier_options(name_ar, deleted_at)")
      .eq("org_id", orgId).is("deleted_at", null).order("created_at"),
  ]);
  return {
    categories: (categories ?? []).map((c) => ({ id: c.id, name: pickText(c.name_ar, c.name_en, locale) })),
    branches: (branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) })),
    groups: (groups ?? []).map((g) => ({
      id: g.id, name: pickText(g.name_ar, g.name_en, locale), required: g.min_select > 0, selection_type: g.selection_type,
      options: g.modifier_options.filter((o) => !o.deleted_at).map((o) => o.name_ar).join("، "),
    })),
  };
}
