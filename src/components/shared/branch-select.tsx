"use client";
import { useI18n } from "@/i18n/client";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

export function BranchSelect({
  branches, all, ids, onAll, onIds, label,
}: {
  branches: { id: string; name: string }[];
  all: boolean;
  ids: string[];
  onAll: (v: boolean) => void;
  onIds: (v: string[]) => void;
  label: string;
}) {
  const { d } = useI18n();
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <label className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2.5 text-sm">
        {d.common.allBranches}
        <Switch checked={all} onCheckedChange={onAll} />
      </label>
      {!all && (
        <div className="grid gap-1 sm:grid-cols-2">
          {branches.map((b) => (
            <label key={b.id} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-muted">
              <Checkbox
                checked={ids.includes(b.id)}
                onCheckedChange={(c) => onIds(c ? [...ids, b.id] : ids.filter((x) => x !== b.id))}
              />
              {b.name}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
