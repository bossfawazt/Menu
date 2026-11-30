import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { getUser } from "@/server/auth";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { MobileNav } from "./mobile-nav";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const { d } = await getI18n();
  const user = await getUser();
  const links = [["#features", d.marketing.nav.features], ["#how", d.marketing.nav.how], ["#pricing", d.marketing.nav.pricing], ["#faq", d.marketing.nav.faq], ["#contact", d.marketing.nav.contact]] as const;
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Logo />
          <nav className="hidden flex-1 items-center justify-center gap-1 whitespace-nowrap lg:flex" aria-label="main">
            {links.map(([href, label]) => <a key={href} href={`/${href}`} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground">{label}</a>)}
          </nav>
          <div className="ms-auto flex items-center gap-1 lg:ms-0">
            <LanguageSwitcher compact />
            <ThemeToggle />
            {user ? (
              <Button asChild size="sm"><Link href="/dashboard">{d.nav.home}</Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/login">{d.marketing.login}</Link></Button>
                <Button asChild size="sm"><Link href="/signup">{d.marketing.signup}</Link></Button>
              </>
            )}
            <MobileNav links={links.map(([h, l]) => ({ href: `/${h}`, label: l }))} />
          </div>
        </div>
      </header>
      {children}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Logo /><span>© {new Date().getFullYear()} MenusaaS. {d.marketing.footer}</span></div>
          <nav className="flex gap-4" aria-label="legal">
            <Link href="/privacy" className="hover:text-foreground">{d.marketing.privacy}</Link>
            <Link href="/terms" className="hover:text-foreground">{d.marketing.terms}</Link>
            <Link href="/#contact" className="hover:text-foreground">{d.marketing.nav.contact}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
