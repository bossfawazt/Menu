"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bell, Check, ChevronsUpDown, ExternalLink, Lock, LogOut, Menu as MenuIcon, MoreHorizontal, Plus, Shield } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/shared/logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { switchOrgAction } from "@/features/org/actions";
import { dashboardNav, mobileTabs, type NavItem } from "./nav-config";

type OrgLite = { id: string; name: string; slug: string };

export type ShellProps = {
  orgs: OrgLite[];
  activeOrgId: string;
  userId: string;
  userEmail: string;
  roleLabel: string;
  permissions: string[];
  features: string[];
  isPlatformStaff: boolean;
  unreadCount: number;
  children: React.ReactNode;
};

function useNav(permissions: string[], features: string[]) {
  const perms = new Set(permissions);
  const feats = new Set(features);
  return dashboardNav
    .filter((i) => !i.perm || perms.has(i.perm))
    .map((i) => ({ ...i, locked: Boolean(i.feature && !feats.has(i.feature)) }));
}

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === "/dashboard" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ items, pathname, onNavigate }: { items: (NavItem & { locked: boolean })[]; pathname: string; onNavigate?: () => void }) {
  const { d } = useI18n();
  const groups = ["operations", "menu", "business", "account"] as const;
  return (
    <nav aria-label={d.common.menu} className="flex flex-col gap-5">
      {groups.map((g) => {
        const groupItems = items.filter((i) => i.group === g);
        if (groupItems.length === 0) return null;
        return (
          <div key={g}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wide text-sidebar-foreground/50">{d.nav.groups[g]}</p>
            <ul className="space-y-0.5">
              {groupItems.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-foreground/85 transition-colors hover:bg-sidebar-active hover:text-white",
                        active && "bg-sidebar-active text-white",
                      )}
                    >
                      <Icon className="size-[18px] shrink-0" aria-hidden />
                      <span className="flex-1 truncate">{item.label(d)}</span>
                      {item.locked && <Lock className="size-3.5 opacity-60" aria-label={d.common.upgradeRequired} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function OrgSwitcher({ orgs, activeOrgId, dark = false }: { orgs: OrgLite[]; activeOrgId: string; dark?: boolean }) {
  const { d } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const active = orgs.find((o) => o.id === activeOrgId) ?? orgs[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm",
          dark ? "bg-white/5 text-white hover:bg-white/10" : "border border-border hover:bg-surface-muted",
        )}
        disabled={pending}
      >
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md text-xs font-bold", dark ? "bg-emerald-400/20 text-emerald-200" : "bg-primary-soft text-primary")}>
          {active?.name.slice(0, 2)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{active?.name}</span>
          <span className={cn("block truncate text-xs", dark ? "text-emerald-200/60" : "text-muted-foreground")} dir="ltr">/m/{active?.slug}</span>
        </span>
        <ChevronsUpDown className="size-4 opacity-60" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>{d.nav.switchRestaurant}</DropdownMenuLabel>
        {orgs.map((o) => (
          <DropdownMenuItem
            key={o.id}
            onSelect={() =>
              start(async () => {
                await switchOrgAction(o.id);
                router.push("/dashboard");
                router.refresh();
              })
            }
          >
            <span className="flex-1 truncate">{o.name}</span>
            {o.id === active?.id && <Check aria-hidden />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/onboarding?new=1"><Plus aria-hidden />{d.common.add}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationBell({ userId, initial }: { userId: string; initial: number }) {
  const { d } = useI18n();
  const [count, setCount] = useState(initial);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with server-provided count after navigation
  useEffect(() => setCount(initial), [initial]);
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () =>
        setCount((c) => c + 1),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);
  return (
    <Button asChild variant="ghost" size="icon-sm" className="relative">
      <Link href="/dashboard/notifications" aria-label={`${d.nav.notifications}${count ? ` (${count})` : ""}`}>
        <Bell aria-hidden />
        {count > 0 && (
          <span className="absolute -top-0.5 -end-0.5 flex min-w-4.5 h-4.5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white tabular">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    </Button>
  );
}

function UserMenu({ email, roleLabel, isPlatformStaff }: { email: string; roleLabel: string; isPlatformStaff: boolean }) {
  const { d } = useI18n();
  const signOutRef = useRef<HTMLFormElement>(null);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold uppercase text-primary-foreground" aria-label={email}>
        {email.slice(0, 1)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>
          <span className="block truncate font-medium text-foreground" dir="ltr">{email}</span>
          <span className="block">{roleLabel}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isPlatformStaff && (
          <DropdownMenuItem asChild>
            <Link href="/admin"><Shield aria-hidden />{d.nav.adminPanel}</Link>
          </DropdownMenuItem>
        )}
        {/* The form lives outside the menu: Radix unmounts menu items on select. */}
        <DropdownMenuItem onSelect={() => signOutRef.current?.requestSubmit()}>
          <LogOut aria-hidden />{d.common.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
      <form ref={signOutRef} action="/auth/signout" method="post" className="hidden" />
    </DropdownMenu>
  );
}

export function DashboardShell(props: ShellProps) {
  const { d } = useI18n();
  const pathname = usePathname();
  const items = useNav(props.permissions, props.features);
  const [open, setOpen] = useState(false);
  const active = props.orgs.find((o) => o.id === props.activeOrgId);
  const tabs = mobileTabs.map((h) => items.find((i) => i.href === h)).filter(Boolean) as typeof items;

  return (
    <div className="min-h-dvh lg:ps-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        {d.common.skipToContent}
      </a>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-sidebar lg:flex">
        <div className="flex h-16 items-center px-5"><Logo href="/dashboard" light /></div>
        <div className="px-3 pb-3"><OrgSwitcher orgs={props.orgs} activeOrgId={props.activeOrgId} dark /></div>
        <div className="flex-1 overflow-y-auto px-3 pb-6"><NavList items={items} pathname={pathname} /></div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-surface/90 px-3 backdrop-blur sm:px-5 lg:h-16">
        <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setOpen(true)} aria-label={d.common.menu}>
          <MenuIcon aria-hidden />
        </Button>
        <div className="min-w-0 flex-1 lg:hidden">
          <span className="block truncate font-semibold">{active?.name}</span>
        </div>
        <div className="hidden flex-1 lg:block" />
        {active && (
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <a href={`/m/${active.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />{d.nav.viewMenu}</a>
          </Button>
        )}
        <LanguageSwitcher compact />
        <ThemeToggle />
        <NotificationBell userId={props.userId} initial={props.unreadCount} />
        <UserMenu email={props.userEmail} roleLabel={props.roleLabel} isPlatformStaff={props.isPlatformStaff} />
      </header>

      {/* Mobile drawer */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent side="start" className="bg-sidebar p-0 text-white" closeLabel={d.common.close}>
          <DialogTitle className="sr-only">{d.common.menu}</DialogTitle>
          <div className="flex h-14 items-center px-4"><Logo href="/dashboard" light /></div>
          <div className="px-3 pb-3"><OrgSwitcher orgs={props.orgs} activeOrgId={props.activeOrgId} dark /></div>
          <div className="px-3 pb-8"><NavList items={items} pathname={pathname} onNavigate={() => setOpen(false)} /></div>
        </DialogContent>
      </Dialog>

      <main id="main" className="mx-auto w-full max-w-7xl px-3 pt-4 pb-24 sm:px-5 sm:pt-6 lg:px-8 lg:pb-10">{props.children}</main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="tabs">
        {tabs.map((t) => {
          const Icon = t.icon;
          const activeTab = isActive(pathname, t.href);
          return (
            <Link key={t.href} href={t.href} aria-current={activeTab ? "page" : undefined}
              className={cn("flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium", activeTab ? "text-primary" : "text-muted-foreground")}>
              <Icon className="size-5" aria-hidden />
              <span className="truncate">{t.label(d)}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground">
          <MoreHorizontal className="size-5" aria-hidden />
          <span>{d.common.menu}</span>
        </button>
      </nav>
    </div>
  );
}
