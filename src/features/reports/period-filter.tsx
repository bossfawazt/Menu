"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function PeriodFilter({ branches, showYear = false }: { branches: { id: string; name: string }[]; showYear?: boolean }) {
  const { d } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const period = sp.get("period") ?? "today";

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  const options: [string, string][] = [
    ["today", d.common.today], ["7d", d.common.last7], ["30d", d.common.last30], ["month", d.common.thisMonth],
    ...(showYear ? ([["year", d.common.thisYear]] as [string, string][]) : []), ["custom", d.common.custom],
  ];

  return (
    <div className="flex flex-wrap items-end gap-2 no-print" aria-busy={pending}>
      <label className="sr-only" htmlFor="period">{d.reports.period}</label>
      <NativeSelect id="period" className="h-10 w-auto" value={period} onChange={(e) => update({ period: e.target.value })}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </NativeSelect>
      {period === "custom" && (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            update({ from: String(f.get("from") || ""), to: String(f.get("to") || "") });
          }}
        >
          <Input type="date" name="from" defaultValue={sp.get("from") ?? ""} className="h-10 w-auto" aria-label={d.common.from} required />
          <Input type="date" name="to" defaultValue={sp.get("to") ?? ""} className="h-10 w-auto" aria-label={d.common.to} required />
          <Button type="submit" size="sm" variant="outline">{d.common.apply}</Button>
        </form>
      )}
      {branches.length > 1 && (
        <>
          <label className="sr-only" htmlFor="branch">{d.common.branch}</label>
          <NativeSelect id="branch" className="h-10 w-auto" value={sp.get("branch") ?? ""} onChange={(e) => update({ branch: e.target.value || null })}>
            <option value="">{d.common.allBranches}</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </NativeSelect>
        </>
      )}
    </div>
  );
}
