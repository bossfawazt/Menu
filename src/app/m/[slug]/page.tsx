import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UtensilsCrossed } from "lucide-react";
import { createAnonClient } from "@/lib/supabase/server";
import { dictionaries, getLocale } from "@/i18n/server";
import { mediaUrl } from "@/lib/supabase/storage";
import { I18nProvider } from "@/i18n/client";
import type { PublicMenu } from "@/features/public-menu/types";
import { MenuApp } from "@/features/public-menu/menu-app";
import { fontClasses, fontVar } from "./fonts";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ b?: string; t?: string; lang?: string }> };

async function load(slug: string, branch?: string) {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const supabase = await createAnonClient();
  const { data } = await supabase.rpc("get_public_menu", {
    p_slug: slug,
    p_branch: (branch && /^[0-9a-f-]{36}$/.test(branch) ? branch : null) as string,
  });
  return data as unknown as PublicMenu | null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const menu = await load(slug);
  if (!menu) return { title: "Menu" };
  return {
    title: menu.org.name,
    description: menu.settings?.welcome_message_ar ?? menu.org.name,
    openGraph: { title: menu.org.name, images: menu.org?.cover_path ? [mediaUrl(menu.org.cover_path)!] : [] },
  };
}

export default async function PublicMenuPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const supabase = await createAnonClient();
  type TableInfo = { table_label: string; branch_id: string };
  let table: TableInfo | null = null;
  if (sp.t) {
    const { data } = await supabase.rpc("get_table_by_token", { p_slug: slug, p_token: sp.t });
    table = data as TableInfo | null;
  }
  const branchId = table?.branch_id ?? sp.b;
  const menu = await load(slug, branchId);
  if (!menu) notFound();

  const cookieLocale = await getLocale();
  const locale = sp.lang === "en" || sp.lang === "ar" ? sp.lang : menu.settings?.default_locale ?? cookieLocale;
  const d = dictionaries[locale];

  if (menu.unavailable) {
    return (
      <main dir={locale === "ar" ? "rtl" : "ltr"} className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <UtensilsCrossed className="size-12 text-muted-foreground" aria-hidden />
        <h1 className="text-xl font-bold">{menu.org.name}</h1>
        <p className="font-semibold">{d.publicMenu.unavailableTitle}</p>
        <p className="text-sm text-muted-foreground">{d.publicMenu.unavailableBody}</p>
      </main>
    );
  }

  return (
    <div
      dir={locale === "ar" ? "rtl" : "ltr"}
      lang={locale}
      className={fontClasses}
      style={{
        ["--menu-primary" as string]: menu.theme.primary_color,
        ["--menu-button" as string]: menu.theme.button_color,
        ["--menu-bg" as string]: menu.theme.background_color,
        fontFamily: `${fontVar[menu.theme.font] ?? fontVar.ibm_plex}, system-ui, sans-serif`,
      }}
    >
      <I18nProvider locale={locale} d={d}>
        <MenuApp menu={menu} initialBranchId={menu.branches.some((b) => b.id === branchId) ? branchId! : null}
          table={table && sp.t ? { label: table.table_label, token: sp.t, branchId: table.branch_id } : null} />
      </I18nProvider>
    </div>
  );
}
