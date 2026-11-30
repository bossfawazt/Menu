"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3, Bell, CreditCard, FileText, LayoutDashboard, LifeBuoy, LogOut, Menu as MenuIcon, Package, Receipt, ScrollText,
  Settings, Store, Tag, Users, type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Dictionary } from "@/i18n/dictionaries/ar";

const items: { href: string; icon: LucideIcon; label: (d: Dictionary) => string }[] = [
  { href: "/admin", icon: LayoutDashboard, label: (d) => d.adminNav.home },
  { href: "/admin/restaurants", icon: Store, label: (d) => d.adminNav.restaurants },
  { href: "/admin/users", icon: Users, label: (d) => d.adminNav.users },
  { href: "/admin/plans", icon: Package, label: (d) => d.adminNav.plans },
  { href: "/admin/subscriptions", icon: CreditCard, label: (d) => d.adminNav.subscriptions },
  { href: "/admin/payments", icon: Receipt, label: (d) => d.adminNav.payments },
  { href: "/admin/invoices", icon: FileText, label: (d) => d.adminNav.invoices },
  { href: "/admin/coupons", icon: Tag, label: (d) => d.adminNav.coupons },
  { href: "/admin/reports", icon: BarChart3, label: (d) => d.adminNav.reports },
  { href: "/admin/support", icon: LifeBuoy, label: (d) => d.adminNav.support },
  { href: "/admin/notifications", icon: Bell, label: (d) => d.adminNav.notifications },
  { href: "/admin/audit", icon: ScrollText, label: (d) => d.adminNav.audit },
  { href: "/admin/settings", icon: Settings, label: (d) => d.adminNav.settings },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { d } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={d.admin.title}>
      <ul className="space-y-0.5">
        {items.map((i) => {
          const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                className={cn("flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white", active && "bg-white/10 text-white")}>
                <i.icon className="size-[18px]" aria-hidden />{i.label(d)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AdminShell({ email, role, children }: { email: string; role: string; children: React.ReactNode }) {
  const { d } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh lg:ps-64">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-slate-900 lg:flex">
        <div className="flex h-16 items-center gap-2 px-5"><Logo href="/admin" light /><Badge variant="warning">Admin</Badge></div>
        <div className="flex-1 overflow-y-auto px-3 pb-6"><Nav /></div>
      </aside>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-surface/90 px-3 backdrop-blur lg:h-16 lg:px-6">
        <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setOpen(true)} aria-label={d.common.menu}><MenuIcon aria-hidden /></Button>
        <span className="flex-1 truncate font-semibold">{d.admin.title}</span>
        <Badge variant="neutral" className="hidden sm:inline-flex">{d.roles[role as keyof typeof d.roles]}</Badge>
        <span className="hidden text-sm text-muted-foreground md:inline" dir="ltr">{email}</span>
        <Button asChild variant="outline" size="sm"><Link href="/dashboard">{d.nav.home}</Link></Button>
        <LanguageSwitcher compact />
        <ThemeToggle />
        <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="icon-sm" aria-label={d.common.signOut}><LogOut aria-hidden /></Button></form>
      </header>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent side="start" className="bg-slate-900 p-0" closeLabel={d.common.close}>
          <DialogTitle className="sr-only">{d.common.menu}</DialogTitle>
          <div className="flex h-14 items-center px-4"><Logo href="/admin" light /></div>
          <div className="px-3 pb-8"><Nav onNavigate={() => setOpen(false)} /></div>
        </DialogContent>
      </Dialog>
      <main id="main" className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5 lg:px-8">{children}</main>
    </div>
  );
}
