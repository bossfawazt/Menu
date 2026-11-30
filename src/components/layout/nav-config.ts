import {
  BarChart3, Bell, Building2, ChefHat, CreditCard, FolderTree, LayoutDashboard, LifeBuoy, ListChecks, Palette,
  QrCode, Receipt, Settings, ShoppingBag, SlidersHorizontal, Table2, Users, UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/ar";

export type NavItem = {
  href: string;
  label: (d: Dictionary) => string;
  icon: LucideIcon;
  perm?: string;
  anyPerm?: string[];
  feature?: string;
  group: "operations" | "menu" | "business" | "account";
};

export const dashboardNav: NavItem[] = [
  { href: "/dashboard", label: (d) => d.nav.home, icon: LayoutDashboard, group: "operations" },
  { href: "/dashboard/orders", label: (d) => d.nav.orders, icon: Receipt, perm: "orders.view", group: "operations" },
  { href: "/kds", label: (d) => d.nav.kds, icon: ChefHat, perm: "kds.use", feature: "kds", group: "operations" },
  { href: "/dashboard/menu", label: (d) => d.nav.menu, icon: UtensilsCrossed, perm: "menu.manage", group: "menu" },
  { href: "/dashboard/categories", label: (d) => d.nav.categories, icon: FolderTree, perm: "menu.manage", group: "menu" },
  { href: "/dashboard/products", label: (d) => d.nav.products, icon: ShoppingBag, perm: "menu.manage", group: "menu" },
  { href: "/dashboard/modifiers", label: (d) => d.nav.modifiers, icon: SlidersHorizontal, perm: "menu.manage", group: "menu" },
  { href: "/dashboard/customize", label: (d) => d.nav.customize, icon: Palette, perm: "theme.manage", group: "menu" },
  { href: "/dashboard/branches", label: (d) => d.nav.branches, icon: Building2, perm: "branches.manage", group: "business" },
  { href: "/dashboard/tables", label: (d) => d.nav.tables, icon: Table2, perm: "tables.manage", group: "business" },
  { href: "/dashboard/qr", label: (d) => d.nav.qr, icon: QrCode, perm: "tables.manage", group: "business" },
  { href: "/dashboard/staff", label: (d) => d.nav.staff, icon: Users, perm: "staff.manage", feature: "staff_management", group: "business" },
  { href: "/dashboard/reports", label: (d) => d.nav.reports, icon: BarChart3, perm: "reports.view", group: "business" },
  { href: "/dashboard/subscription", label: (d) => d.nav.subscription, icon: CreditCard, perm: "billing.manage", group: "account" },
  { href: "/dashboard/support", label: (d) => d.nav.support, icon: LifeBuoy, perm: "support.use", group: "account" },
  { href: "/dashboard/notifications", label: (d) => d.nav.notifications, icon: Bell, group: "account" },
  { href: "/dashboard/settings", label: (d) => d.nav.settings, icon: Settings, perm: "org.manage", group: "account" },
];

export const mobileTabs = ["/dashboard", "/dashboard/orders", "/dashboard/products", "/dashboard/qr"];
export { ListChecks };
