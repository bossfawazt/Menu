"use client";
import Image from "next/image";
import { useState } from "react";
import { ExternalLink, Lock, Search, UtensilsCrossed } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { formatMoney } from "@/lib/format";
import { mediaUrl } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormMessage } from "@/components/shared/form-message";
import { ImageInput } from "@/features/uploads/image-input";
import { saveThemeAction, type ThemeInput } from "@/features/settings/actions";

const PRESETS: Record<ThemeInput["template"], Partial<ThemeInput>> = {
  modern: { primary_color: "#059669", button_color: "#059669", background_color: "#F8FAFC", product_layout: "grid" },
  minimal: { primary_color: "#111827", button_color: "#111827", background_color: "#FFFFFF", product_layout: "list" },
  classic: { primary_color: "#7C2D12", button_color: "#7C2D12", background_color: "#FDF8F0", product_layout: "list" },
};
const FONTS = { ibm_plex: "IBM Plex Sans Arabic", tajawal: "Tajawal", cairo: "Cairo", almarai: "Almarai" } as const;

type Sample = { id: string; name: string; price: number; image_path: string | null; calories: number | null; category: string };

export function ThemeEditor({ orgId, slug, currency, orgName, advanced, canBrand, initialTheme, initialBranding, sample }: {
  orgId: string; slug: string; currency: string; orgName: string; advanced: boolean; canBrand: boolean; initialTheme: ThemeInput;
  initialBranding: { logo_path: string | null; cover_path: string | null; welcome_ar: string; welcome_en: string }; sample: Sample[];
}) {
  const { d, locale } = useI18n();
  const { pending, run } = useAction();
  const [t, setT] = useState(initialTheme);
  const [b, setB] = useState(initialBranding);
  const set = <K extends keyof ThemeInput>(k: K, v: ThemeInput[K]) => setT((s) => ({ ...s, [k]: v }));
  const lockIcon = !advanced && <Lock className="ms-1 inline size-3.5 text-muted-foreground" aria-label={d.common.upgradeRequired} />;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        {!advanced && <FormMessage type="info">{d.customize.advancedLocked}</FormMessage>}
        <Card>
          <CardHeader><CardTitle>{d.customize.template}</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-3 gap-2">
            {(["modern", "minimal", "classic"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={t.template === k}
                onClick={() => setT((s) => ({ ...s, template: k, ...(advanced ? PRESETS[k] : { primary_color: PRESETS[k].primary_color! }) }))}
                className={cn("rounded-xl border p-3 text-sm font-semibold", t.template === k ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border hover:bg-surface-muted")}>
                <span className="mx-auto mb-2 block h-10 w-full rounded-md" style={{ background: `linear-gradient(135deg, ${PRESETS[k].primary_color} 0 45%, ${PRESETS[k].background_color} 45%)` }} aria-hidden />
                {d.customize.templates[k]}
              </button>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{d.customize.colors}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            {([["primary_color", d.customize.primaryColor, false], ["button_color", d.customize.buttonColor, true], ["background_color", d.customize.backgroundColor, true]] as const).map(([k, label, adv]) => (
              <Field key={k} label={<>{label}{adv && lockIcon}</>} htmlFor={k}>
                <div className="flex items-center gap-2">
                  <input id={k} type="color" value={t[k]} disabled={adv && !advanced} onChange={(e) => set(k, e.target.value.toUpperCase())}
                    className="h-11 w-14 cursor-pointer rounded-lg border border-input bg-surface p-1 disabled:opacity-50" />
                  <Input value={t[k]} dir="ltr" disabled={adv && !advanced} maxLength={7} aria-label={label}
                    onChange={(e) => /^#[0-9A-Fa-f]{0,6}$/.test(e.target.value) && set(k, e.target.value.toUpperCase())} />
                </div>
              </Field>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label={<>{d.customize.font}{lockIcon}</>} htmlFor="font">
              <NativeSelect id="font" value={t.font} disabled={!advanced} onChange={(e) => set("font", e.target.value as ThemeInput["font"])}>
                {Object.entries(FONTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </NativeSelect>
            </Field>
            <Field label={<>{d.customize.layout}{lockIcon}</>} htmlFor="layout">
              <NativeSelect id="layout" value={t.product_layout} disabled={!advanced} onChange={(e) => set("product_layout", e.target.value as "grid" | "list")}>
                <option value="grid">{d.customize.grid}</option>
                <option value="list">{d.customize.list}</option>
              </NativeSelect>
            </Field>
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium">{d.customize.elements}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {([["show_cover", d.customize.showCover, false], ["show_logo", d.customize.showLogo, false], ["show_search", d.customize.showSearch, true], ["show_calories", d.customize.showCalories, true], ["show_featured", d.customize.showFeatured, true]] as const).map(([k, label, adv]) => (
                  <label key={k} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
                    <span>{label}{adv && lockIcon}</span>
                    <Switch checked={t[k]} disabled={adv && !advanced} onCheckedChange={(v) => set(k, v)} />
                  </label>
                ))}
              </div>
            </fieldset>
          </CardContent>
        </Card>
        {canBrand && (
          <Card>
            <CardContent className="space-y-4">
              <ImageInput orgId={orgId} folder="branding" value={b.logo_path} onChange={(p) => setB({ ...b, logo_path: p })} label={d.customize.logo} />
              <ImageInput orgId={orgId} folder="branding" value={b.cover_path} onChange={(p) => setB({ ...b, cover_path: p })} label={d.customize.cover} aspect="wide" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={d.customize.welcomeAr} htmlFor="w-ar"><Textarea id="w-ar" value={b.welcome_ar} maxLength={300} onChange={(e) => setB({ ...b, welcome_ar: e.target.value })} className="min-h-16" /></Field>
                <Field label={d.customize.welcomeEn} htmlFor="w-en"><Textarea id="w-en" dir="ltr" value={b.welcome_en} maxLength={300} onChange={(e) => setB({ ...b, welcome_en: e.target.value })} className="min-h-16" /></Field>
              </div>
            </CardContent>
          </Card>
        )}
        <div className="flex gap-2">
          <Button loading={pending} onClick={() => run(() => saveThemeAction(t, canBrand ? b : undefined), { success: d.customize.published })}>{d.customize.publish}</Button>
          <Button asChild variant="outline"><a href={`/m/${slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />{d.nav.viewMenu}</a></Button>
        </div>
      </div>

      {/* Live preview */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <p className="mb-2 text-sm font-semibold text-muted-foreground">{d.customize.preview}</p>
        <div className="mx-auto w-[320px] overflow-hidden rounded-[2rem] border-8 border-gray-900 shadow-xl" aria-label={d.customize.preview}>
          <div className="h-[560px] overflow-y-auto" style={{ background: t.background_color, fontFamily: t.font === "ibm_plex" ? undefined : FONTS[t.font] }}>
            {t.show_cover && (b.cover_path ? (
              <div className="relative h-28"><Image src={mediaUrl(b.cover_path)!} alt="" fill sizes="320px" className="object-cover" /></div>
            ) : <div className="h-20" style={{ background: t.primary_color }} />)}
            <div className="flex items-end gap-2 px-3" style={{ marginTop: t.show_cover ? -24 : 12 }}>
              {t.show_logo && (
                <div className="relative size-14 overflow-hidden rounded-xl border-4 bg-white" style={{ borderColor: t.background_color }}>
                  {b.logo_path ? <Image src={mediaUrl(b.logo_path)!} alt="" fill sizes="56px" className="object-cover" /> : <UtensilsCrossed className="m-auto h-full size-6 text-gray-400" />}
                </div>
              )}
              <p className="pb-1 text-lg font-extrabold text-gray-900">{orgName}</p>
            </div>
            {t.show_search && <div className="mx-3 mt-3 flex h-9 items-center gap-2 rounded-lg border border-black/10 bg-white px-2 text-xs text-gray-400"><Search className="size-3.5" />{d.publicMenu.search}</div>}
            <div className="mt-3 flex gap-1.5 px-3">
              {[...new Set(sample.map((s) => s.category))].slice(0, 3).map((c, i) => (
                <span key={c} className="rounded-full px-3 py-1 text-xs font-semibold" style={i === 0 ? { background: t.primary_color, color: "#fff" } : { background: "rgba(0,0,0,.06)" }}>{c}</span>
              ))}
            </div>
            <div className={cn("mt-3 px-3 pb-20", t.product_layout === "grid" ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2")}>
              {sample.length === 0 && <p className="col-span-2 py-8 text-center text-xs text-gray-500">{d.products.empty}</p>}
              {sample.map((p) => (
                <div key={p.id} className={cn("overflow-hidden text-gray-900", t.template === "modern" && "rounded-xl bg-white shadow-sm", t.template === "classic" && "rounded-md border border-black/15 bg-white",
                  t.product_layout === "list" && "flex items-center gap-2 p-2")}>
                  <div className={cn("relative bg-gray-100", t.product_layout === "grid" ? "aspect-[4/3]" : "size-12 shrink-0 rounded-lg overflow-hidden")}>
                    {p.image_path && <Image src={mediaUrl(p.image_path)!} alt="" fill sizes="150px" className="object-cover" />}
                  </div>
                  <div className={t.product_layout === "grid" ? "p-2" : "min-w-0"}>
                    <p className="truncate text-xs font-semibold">{p.name}</p>
                    <p className="text-xs font-bold" style={{ color: t.primary_color }}>{formatMoney(p.price, currency, locale)}</p>
                    {t.show_calories && p.calories !== null && <p className="text-[10px] text-gray-500">{p.calories} kcal</p>}
                  </div>
                </div>
              ))}
            </div>
            <div className="sticky bottom-2 mx-3 flex h-10 items-center justify-center rounded-xl text-xs font-bold" style={{ background: t.button_color, color: "#fff" }}>{d.publicMenu.viewCart}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
