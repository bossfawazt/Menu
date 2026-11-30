"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, ChefHat, Clock, PackageCheck, Receipt, XCircle } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { formatMoney, formatTime, pickText } from "@/lib/format";
import { mediaUrl } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import { getTrackingAction } from "./tracking-action";

export type Tracking = {
  order_number: number; status: "new" | "accepted" | "preparing" | "ready" | "completed" | "rejected" | "cancelled";
  order_type: "dine_in" | "pickup"; payment_status: string; table_label: string | null; branch_name: string | null;
  subtotal_minor: number; discount_minor: number; tax_minor: number; total_minor: number; prices_include_tax: boolean; tax_rate_bps: number;
  currency: string; created_at: string; accepted_at: string | null; preparing_at: string | null; ready_at: string | null; completed_at: string | null;
  org: { name: string; slug: string; logo_path: string | null };
  items: { name_ar: string; name_en: string | null; quantity: number; line_total_minor: number; notes: string | null; modifiers: { name_ar: string; name_en: string | null }[] }[];
};

const steps = ["new", "accepted", "preparing", "ready", "completed"] as const;
const icons = { new: Receipt, accepted: CheckCircle2, preparing: ChefHat, ready: PackageCheck, completed: CheckCircle2 };

export function OrderTracker({ initial, token }: { initial: Tracking; token: string }) {
  const { d, locale } = useI18n();
  const [o, setO] = useState(initial);
  const final = ["completed", "rejected", "cancelled"].includes(o.status);

  // Polling with a secret token: no realtime channel is exposed to anonymous users.
  useEffect(() => {
    if (final) return;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const next = (await getTrackingAction(token)) as Tracking | null;
      if (next) setO(next);
    };
    const t = setInterval(tick, 5000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [token, final]);

  const current = steps.indexOf(o.status as (typeof steps)[number]);
  const money = (m: number) => formatMoney(m, o.currency, locale);
  return (
    <main className="mx-auto max-w-lg px-4 py-6">
      <div className="flex items-center gap-3">
        {o.org.logo_path && <Image src={mediaUrl(o.org.logo_path)!} alt="" width={48} height={48} className="size-12 rounded-xl object-cover" />}
        <div>
          <p className="font-bold">{o.org.name}</p>
          <p className="text-sm text-muted-foreground">{o.branch_name}{o.table_label ? ` · ${fmt(d.orders.table, { t: o.table_label })}` : ` · ${d.orders.pickup}`}</p>
        </div>
      </div>

      <section className="mt-5 rounded-2xl border border-border bg-surface p-5 text-center shadow-card" aria-live="polite">
        <p className="text-sm text-muted-foreground">{d.publicMenu.orderNumber}</p>
        <p className="text-5xl font-extrabold tabular" data-testid="order-number">#{o.order_number}</p>
        <p className="mt-2 text-lg font-bold" data-testid="order-status">
          {o.status === "rejected" ? <span className="text-danger">{d.publicMenu.rejected}</span>
            : o.status === "cancelled" ? <span className="text-danger">{d.publicMenu.cancelled}</span>
            : o.status === "ready" ? <span className="text-primary">{o.order_type === "pickup" ? d.publicMenu.readyPickup : d.publicMenu.readyTable}</span>
            : d.publicMenu.statusSteps[o.status as (typeof steps)[number]]}
        </p>
        {!final && <p className="mt-1 text-xs text-muted-foreground">{d.publicMenu.trackHint}</p>}
      </section>

      {current >= 0 && (
        <ol className="mt-5 grid grid-cols-5 gap-1" aria-label="progress">
          {steps.map((s, i) => {
            const Icon = icons[s];
            const done = i <= current;
            return (
              <li key={s} className="flex flex-col items-center gap-1 text-center">
                <span className={cn("flex size-10 items-center justify-center rounded-full", done ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted-foreground", i === current && !final && "animate-pulse-ring")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className={cn("text-[11px] leading-tight", done ? "font-semibold" : "text-muted-foreground")}>{d.publicMenu.statusSteps[s]}</span>
              </li>
            );
          })}
        </ol>
      )}
      {(o.status === "rejected" || o.status === "cancelled") && <XCircle className="mx-auto mt-4 size-10 text-danger" aria-hidden />}

      <section className="mt-6 rounded-2xl border border-border bg-surface p-4">
        <p className="mb-2 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="size-3.5" aria-hidden />{formatTime(o.created_at, locale)}</p>
        <ul className="divide-y divide-border">
          {o.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-3 py-2 text-sm">
              <div>
                <p><b className="tabular">{i.quantity}×</b> {pickText(i.name_ar, i.name_en, locale)}</p>
                {i.modifiers.length > 0 && <p className="text-xs text-muted-foreground">{i.modifiers.map((m) => pickText(m.name_ar, m.name_en, locale)).join("، ")}</p>}
              </div>
              <span className="tabular">{money(i.line_total_minor)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-border pt-2 text-sm">
          {o.discount_minor > 0 && <div className="flex justify-between text-primary"><dt>{d.orders.discount}</dt><dd className="tabular">−{money(o.discount_minor)}</dd></div>}
          <div className="flex justify-between text-muted-foreground"><dt>{fmt(d.orders.tax, { rate: o.tax_rate_bps / 100 })}{o.prices_include_tax ? ` (${d.orders.taxIncluded})` : ""}</dt><dd className="tabular">{money(o.tax_minor)}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>{d.common.total}</dt><dd className="tabular">{money(o.total_minor)}</dd></div>
        </dl>
      </section>
      <Link href={`/m/${o.org.slug}?lang=${locale}`} className="mt-5 flex h-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">{d.publicMenu.backToMenu}</Link>
    </main>
  );
}
