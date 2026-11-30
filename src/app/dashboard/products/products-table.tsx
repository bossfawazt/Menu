"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Copy, FolderTree, ImageIcon, MoreVertical, Pencil, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatMoney, pickText } from "@/lib/format";
import { mediaUrl } from "@/lib/supabase/storage";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Input, NativeSelect } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { bulkProductsAction, deleteProductAction, duplicateProductAction, setProductFlagAction } from "@/features/menu/actions";

type Product = {
  id: string; name_ar: string; name_en: string | null; image_path: string | null; price_minor: number; sale_price_minor: number | null;
  is_available: boolean; is_visible: boolean; is_featured: boolean; category_id: string;
};
type Category = { id: string; name_ar: string; name_en: string | null };

export function ProductsTable({ products, categories, currency }: { products: Product[]; categories: Category[]; currency: string }) {
  const { d, locale } = useI18n();
  const router = useRouter();
  const { pending, run } = useAction();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [percent, setPercent] = useState("");

  const catName = (id: string) => {
    const c = categories.find((x) => x.id === id);
    return c ? pickText(c.name_ar, c.name_en, locale) : "";
  };
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) =>
      (!s || p.name_ar.toLowerCase().includes(s) || (p.name_en ?? "").toLowerCase().includes(s)) &&
      (!cat || p.category_id === cat) &&
      (!status || (status === "paused" && !p.is_available) || (status === "hidden" && !p.is_visible) || (status === "featured" && p.is_featured) || (status === "sale" && p.sale_price_minor !== null)));
  }, [products, q, cat, status]);

  if (categories.length === 0) {
    return <EmptyState icon={FolderTree} title={d.products.needCategory} action={<Button asChild><Link href="/dashboard/categories"><Plus aria-hidden />{d.categories.add}</Link></Button>} />;
  }
  if (products.length === 0) {
    return <EmptyState icon={ShoppingBag} title={d.products.empty} description={d.products.emptyBody} action={<Button asChild><Link href="/dashboard/products/new"><Plus aria-hidden />{d.products.add}</Link></Button>} />;
  }

  const allSelected = filtered.length > 0 && filtered.every((p) => selected.includes(p.id));
  const bulk = (op: Parameters<typeof bulkProductsAction>[1]) =>
    run(async () => {
      const r = await bulkProductsAction(selected, op);
      if (r.ok) toast.success(fmt(d.products.bulkApplied, { n: r.data.count }));
      return r;
    }, { onSuccess: () => setSelected([]) });

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.products.searchPlaceholder} className="ps-9" aria-label={d.common.search} />
        </div>
        <NativeSelect value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-48" aria-label={d.products.category}>
          <option value="">{d.common.all}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{pickText(c.name_ar, c.name_en, locale)}</option>)}
        </NativeSelect>
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44" aria-label={d.common.status}>
          <option value="">{d.common.all}</option>
          <option value="paused">{d.products.pausedBadge}</option>
          <option value="hidden">{d.products.hiddenBadge}</option>
          <option value="featured">{d.products.featuredBadge}</option>
          <option value="sale">{d.products.saleBadge}</option>
        </NativeSelect>
      </div>

      {selected.length > 0 && (
        <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary-soft p-2 text-sm" role="toolbar" aria-label={d.products.bulk}>
          <span className="px-2 font-semibold">{selected.length} {d.common.selected}</span>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk({ op: "available", value: true })}>{d.products.bulkAvailable}</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk({ op: "available", value: false })}>{d.products.bulkUnavailable}</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk({ op: "visible", value: true })}>{d.products.bulkShow}</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk({ op: "visible", value: false })}>{d.products.bulkHide}</Button>
          <NativeSelect className="h-9 w-auto" aria-label={d.products.bulkMove} value="" disabled={pending}
            onChange={(e) => e.target.value && bulk({ op: "move", category_id: e.target.value })}>
            <option value="">{d.products.bulkMove}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{pickText(c.name_ar, c.name_en, locale)}</option>)}
          </NativeSelect>
          <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); const n = Number(percent); if (Number.isFinite(n) && n !== 0) bulk({ op: "price", percent: n }); }}>
            <Input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="decimal" placeholder="%" className="h-9 w-20" aria-label={d.products.bulkPrice} dir="ltr" />
            <Button size="sm" type="submit" disabled={pending}>{d.products.bulkPrice}</Button>
          </form>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 border-b border-border bg-surface-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground">
          <Checkbox checked={allSelected} onCheckedChange={(c) => setSelected(c ? filtered.map((p) => p.id) : [])} aria-label={d.common.selectAll} />
          <span className="flex-1">{d.products.title} ({filtered.length})</span>
          <span className="hidden w-20 sm:block">{d.common.available}</span>
          <span className="w-9" />
        </div>
        {filtered.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">{d.publicMenu.noResults}</p> : (
          <ul className="divide-y divide-border">
            {filtered.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                <Checkbox checked={selected.includes(p.id)} onCheckedChange={(c) => setSelected((s) => (c ? [...s, p.id] : s.filter((x) => x !== p.id)))} aria-label={p.name_ar} />
                <Link href={`/dashboard/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                    {p.image_path ? <Image src={mediaUrl(p.image_path)!} alt="" fill sizes="56px" className="object-cover" /> :
                      <ImageIcon className="m-auto h-full size-5 text-muted-foreground" aria-hidden />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{pickText(p.name_ar, p.name_en, locale)}</p>
                    <p className="truncate text-xs text-muted-foreground">{catName(p.category_id)}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold tabular">{formatMoney(p.sale_price_minor ?? p.price_minor, currency, locale)}</span>
                      {p.sale_price_minor !== null && <span className="text-xs text-muted-foreground line-through tabular">{formatMoney(p.price_minor, currency, locale)}</span>}
                      {!p.is_visible && <Badge variant="neutral">{d.products.hiddenBadge}</Badge>}
                      {p.is_featured && <Badge>{d.products.featuredBadge}</Badge>}
                      {!p.is_available && <Badge variant="warning">{d.products.pausedBadge}</Badge>}
                    </div>
                  </div>
                </Link>
                <div className="hidden w-20 sm:block">
                  <Switch checked={p.is_available} aria-label={d.products.isAvailable} onCheckedChange={(v) => run(() => setProductFlagAction(p.id, "is_available", v))} />
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={d.common.actions}><MoreVertical aria-hidden /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild><Link href={`/dashboard/products/${p.id}`}><Pencil aria-hidden />{d.common.edit}</Link></DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => run(() => setProductFlagAction(p.id, "is_available", !p.is_available))}>
                      {p.is_available ? d.products.bulkUnavailable : d.products.bulkAvailable}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => run(() => setProductFlagAction(p.id, "is_visible", !p.is_visible))}>
                      {p.is_visible ? d.products.bulkHide : d.products.bulkShow}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => run(async () => {
                      const r = await duplicateProductAction(p.id);
                      if (r.ok) router.push(`/dashboard/products/${r.data.id}`);
                      return r;
                    }, { success: d.products.duplicated })}>
                      <Copy aria-hidden />{d.common.duplicate}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <ConfirmDialog
                  trigger={<Button variant="ghost" size="icon-sm" aria-label={d.common.delete}><Trash2 aria-hidden /></Button>}
                  title={d.common.delete}
                  description={d.products.deleteConfirm}
                  onConfirm={async () => { await run(() => deleteProductAction(p.id), { success: d.products.deleted }); }}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
