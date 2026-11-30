import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { getMemberships, requireUser } from "@/server/auth";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { OnboardingWizard } from "./wizard";

export const metadata = { title: "إعداد المطعم" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await requireUser("/onboarding");
  const sp = await searchParams;
  const memberships = await getMemberships();
  if (memberships.length > 0 && sp.new !== "1") redirect("/dashboard");
  const { d } = await getI18n();
  const supabase = await createClient();
  const { data: plans } = await supabase
    .from("plans")
    .select("code, name_ar, name_en, description_ar, description_en, price_monthly_minor, price_yearly_minor, max_branches, max_products, trial_days, is_default_free, plan_features(feature_key, enabled)")
    .eq("is_active", true)
    .eq("is_public", true)
    .order("sort_order");

  return (
    <div className="min-h-dvh bg-background">
      <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
        <Logo href="/" />
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <form action="/auth/signout" method="post">
            <button className="h-9 rounded-lg px-3 text-sm text-muted-foreground hover:bg-surface-muted">{d.common.signOut}</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold">{d.onboarding.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{d.onboarding.subtitle}</p>
        <OnboardingWizard
          plans={(plans ?? []).map((p) => ({ ...p, features: p.plan_features.filter((f) => f.enabled).map((f) => f.feature_key) }))}
          emailVerified={Boolean(user.email_confirmed_at)}
        />
      </main>
    </div>
  );
}
