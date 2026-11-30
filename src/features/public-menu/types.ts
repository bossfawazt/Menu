export type PublicOption = { id: string; name_ar: string; name_en: string | null; price_minor: number; is_default: boolean; is_available: boolean };
export type PublicGroup = { id: string; name_ar: string; name_en: string | null; selection_type: "single" | "multiple"; min_select: number; max_select: number; options: PublicOption[] };
export type PublicProduct = {
  id: string; name_ar: string; name_en: string | null; description_ar: string | null; description_en: string | null;
  image_path: string | null; price_minor: number; sale_price_minor: number | null; calories: number | null; allergens: string[];
  is_featured: boolean; prep_minutes: number | null; is_available: boolean; modifier_group_ids: string[];
};
export type PublicCategory = { id: string; name_ar: string; name_en: string | null; description_ar: string | null; description_en: string | null; image_path: string | null; products: PublicProduct[] };
export type PublicBranch = {
  id: string; name_ar: string; name_en: string | null; address: string | null; city: string | null; phone: string | null;
  latitude: number | null; longitude: number | null; accepting_orders: boolean; accepts_dine_in: boolean; accepts_pickup: boolean; is_open: boolean;
};
export type PublicTheme = {
  template: "modern" | "minimal" | "classic"; primary_color: string; button_color: string; background_color: string;
  font: "ibm_plex" | "tajawal" | "cairo" | "almarai"; product_layout: "grid" | "list"; show_cover: boolean; show_logo: boolean;
  show_search: boolean; show_calories: boolean; show_featured: boolean;
};
export type PublicMenu = {
  unavailable?: boolean;
  org: { id: string; name: string; slug: string; logo_path: string | null; cover_path: string | null; business_type: string; currency: string; timezone: string; phone: string | null; ordering_enabled: boolean; show_branding: boolean };
  settings: { tax_rate_bps: number; prices_include_tax: boolean; require_customer_name: boolean; require_customer_phone: boolean; allow_order_notes: boolean; default_locale: "ar" | "en"; welcome_message_ar: string | null; welcome_message_en: string | null };
  theme: PublicTheme;
  branches: PublicBranch[];
  categories: PublicCategory[];
  modifier_groups: Record<string, PublicGroup>;
};

export type CartLine = {
  key: string; product_id: string; quantity: number; option_ids: string[]; notes: string;
  // display-only snapshot; the server recomputes all prices
  name_ar: string; name_en: string | null; unit_minor: number; options_label: string;
};
