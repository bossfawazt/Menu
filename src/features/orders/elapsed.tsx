"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Minutes since a timestamp, updated every 15s. Turns amber/red as the order ages. */
export function Elapsed({ since, warnAt = 10, alertAt = 20, className }: { since: string; warnAt?: number; alertAt?: number; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000));
  const tone = mins >= alertAt ? "bg-danger text-white" : mins >= warnAt ? "bg-warning text-black" : "bg-surface-muted text-foreground";
  return (
    <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-sm font-bold tabular", tone, className)} aria-label={`${mins} min`}>
      {String(Math.floor(mins / 60)).padStart(1, "0")}:{String(mins % 60).padStart(2, "0")}
    </span>
  );
}
