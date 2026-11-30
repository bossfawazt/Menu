"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BellRing, Maximize, Minimize, Volume2, Wifi, WifiOff } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";
import { pickText } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useLiveOrders } from "@/features/orders/use-live-orders";
import { OrderActions } from "@/features/orders/order-actions";
import { Elapsed } from "@/features/orders/elapsed";
import type { OrderRow } from "@/features/orders/queries";

const BRANCH_KEY = "kds.branch";

function useChime() {
  const ctxRef = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const enable = useCallback(() => {
    // Browsers require a user gesture before audio can play.
    ctxRef.current ??= new AudioContext();
    void ctxRef.current.resume();
    setEnabled(true);
  }, []);
  const play = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || !enabled) return;
    [0, 0.22].forEach((offset, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = i === 0 ? 880 : 1320;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + offset);
      o.stop(ctx.currentTime + offset + 0.4);
    });
  }, [enabled]);
  return { enabled, enable, play };
}

export function KdsBoard({ orgId, orgName, branches, canManage }: { orgId: string; orgName: string; branches: { id: string; name: string }[]; canManage: boolean }) {
  const { d, locale } = useI18n();
  const [branch, setBranch] = useState<string>("");
  const [full, setFull] = useState(false);
  const [flash, setFlash] = useState(false);
  const chime = useChime();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(BRANCH_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore per-device preference
      if (saved && branches.some((b) => b.id === saved)) setBranch(saved);
    } catch { /* storage unavailable */ }
  }, [branches]);

  const onNew = useCallback(() => {
    chime.play();
    setFlash(true);
    setTimeout(() => setFlash(false), 2500);
  }, [chime]);

  const { orders, connected, lastSync, resync } = useLiveOrders({ orgId, statuses: ["new", "accepted", "preparing", "ready"], branchId: branch || null, onNew });

  useEffect(() => {
    const h = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  const cols: { key: string; title: string; match: (o: OrderRow) => boolean; tone: string }[] = [
    { key: "new", title: d.kds.newCol, match: (o) => o.status === "new" || o.status === "accepted", tone: "border-t-info" },
    { key: "preparing", title: d.kds.preparingCol, match: (o) => o.status === "preparing", tone: "border-t-warning" },
    { key: "ready", title: d.kds.readyCol, match: (o) => o.status === "ready", tone: "border-t-primary" },
  ];

  return (
    <div className={cn("flex min-h-dvh flex-col bg-background", flash && "animate-pulse-ring")}>
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <Button asChild variant="ghost" size="icon-sm"><Link href="/dashboard" aria-label={d.common.back}><ArrowRight className="ltr:rotate-180" aria-hidden /></Link></Button>
        <h1 className="min-w-0 truncate text-lg font-bold">{d.kds.title} <span className="hidden font-normal text-muted-foreground sm:inline">· {orgName}</span></h1>
        <span role="status" className={cn("ms-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", connected ? "bg-primary-soft text-primary-soft-foreground" : "bg-danger-soft text-danger-foreground")}>
          {connected ? <Wifi className="size-3.5" aria-hidden /> : <WifiOff className="size-3.5" aria-hidden />}
          {connected ? d.kds.synced : d.kds.offline}
        </span>
        {lastSync && <span className="hidden text-xs text-muted-foreground sm:inline">{fmt(d.kds.lastSync, { t: lastSync.toLocaleTimeString(locale === "ar" ? "ar-SA-u-nu-latn" : "en-GB") })}</span>}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
          {branches.length > 1 && (
            <NativeSelect className="h-10 w-auto" value={branch} aria-label={d.common.branch}
              onChange={(e) => { setBranch(e.target.value); try { localStorage.setItem(BRANCH_KEY, e.target.value); } catch { /* ignore */ } }}>
              <option value="">{d.common.allBranches}</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </NativeSelect>
          )}
          <Button variant={chime.enabled ? "secondary" : "default"} onClick={chime.enable} disabled={chime.enabled}>
            {chime.enabled ? <Volume2 aria-hidden /> : <BellRing aria-hidden />}{chime.enabled ? d.kds.soundOn : d.kds.enableSound}
          </Button>
          <Button variant="outline" size="icon" aria-label={full ? d.kds.exitFullscreen : d.kds.fullscreen}
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
            {full ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <div className="grid flex-1 gap-3 overflow-hidden p-3 md:grid-cols-3">
        {cols.map((c) => {
          const list = orders.filter(c.match);
          return (
            <section key={c.key} className={cn("flex min-h-0 flex-col rounded-xl border border-t-4 border-border bg-surface-muted/50", c.tone)} aria-label={c.title}>
              <h2 className="flex items-center justify-between px-3 py-2 text-base font-bold">
                {c.title}<span className="rounded-full bg-surface px-2.5 py-0.5 text-sm tabular">{list.length}</span>
              </h2>
              <div className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
                {list.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{d.kds.empty}</p>}
                {list.map((o) => (
                  <article key={o.id} className={cn("rounded-xl border border-border bg-surface p-3 shadow-card", o.status === "new" && "ring-2 ring-info")}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-2xl font-extrabold tabular">#{o.order_number}</p>
                        <p className="text-sm font-semibold text-muted-foreground">
                          {o.order_type === "dine_in" ? fmt(d.orders.table, { t: o.table_label ?? "" }) : d.orders.pickup}
                          {branches.length > 1 && ` · ${o.branch_name}`}
                        </p>
                      </div>
                      <Elapsed since={o.status === "preparing" && o.preparing_at ? o.preparing_at : o.created_at} className="text-base" />
                    </div>
                    <ul className="my-3 space-y-1.5">
                      {o.order_items.map((i) => (
                        <li key={i.id} className="text-base">
                          <span className="me-1 inline-block min-w-7 rounded bg-surface-muted px-1 text-center font-bold tabular">{i.quantity}</span>
                          <span className="font-semibold">{pickText(i.name_ar, i.name_en, locale)}</span>
                          {i.order_item_modifiers.length > 0 && <span className="block ps-9 text-sm text-muted-foreground">+ {i.order_item_modifiers.map((m) => pickText(m.option_name_ar, m.option_name_en, locale)).join("، ")}</span>}
                          {i.notes && <span className="block ps-9 text-sm font-semibold text-warning-foreground">⚠ {i.notes}</span>}
                        </li>
                      ))}
                    </ul>
                    {o.notes && <p className="mb-3 rounded-lg bg-warning-soft p-2 text-sm font-semibold text-warning-foreground">{o.notes}</p>}
                    <OrderActions id={o.id} status={o.status} canManage={canManage} canUpdate size="xl" onDone={resync} />
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
