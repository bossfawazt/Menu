"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Clock, Flame, Globe, MapPin, Minus, Plus, Search, ShoppingBag, Star, Store, Trash2, UtensilsCrossed, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatMoney, pickText } from "@/lib/format";
import { mediaUrl } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { FormMessage } from "@/components/shared/form-message";
import { cartTotals, lineKey, unitPrice, validateSelection } from "./pricing";
import { placeOrderAction } from "./actions";
import type { CartLine, PublicBranch, PublicMenu, PublicProduct } from "./types";

function readableOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return lum > 0.45 ? "#111827" : "#FFFFFF";
}

function useDeviceId() {
  const [id, setId] = useState<string>("");
  useEffect(() => {
    let v = "";
    try {
      v = localStorage.getItem("menusaas.device") ?? "";
      if (!/^[0-9a-f-]{36}$/.test(v)) {
        v = crypto.randomUUID();
        localStorage.setItem("menusaas.device", v);
      }
    } catch {
      v = crypto.randomUUID();
    }
    setId(v); // eslint-disable-line react-hooks/set-state-in-effect -- client-only identifier
  }, []);
  return id;
}

export function MenuApp({ menu, initialBranchId, table }: {
  menu: PublicMenu; initialBranchId: string | null; table: { label: string; token: string; branchId: string } | null;
}) {
  const { d, locale } = useI18n();
  const router = useRouter();
  const t = menu.theme;
  const cur = menu.org.currency;
  const money = (m: number) => formatMoney(m, cur, locale);
  const name = (x: { name_ar: string; name_en: string | null }) => pickText(x.name_ar, x.name_en, locale);
  const branch: PublicBranch | null = menu.branches.find((b) => b.id === (table?.branchId ?? initialBranchId)) ?? (menu.branches.length === 1 ? menu.branches[0]! : null);
  const canOrder = menu.org.ordering_enabled && Boolean(branch?.accepting_orders && branch.is_open) &&
    (table ? branch!.accepts_dine_in : branch?.accepts_pickup ?? false);

  // ------------------------------------------------------------------ cart (persisted per restaurant)
  const storageKey = `menusaas.cart.${menu.org.slug}`;
  const [cart, setCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const productIndex = useMemo(() => {
    const m = new Map<string, PublicProduct>();
    for (const c of menu.categories) for (const p of c.products) m.set(p.id, p);
    return m;
  }, [menu.categories]);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as CartLine[];
      // Drop lines whose product disappeared and refresh display prices from the current menu.
      const valid = raw.filter((l) => productIndex.get(l.product_id)?.is_available).map((l) => ({
        ...l, unit_minor: unitPrice(productIndex.get(l.product_id)!, menu.modifier_groups, l.option_ids),
      }));
      setCart(valid); // eslint-disable-line react-hooks/set-state-in-effect -- restore persisted cart
    } catch { /* ignore */ }
    setHydrated(true);
  }, [storageKey, productIndex, menu.modifier_groups]);
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch { /* ignore */ }
  }, [cart, hydrated, storageKey]);

  const totals = cartTotals(cart, menu.settings.tax_rate_bps, menu.settings.prices_include_tax);

  // ------------------------------------------------------------------ UI state
  const [query, setQuery] = useState("");
  const [activeProduct, setActiveProduct] = useState<PublicProduct | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [branchOpen, setBranchOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<string | null>(menu.categories[0]?.id ?? null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const q = query.trim().toLowerCase();
  const categories = useMemo(() => menu.categories
    .map((c) => ({ ...c, products: q ? c.products.filter((p) => `${p.name_ar} ${p.name_en ?? ""} ${p.description_ar ?? ""} ${p.description_en ?? ""}`.toLowerCase().includes(q)) : c.products }))
    .filter((c) => c.products.length > 0), [menu.categories, q]);
  const featured = t.show_featured && !q ? menu.categories.flatMap((c) => c.products).filter((p) => p.is_featured) : [];
  const offers = !q ? menu.categories.flatMap((c) => c.products).filter((p) => p.sale_price_minor !== null && p.is_available) : [];

  useEffect(() => {
    const obs = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setActiveCat(visible.target.getAttribute("data-cat"));
    }, { rootMargin: "-120px 0px -60% 0px" });
    Object.values(sectionRefs.current).forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, [categories]);

  const scrollTo = (id: string) => {
    const el = sectionRefs.current[id];
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" });
  };

  function addLine(p: PublicProduct, optionIds: string[], qty: number, notes: string) {
    const key = lineKey(p.id, optionIds, notes);
    const opts = p.modifier_group_ids.flatMap((g) => menu.modifier_groups[g]?.options ?? []).filter((o) => optionIds.includes(o.id));
    setCart((c) => {
      const existing = c.find((l) => l.key === key);
      if (existing) return c.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, l.quantity + qty) } : l));
      return [...c, {
        key, product_id: p.id, quantity: qty, option_ids: optionIds, notes, name_ar: p.name_ar, name_en: p.name_en,
        unit_minor: unitPrice(p, menu.modifier_groups, optionIds), options_label: opts.map((o) => name(o)).join("، "),
      }];
    });
  }

  const langHref = (l: string) => {
    const u = new URLSearchParams();
    if (initialBranchId) u.set("b", initialBranchId);
    if (table) u.set("t", table.token);
    u.set("lang", l);
    return `?${u}`;
  };
  const tpl = t.template;
  const btnStyle = { background: t.button_color, color: readableOn(t.button_color) };
  // Dialogs render in a portal outside the themed wrapper, so they receive the variables explicitly.
  const themeVars = { ["--menu-primary" as string]: t.primary_color, ["--menu-button" as string]: t.button_color, ["--menu-bg" as string]: t.background_color } as React.CSSProperties;

  return (
    <div className="min-h-dvh pb-28" style={{ background: "var(--menu-bg)", color: readableOn(t.background_color) === "#FFFFFF" ? "#F9FAFB" : "#111827" }}>
      {/* ---------------------------------------------------------------- header */}
      <header className="relative">
        {t.show_cover && menu.org.cover_path ? (
          <div className="relative h-44 w-full sm:h-60">
            <Image src={mediaUrl(menu.org.cover_path)!} alt="" fill priority sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          </div>
        ) : (
          <div className="h-24 w-full" style={{ background: "var(--menu-primary)" }} />
        )}
        <a href={langHref(locale === "ar" ? "en" : "ar")}
          className="absolute end-3 top-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/90 px-3 text-sm font-semibold text-gray-900 shadow">
          <Globe className="size-4" aria-hidden />{locale === "ar" ? "English" : "العربية"}
        </a>
        <div className="mx-auto -mt-10 flex max-w-3xl items-end gap-3 px-4">
          {t.show_logo && (
            <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl border-4 bg-white shadow-md" style={{ borderColor: "var(--menu-bg)" }}>
              {menu.org.logo_path ? <Image src={mediaUrl(menu.org.logo_path)!} alt={menu.org.name} fill sizes="80px" className="object-cover" /> :
                <UtensilsCrossed className="m-auto size-8 h-full text-gray-400" aria-hidden />}
            </div>
          )}
          <div className="min-w-0 pb-1">
            <h1 className={cn("truncate text-2xl font-extrabold", tpl === "classic" && "tracking-wide")}>{menu.org.name}</h1>
          </div>
        </div>
        <div className="mx-auto mt-3 flex max-w-3xl flex-wrap items-center gap-2 px-4 text-sm">
          {branch ? (
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold",
              branch.is_open && branch.accepting_orders ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800")}>
              <Clock className="size-3.5" aria-hidden />
              {!branch.is_open ? d.publicMenu.closed : !branch.accepting_orders ? d.publicMenu.notAcceptingOrders : d.publicMenu.open}
            </span>
          ) : null}
          {table && branch ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 font-semibold">
              <UtensilsCrossed className="size-3.5" aria-hidden />{fmt(d.publicMenu.tableDetected, { t: table.label, b: name(branch) })}
            </span>
          ) : menu.branches.length > 0 && (
            <button type="button" onClick={() => setBranchOpen(true)} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 font-semibold">
              <MapPin className="size-3.5" aria-hidden />{branch ? name(branch) : d.publicMenu.chooseBranch}
            </button>
          )}
          {!menu.org.ordering_enabled && <span className="rounded-full bg-black/5 px-2.5 py-1">{d.publicMenu.browseOnly}</span>}
        </div>
        {(locale === "en" ? menu.settings.welcome_message_en : menu.settings.welcome_message_ar) && (
          <p className="mx-auto mt-2 max-w-3xl px-4 text-sm opacity-75">{locale === "en" ? menu.settings.welcome_message_en : menu.settings.welcome_message_ar}</p>
        )}
      </header>

      {/* ---------------------------------------------------------------- sticky search + categories */}
      <div className="sticky top-0 z-20 mt-3 border-b border-black/5 backdrop-blur" style={{ background: "color-mix(in srgb, var(--menu-bg) 92%, transparent)" }}>
        <div className="mx-auto max-w-3xl px-4 pt-2">
          {t.show_search && (
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} type="search" placeholder={d.publicMenu.search} aria-label={d.common.search}
                className="h-11 w-full rounded-xl border border-black/10 bg-white ps-9 pe-3 text-base text-gray-900 outline-none focus:border-[var(--menu-primary)]" />
            </div>
          )}
          <nav className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]" aria-label={d.nav.categories}>
            {categories.map((c) => (
              <button key={c.id} type="button" onClick={() => scrollTo(c.id)}
                className={cn("h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors", activeCat === c.id ? "" : "bg-black/5")}
                style={activeCat === c.id ? { background: "var(--menu-primary)", color: readableOn(t.primary_color) } : undefined}
                aria-current={activeCat === c.id ? "true" : undefined}>
                {name(c)}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-4">
        {featured.length > 0 && (
          <section className="mt-5" aria-labelledby="featured-h">
            <h2 id="featured-h" className="mb-2 flex items-center gap-1.5 text-lg font-bold"><Star className="size-5" style={{ color: "var(--menu-primary)" }} aria-hidden />{d.publicMenu.featured}</h2>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {featured.map((p) => (
                <button key={p.id} type="button" onClick={() => setActiveProduct(p)} disabled={!p.is_available}
                  className="w-40 shrink-0 snap-start overflow-hidden rounded-2xl bg-white text-start text-gray-900 shadow-sm disabled:opacity-60">
                  <div className="relative aspect-square bg-gray-100">
                    {p.image_path && <Image src={mediaUrl(p.image_path)!} alt="" fill sizes="160px" className="object-cover" />}
                  </div>
                  <div className="p-2.5">
                    <p className="line-clamp-1 text-sm font-semibold">{name(p)}</p>
                    <p className="text-sm font-bold tabular" style={{ color: "var(--menu-primary)" }}>{money(p.sale_price_minor ?? p.price_minor)}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {offers.length > 0 && (
          <section className="mt-5" aria-labelledby="offers-h">
            <h2 id="offers-h" className="mb-2 flex items-center gap-1.5 text-lg font-bold"><Flame className="size-5 text-orange-500" aria-hidden />{d.publicMenu.offers}</h2>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {offers.map((p) => (
                <button key={p.id} type="button" onClick={() => setActiveProduct(p)}
                  className="flex w-64 shrink-0 items-center gap-3 rounded-2xl bg-white p-2 text-start text-gray-900 shadow-sm">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                    {p.image_path && <Image src={mediaUrl(p.image_path)!} alt="" fill sizes="64px" className="object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-sm font-semibold">{name(p)}</p>
                    <p className="text-sm"><b className="tabular" style={{ color: "var(--menu-primary)" }}>{money(p.sale_price_minor!)}</b> <s className="text-xs text-gray-400 tabular">{money(p.price_minor)}</s></p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {categories.length === 0 && <p className="py-16 text-center opacity-60">{d.publicMenu.noResults}</p>}

        {categories.map((c) => (
          <section key={c.id} data-cat={c.id} ref={(el) => { sectionRefs.current[c.id] = el; }} className="mt-7 scroll-mt-28" aria-labelledby={`cat-${c.id}`}>
            <h2 id={`cat-${c.id}`} className={cn("mb-3 text-xl font-extrabold", tpl === "classic" && "flex items-center gap-3 text-center before:h-px before:flex-1 before:bg-current/20 after:h-px after:flex-1 after:bg-current/20")}>
              {name(c)}
            </h2>
            {pickText(c.description_ar, c.description_en, locale) && <p className="-mt-2 mb-3 text-sm opacity-70">{pickText(c.description_ar, c.description_en, locale)}</p>}
            <div className={cn(t.product_layout === "grid" ? "grid grid-cols-2 gap-3 sm:grid-cols-3" : "flex flex-col", t.product_layout === "list" && tpl !== "modern" ? "divide-y divide-black/10" : t.product_layout === "list" && "gap-3")}>
              {c.products.map((p) => (
                <ProductCard key={p.id} p={p} layout={t.product_layout} template={tpl} money={money} name={name}
                  showCalories={t.show_calories} onOpen={() => setActiveProduct(p)} />
              ))}
            </div>
          </section>
        ))}

        {menu.org.show_branding && (
          <p className="mt-12 text-center text-xs opacity-50">
            <Link href="/" target="_blank">{d.publicMenu.poweredBy}</Link>
          </p>
        )}
      </main>

      {/* ---------------------------------------------------------------- floating cart */}
      {hydrated && totals.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setCartOpen(true)} style={btnStyle}
            className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between rounded-2xl px-4 text-base font-bold shadow-xl" data-testid="cart-bar">
            <span className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-black/15 text-sm tabular">{totals.count}</span>
              {d.publicMenu.viewCart}
            </span>
            <span className="tabular">{money(totals.total)}</span>
          </button>
        </div>
      )}

      {activeProduct && (
        <ProductSheet themeVars={themeVars} product={activeProduct} menu={menu} canOrder={menu.org.ordering_enabled} btnStyle={btnStyle} money={money} name={name}
          onClose={() => setActiveProduct(null)}
          onAdd={(ids, qty, notes) => { addLine(activeProduct, ids, qty, notes); setActiveProduct(null); }} />
      )}

      <CartSheet themeVars={themeVars} open={cartOpen} onOpenChange={setCartOpen} cart={cart} setCart={setCart} menu={menu} branch={branch} table={table}
        canOrder={canOrder} totals={totals} money={money} name={name} btnStyle={btnStyle} onPickBranch={() => setBranchOpen(true)}
        onPlaced={(token) => { setCart([]); try { localStorage.removeItem(storageKey); } catch { /* ignore */ } router.push(`/m/${menu.org.slug}/order/${token}?lang=${locale}`); }} />

      <Dialog open={branchOpen} onOpenChange={setBranchOpen}>
        <DialogContent closeLabel={d.common.close} className="text-gray-900" style={themeVars}>
          <div className="p-5">
            <DialogTitle className="mb-3">{d.publicMenu.chooseBranch}</DialogTitle>
            <ul className="space-y-2">
              {menu.branches.map((b) => (
                <li key={b.id}>
                  <a href={`?b=${b.id}&lang=${locale}`} className={cn("flex items-center gap-3 rounded-xl border p-3 hover:bg-gray-50", branch?.id === b.id && "border-[var(--menu-primary)]")}>
                    <Store className="size-5 shrink-0 text-gray-500" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{name(b)}</span>
                      {b.address && <span className="block truncate text-xs text-gray-500">{b.address}</span>}
                    </span>
                    <span className={cn("text-xs font-semibold", b.is_open && b.accepting_orders ? "text-emerald-700" : "text-red-600")}>
                      {b.is_open && b.accepting_orders ? d.publicMenu.open : d.publicMenu.closed}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductCard({ p, layout, template, money, name, showCalories, onOpen }: {
  p: PublicProduct; layout: "grid" | "list"; template: string; money: (m: number) => string;
  name: (x: { name_ar: string; name_en: string | null }) => string; showCalories: boolean; onOpen: () => void;
}) {
  const { d, locale } = useI18n();
  const desc = pickText(p.description_ar, p.description_en, locale);
  const price = (
    <span className="flex items-baseline gap-1.5">
      <b className="tabular" style={{ color: "var(--menu-primary)" }}>{money(p.sale_price_minor ?? p.price_minor)}</b>
      {p.sale_price_minor !== null && <s className="text-xs opacity-50 tabular">{money(p.price_minor)}</s>}
    </span>
  );
  const soldOut = !p.is_available && <span className="rounded-full bg-gray-900/80 px-2 py-0.5 text-[11px] font-semibold text-white">{d.publicMenu.soldOut}</span>;
  if (layout === "grid") {
    return (
      <button type="button" onClick={onOpen} disabled={!p.is_available}
        className={cn("flex flex-col overflow-hidden text-start text-gray-900 disabled:opacity-60",
          template === "modern" && "rounded-2xl bg-white shadow-sm", template === "minimal" && "rounded-xl", template === "classic" && "rounded-lg border border-black/15 bg-white")}>
        <div className={cn("relative aspect-[4/3] w-full bg-gray-100", template === "minimal" && "rounded-xl overflow-hidden")}>
          {p.image_path ? <Image src={mediaUrl(p.image_path)!} alt="" fill sizes="(max-width: 640px) 50vw, 240px" className="object-cover" loading="lazy" /> :
            <UtensilsCrossed className="m-auto size-8 h-full text-gray-300" aria-hidden />}
          <span className="absolute start-2 top-2">{soldOut}</span>
        </div>
        <div className={cn("flex flex-1 flex-col gap-1 p-2.5", template === "minimal" && "px-0.5", template === "minimal" && "text-current")}>
          <span className="line-clamp-2 text-sm font-semibold leading-snug">{name(p)}</span>
          {showCalories && p.calories !== null && <span className="text-[11px] opacity-60">{fmt(d.publicMenu.calories, { n: p.calories })}</span>}
          <span className="mt-auto text-sm">{price}</span>
        </div>
      </button>
    );
  }
  return (
    <button type="button" onClick={onOpen} disabled={!p.is_available}
      className={cn("flex w-full items-start gap-3 py-3 text-start disabled:opacity-60",
        template === "modern" && "rounded-2xl bg-white p-3 text-gray-900 shadow-sm")}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold">{name(p)}</span>{soldOut}
        </div>
        {desc && <p className="mt-0.5 line-clamp-2 text-sm opacity-70">{desc}</p>}
        <div className="mt-1.5 flex items-center gap-2 text-sm">
          {template === "classic" && <span className="h-px flex-1 border-b border-dotted border-current/40" aria-hidden />}
          {price}
          {showCalories && p.calories !== null && <span className="text-xs opacity-60">· {fmt(d.publicMenu.calories, { n: p.calories })}</span>}
        </div>
      </div>
      {p.image_path && (
        <div className={cn("relative size-24 shrink-0 overflow-hidden bg-gray-100", template === "classic" ? "rounded-md" : "rounded-xl")}>
          <Image src={mediaUrl(p.image_path)!} alt="" fill sizes="96px" className="object-cover" loading="lazy" />
        </div>
      )}
    </button>
  );
}

function ProductSheet({ themeVars, product: p, menu, canOrder, btnStyle, money, name, onClose, onAdd }: {
  themeVars: React.CSSProperties; product: PublicProduct; menu: PublicMenu; canOrder: boolean; btnStyle: React.CSSProperties; money: (m: number) => string;
  name: (x: { name_ar: string; name_en: string | null }) => string; onClose: () => void; onAdd: (ids: string[], qty: number, notes: string) => void;
}) {
  const { d, locale } = useI18n();
  const groups = p.modifier_group_ids.map((g) => menu.modifier_groups[g]).filter(Boolean) as NonNullable<PublicMenu["modifier_groups"][string]>[];
  const [selected, setSelected] = useState<string[]>(() =>
    groups.flatMap((g) => g.options.filter((o) => o.is_default && o.is_available).slice(0, g.max_select).map((o) => o.id)));
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const missing = validateSelection(p, menu.modifier_groups, selected);
  const unit = unitPrice(p, menu.modifier_groups, selected);
  const desc = pickText(p.description_ar, p.description_en, locale);

  function toggle(groupId: string, optionId: string) {
    const g = menu.modifier_groups[groupId]!;
    setSelected((s) => {
      const inGroup = g.options.map((o) => o.id);
      if (g.selection_type === "single") return [...s.filter((x) => !inGroup.includes(x)), optionId];
      if (s.includes(optionId)) return s.filter((x) => x !== optionId);
      if (s.filter((x) => inGroup.includes(x)).length >= g.max_select) return s;
      return [...s, optionId];
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent side="bottom" style={themeVars} className="mx-auto max-w-xl p-0 text-gray-900 sm:bottom-4 sm:rounded-2xl" closeLabel={d.common.close}>
        {p.image_path && (
          <div className="relative aspect-[16/10] w-full bg-gray-100">
            <Image src={mediaUrl(p.image_path)!} alt={name(p)} fill sizes="(max-width: 640px) 100vw, 576px" className="object-cover" />
          </div>
        )}
        <div className="space-y-4 p-5 pb-28">
          <div>
            <DialogTitle className="text-xl font-extrabold">{name(p)}</DialogTitle>
            {desc && <DialogDescription className="mt-1 text-sm text-gray-600">{desc}</DialogDescription>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <b className="text-lg tabular" style={{ color: "var(--menu-primary)" }}>{money(p.sale_price_minor ?? p.price_minor)}</b>
              {p.sale_price_minor !== null && <s className="text-gray-400 tabular">{money(p.price_minor)}</s>}
              {menu.theme.show_calories && p.calories !== null && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{fmt(d.publicMenu.calories, { n: p.calories })}</span>}
              {p.prep_minutes && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs"><Clock className="inline size-3" aria-hidden /> {p.prep_minutes} {d.common.minutes}</span>}
            </div>
            {p.allergens.length > 0 && <p className="mt-2 text-xs text-amber-700"><b>{d.publicMenu.allergens}:</b> {p.allergens.join("، ")}</p>}
          </div>

          {groups.map((g) => {
            const required = g.min_select > 0;
            const invalid = showErrors && missing.includes(g.id);
            return (
              <fieldset key={g.id} className={cn("rounded-xl border p-3", invalid ? "border-red-500" : "border-gray-200")}>
                <legend className="flex w-full items-center justify-between px-1">
                  <span className="font-bold">{name(g)}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", required ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600")}>
                    {required ? d.publicMenu.required : g.selection_type === "multiple" ? fmt(d.publicMenu.chooseUpTo, { n: g.max_select }) : d.common.optional}
                  </span>
                </legend>
                {g.selection_type === "multiple" && g.min_select > 0 && <p className="px-1 text-xs text-gray-500">{fmt(d.publicMenu.chooseAtLeast, { n: g.min_select })}</p>}
                <ul className="mt-1">
                  {g.options.map((o) => {
                    const checked = selected.includes(o.id);
                    return (
                      <li key={o.id}>
                        <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-1", !o.is_available && "cursor-not-allowed opacity-50")}>
                          <input type={g.selection_type === "single" ? "radio" : "checkbox"} name={g.id} checked={checked} disabled={!o.is_available}
                            onChange={() => toggle(g.id, o.id)} className="size-5" style={{ accentColor: "var(--menu-primary)" }} />
                          <span className="flex-1">{name(o)}</span>
                          <span className="text-sm text-gray-500 tabular">{o.price_minor > 0 ? `+${money(o.price_minor)}` : ""}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            );
          })}

          {canOrder && (
            <Field label={d.common.notes} htmlFor="item-notes">
              <Textarea id="item-notes" value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 200))} placeholder={d.publicMenu.notesPlaceholder} className="min-h-16 bg-white text-gray-900" />
            </Field>
          )}
        </div>

        {canOrder && p.is_available && (
          <div className="fixed inset-x-0 bottom-0 flex items-center gap-3 border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:absolute">
            <div className="flex items-center rounded-xl border border-gray-200" role="group" aria-label={d.publicMenu.quantity}>
              <button type="button" className="flex size-11 items-center justify-center" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="-"><Minus className="size-4" /></button>
              <span className="w-8 text-center font-bold tabular" aria-live="polite">{qty}</span>
              <button type="button" className="flex size-11 items-center justify-center" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="+"><Plus className="size-4" /></button>
            </div>
            <button type="button" style={btnStyle} className="flex h-12 flex-1 items-center justify-between rounded-xl px-4 font-bold"
              onClick={() => { if (missing.length) { setShowErrors(true); return; } onAdd(selected, qty, notes); }} data-testid="add-to-cart">
              <span>{d.publicMenu.addToCart}</span><span className="tabular">{money(unit * qty)}</span>
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CartSheet({ themeVars, open, onOpenChange, cart, setCart, menu, branch, table, canOrder, totals, money, name, btnStyle, onPickBranch, onPlaced }: {
  themeVars: React.CSSProperties; open: boolean; onOpenChange: (o: boolean) => void; cart: CartLine[]; setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;
  menu: PublicMenu; branch: PublicBranch | null; table: { label: string; token: string } | null; canOrder: boolean;
  totals: ReturnType<typeof cartTotals>; money: (m: number) => string; name: (x: { name_ar: string; name_en: string | null }) => string;
  btnStyle: React.CSSProperties; onPickBranch: () => void; onPlaced: (token: string) => void;
}) {
  const { d, locale } = useI18n();
  const deviceId = useDeviceId();
  const [customer, setCustomer] = useState({ name: "", phone: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // One idempotency key per checkout attempt; retried submissions reuse it so no duplicate orders.
  const idem = useRef<{ sig: string; key: string }>({ sig: "", key: "" });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("menusaas.customer") ?? "{}") as { name?: string; phone?: string };
      setCustomer((c) => ({ ...c, name: saved.name ?? "", phone: saved.phone ?? "" })); // eslint-disable-line react-hooks/set-state-in-effect -- prefill
    } catch { /* ignore */ }
  }, []);

  const setQty = (key: string, q: number) => setCart((c) => (q <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, q) } : l))));

  function submit() {
    setError(null);
    if (!branch) { onPickBranch(); return; }
    if (menu.settings.require_customer_name && !customer.name.trim()) { setError(d.errors.name_required); return; }
    if (menu.settings.require_customer_phone && !customer.phone.trim()) { setError(d.errors.phone_required); return; }
    // Same cart + details => same key (double taps / retries are deduplicated by the database).
    const sig = JSON.stringify(cart.map((l) => [l.key, l.quantity])) + JSON.stringify(customer) + branch.id;
    if (idem.current.sig !== sig) idem.current = { sig, key: crypto.randomUUID() };
    const idempotencyKey = idem.current.key;
    start(async () => {
      const r = await placeOrderAction(menu.org.slug, {
        idempotency_key: idempotencyKey, device_id: deviceId || crypto.randomUUID(),
        order_type: table ? "dine_in" : "pickup", branch_id: branch.id, table_token: table?.token,
        customer_name: customer.name || undefined, customer_phone: customer.phone || undefined,
        notes: menu.settings.allow_order_notes ? customer.notes || undefined : undefined, locale,
        items: cart.map((l) => ({ product_id: l.product_id, quantity: l.quantity, option_ids: l.option_ids, notes: l.notes || undefined })),
      });
      if (r.ok) {
        try { localStorage.setItem("menusaas.customer", JSON.stringify({ name: customer.name, phone: customer.phone })); } catch { /* ignore */ }
        onPlaced(r.token);
      } else {
        setError(r.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent side="bottom" style={themeVars} className="mx-auto max-w-xl p-0 text-gray-900 sm:bottom-4 sm:rounded-2xl" closeLabel={d.common.close}>
        <div className="p-5 pb-32">
          <DialogTitle className="mb-1 text-xl font-extrabold">{d.publicMenu.cart}</DialogTitle>
          <DialogDescription className="mb-3 text-sm text-gray-500">
            {table && branch ? fmt(d.publicMenu.tableDetected, { t: table.label, b: name(branch) }) : branch ? `${d.orderType.pickup} · ${name(branch)}` : d.publicMenu.chooseBranch}
          </DialogDescription>
          {cart.length === 0 ? (
            <div className="py-10 text-center text-gray-500"><ShoppingBag className="mx-auto mb-2 size-10" aria-hidden />{d.publicMenu.emptyCart}</div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {cart.map((l) => (
                <li key={l.key} className="flex gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{name(l)}</p>
                    {l.options_label && <p className="text-xs text-gray-500">{l.options_label}</p>}
                    {l.notes && <p className="text-xs text-amber-700">“{l.notes}”</p>}
                    <p className="mt-1 text-sm font-bold tabular">{money(l.unit_minor * l.quantity)}</p>
                  </div>
                  <div className="flex items-center self-center rounded-xl border border-gray-200">
                    <button type="button" className="flex size-10 items-center justify-center" onClick={() => setQty(l.key, l.quantity - 1)} aria-label={l.quantity === 1 ? d.publicMenu.remove : "-"}>
                      {l.quantity === 1 ? <Trash2 className="size-4 text-red-600" /> : <Minus className="size-4" />}
                    </button>
                    <span className="w-7 text-center font-bold tabular">{l.quantity}</span>
                    <button type="button" className="flex size-10 items-center justify-center" onClick={() => setQty(l.key, l.quantity + 1)} aria-label="+"><Plus className="size-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {cart.length > 0 && canOrder && (
            <div className="mt-4 space-y-3">
              <h3 className="font-bold">{d.publicMenu.yourDetails}</h3>
              <Field label={d.publicMenu.name} htmlFor="cust-name" required={menu.settings.require_customer_name}>
                <Input id="cust-name" autoComplete="name" value={customer.name} maxLength={80} className="bg-white text-gray-900" onChange={(e) => setCustomer({ ...customer, name: e.target.value })} />
              </Field>
              <Field label={d.publicMenu.phone} htmlFor="cust-phone" required={menu.settings.require_customer_phone}>
                <Input id="cust-phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={customer.phone} maxLength={20} className="bg-white text-gray-900" placeholder="05XXXXXXXX" onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} />
              </Field>
              {menu.settings.allow_order_notes && (
                <Field label={d.publicMenu.orderNotes} htmlFor="cust-notes">
                  <Textarea id="cust-notes" value={customer.notes} maxLength={500} className="min-h-16 bg-white text-gray-900" onChange={(e) => setCustomer({ ...customer, notes: e.target.value })} />
                </Field>
              )}
            </div>
          )}

          {cart.length > 0 && (
            <dl className="mt-4 space-y-1 rounded-xl bg-gray-50 p-3 text-sm">
              <div className="flex justify-between"><dt>{d.orders.subtotal}</dt><dd className="tabular">{money(totals.subtotal)}</dd></div>
              <div className="flex justify-between text-gray-500"><dt>{fmt(d.orders.tax, { rate: menu.settings.tax_rate_bps / 100 })}{menu.settings.prices_include_tax ? ` (${d.orders.taxIncluded})` : ""}</dt><dd className="tabular">{money(totals.tax)}</dd></div>
              <div className="flex justify-between text-base font-extrabold"><dt>{d.common.total}</dt><dd className="tabular">{money(totals.total)}</dd></div>
              <p className="pt-1 text-xs text-gray-500">{d.publicMenu.payAtCounter}</p>
            </dl>
          )}
          {!canOrder && cart.length > 0 && (
            <FormMessage type="info" className="mt-3">
              {!menu.org.ordering_enabled ? d.publicMenu.browseOnly : !branch ? d.publicMenu.chooseBranch : d.errors.branch_closed}
            </FormMessage>
          )}
          {error && <FormMessage className="mt-3">{error}</FormMessage>}
        </div>
        {cart.length > 0 && (
          <div className="fixed inset-x-0 bottom-0 border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:absolute">
            {!branch ? (
              <button type="button" onClick={onPickBranch} style={btnStyle} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl font-bold"><MapPin className="size-4" />{d.publicMenu.chooseBranch}</button>
            ) : (
              <button type="button" onClick={submit} disabled={!canOrder || pending} style={btnStyle} data-testid="place-order"
                className="flex h-12 w-full items-center justify-between rounded-xl px-4 font-bold disabled:opacity-50">
                <span>{pending ? d.publicMenu.placing : d.publicMenu.placeOrder}</span><span className="tabular">{money(totals.total)}</span>
              </button>
            )}
          </div>
        )}
        <button type="button" onClick={() => onOpenChange(false)} className="sr-only"><X />{d.common.close}</button>
      </DialogContent>
    </Dialog>
  );
}
