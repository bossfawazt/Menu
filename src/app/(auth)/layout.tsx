import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { getI18n } from "@/i18n/server";
import { CheckCircle2 } from "lucide-react";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { d } = await getI18n();
  const points = [d.marketing.features.menu.title, d.marketing.features.orders.title, d.marketing.features.kds.title, d.marketing.features.reports.title];
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light />
        <div>
          <h2 className="max-w-md text-3xl font-bold leading-snug">{d.marketing.heroTitle}</h2>
          <ul className="mt-8 space-y-3">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-3 text-emerald-100">
                <CheckCircle2 className="size-5 text-emerald-300" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-emerald-200/70">{d.marketing.heroNote}</p>
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -end-32 size-96 rounded-full bg-emerald-500/20 blur-3xl" />
      </aside>
      <main className="flex flex-col">
        <div className="flex items-center justify-between p-4">
          <div className="lg:hidden"><Logo /></div>
          <div className="ms-auto flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </main>
    </div>
  );
}
