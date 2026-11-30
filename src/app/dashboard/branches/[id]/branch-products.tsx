"use client";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { setProductBranchAvailabilityAction } from "@/features/branches/actions";

export function BranchProducts({ branchId, products }: { branchId: string; products: { id: string; name: string; available: boolean }[] }) {
  const { d } = useI18n();
  const { run } = useAction();
  const [q, setQ] = useState("");
  const list = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  if (products.length === 0) return <p className="text-sm text-muted-foreground">{d.products.empty}</p>;
  return (
    <>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.products.searchPlaceholder} className="mb-2 h-10" aria-label={d.common.search} />
      <ul className="max-h-96 divide-y divide-border overflow-y-auto">
        {list.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span className="truncate">{p.name}</span>
            <Switch checked={p.available} aria-label={p.name} onCheckedChange={(v) => run(() => setProductBranchAvailabilityAction(p.id, branchId, v))} />
          </li>
        ))}
      </ul>
    </>
  );
}
