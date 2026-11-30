"use client";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { NativeSelect } from "@/components/ui/input";
import { updateTicketAction } from "@/features/admin/actions";

export function TicketControls({ id, status, priority }: { id: string; status: string; priority: string }) {
  const { d } = useI18n();
  const { run, pending } = useAction();
  return (
    <div className="flex gap-2">
      <NativeSelect className="h-10 w-auto" value={priority} disabled={pending} aria-label={d.admin.support.setPriority} onChange={(e) => run(() => updateTicketAction(id, null, e.target.value), { success: d.common.saved })}>
        {Object.entries(d.support.priority).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </NativeSelect>
      <NativeSelect className="h-10 w-auto" value={status} disabled={pending} aria-label={d.admin.support.setStatus} onChange={(e) => run(() => updateTicketAction(id, e.target.value, null), { success: d.common.saved })}>
        {Object.entries(d.support.status).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </NativeSelect>
    </div>
  );
}
