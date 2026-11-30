import Link from "next/link";
import { ExternalLink, FolderTree, Palette, Plus, QrCode, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { formatMoney, pickText } from "@/lib/format";
import { siteUrl } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CopyLink } from "../settings/settings-form";

export const metadata = { title: "المنيو" };

export default async function MenuOverviewPage() {
  const ctx = await requirePermission("menu.manage");
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const { data: cats } = await supabase.from("categories")
    .select("id, name_ar, name_en, is_visible, products(id, name_ar, name_en, price_minor, sale_price_minor, is_available, is_visible, deleted_at, sort_order)")
    .eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order");
  const links = [
    { href: "/dashboard/categories", icon: FolderTree, label: d.nav.categories },
    { href: "/dashboard/products", icon: ShoppingBag, label: d.nav.products },
    { href: "/dashboard/modifiers", icon: SlidersHorizontal, label: d.nav.modifiers },
    { href: "/dashboard/customize", icon: Palette, label: d.nav.customize },
    { href: "/dashboard/qr", icon: QrCode, label: d.nav.qr },
  ];
  return (
    <>
      <PageHeader title={d.nav.menu} actions={<Button asChild variant="outline"><a href={`/m/${ctx.org.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />{d.nav.viewMenu}</a></Button>} />
      <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_380px]">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface p-4 text-center text-sm font-medium hover:border-primary hover:text-primary">
              <l.icon className="size-6" aria-hidden />{l.label}
            </Link>
          ))}
        </div>
        <Card><CardContent><p className="mb-2 text-sm font-medium">{d.settings.menuUrl}</p><CopyLink url={`${siteUrl()}/m/${ctx.org.slug}`} /></CardContent></Card>
      </div>
      {!cats?.length ? <EmptyState icon={FolderTree} title={d.categories.empty} description={d.categories.emptyBody} action={<Button asChild><Link href="/dashboard/categories"><Plus aria-hidden />{d.categories.add}</Link></Button>} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {cats.map((c) => {
            const products = c.products.filter((p) => !p.deleted_at).sort((a, b) => a.sort_order - b.sort_order);
            return (
              <Card key={c.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{pickText(c.name_ar, c.name_en, locale)} {!c.is_visible && <Badge variant="neutral">{d.common.hidden}</Badge>}</CardTitle>
                    <Button asChild variant="ghost" size="sm"><Link href={`/dashboard/products/new?category=${c.id}`}><Plus aria-hidden />{d.products.add}</Link></Button>
                  </div>
                  <p className="text-xs text-muted-foreground">{fmt(d.categories.productsCount, { n: products.length })}</p>
                </CardHeader>
                <CardContent className="pt-2">
                  <ul className="divide-y divide-border">
                    {products.map((p) => (
                      <li key={p.id}>
                        <Link href={`/dashboard/products/${p.id}`} className="flex items-center justify-between gap-2 py-2 text-sm hover:text-primary">
                          <span className={!p.is_available || !p.is_visible ? "text-muted-foreground" : ""}>{pickText(p.name_ar, p.name_en, locale)}</span>
                          <span className="tabular">{formatMoney(p.sale_price_minor ?? p.price_minor, ctx.org.currency, locale)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
