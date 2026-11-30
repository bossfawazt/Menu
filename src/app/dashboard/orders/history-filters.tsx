"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { Input, NativeSelect } from "@/components/ui/input";

export function HistoryFilters({ branches }: { branches: { id: string; name: string }[] }) {
  const { d } = useI18n();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    n.set("tab", "history");
    n.delete("page");
    if (v) n.set(k, v); else n.delete(k);
    router.replace(`${pathname}?${n}`);
  };
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      <Input type="search" inputMode="numeric" placeholder="#1024" defaultValue={sp.get("q") ?? ""} className="h-10 w-32" aria-label={d.common.search}
        onKeyDown={(e) => e.key === "Enter" && set("q", e.currentTarget.value.replace(/\D/g, ""))} />
      <NativeSelect className="h-10 w-auto" value={sp.get("status") ?? ""} onChange={(e) => set("status", e.target.value)} aria-label={d.common.status}>
        <option value="">{d.common.all}</option>
        {(["new", "accepted", "preparing", "ready", "completed"] as const).map((s) => <option key={s} value={s}>{d.orderStatus[s]}</option>)}
        <option value="cancelled">{d.orders.filters.cancelled}</option>
      </NativeSelect>
      {branches.length > 1 && (
        <NativeSelect className="h-10 w-auto" value={sp.get("branch") ?? ""} onChange={(e) => set("branch", e.target.value)} aria-label={d.common.branch}>
          <option value="">{d.common.allBranches}</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </NativeSelect>
      )}
    </div>
  );
}
