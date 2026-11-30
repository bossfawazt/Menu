"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Input, NativeSelect } from "@/components/ui/input";

export function AdminFilters({ statuses, plans }: { statuses?: [string, string][]; plans?: [string, string][] }) {
  const { d } = useI18n();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    n.delete("page");
    if (v) n.set(k, v); else n.delete(k);
    router.replace(`${pathname}?${n}`);
  };
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" defaultValue={sp.get("q") ?? ""} placeholder={d.common.search} className="h-10 w-56 ps-9" aria-label={d.common.search}
          onKeyDown={(e) => e.key === "Enter" && set("q", e.currentTarget.value.trim())} />
      </div>
      {statuses && (
        <NativeSelect className="h-10 w-auto" value={sp.get("status") ?? ""} onChange={(e) => set("status", e.target.value)} aria-label={d.common.status}>
          <option value="">{d.common.all}</option>
          {statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </NativeSelect>
      )}
      {plans && (
        <NativeSelect className="h-10 w-auto" value={sp.get("plan") ?? ""} onChange={(e) => set("plan", e.target.value)} aria-label={d.admin.restaurants.plan}>
          <option value="">{d.common.all}</option>
          {plans.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </NativeSelect>
      )}
    </div>
  );
}
