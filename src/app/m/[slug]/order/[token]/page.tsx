import { notFound } from "next/navigation";
import { createAnonClient } from "@/lib/supabase/server";
import { dictionaries, getLocale } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { OrderTracker, type Tracking } from "@/features/public-menu/order-tracker";

export const metadata = { title: "متابعة الطلب", robots: { index: false } };

export default async function OrderTrackingPage({ params, searchParams }: { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { slug, token } = await params;
  if (!/^[0-9a-f]{48}$/.test(token)) notFound();
  const sp = await searchParams;
  const supabase = await createAnonClient();
  const { data } = await supabase.rpc("get_order_tracking", { p_token: token });
  const tracking = data as unknown as Tracking | null;
  if (!tracking || tracking.org.slug !== slug) notFound();
  const locale = sp.lang === "en" || sp.lang === "ar" ? sp.lang : await getLocale();
  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} className="min-h-dvh bg-background">
      <I18nProvider locale={locale} d={dictionaries[locale]}>
        <OrderTracker initial={tracking} token={token} />
      </I18nProvider>
    </div>
  );
}
