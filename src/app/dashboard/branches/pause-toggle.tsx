"use client";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Switch } from "@/components/ui/switch";
import { setAcceptingOrdersAction } from "@/features/branches/actions";

export function PauseToggle({ id, accepting }: { id: string; accepting: boolean }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <Switch checked={accepting} disabled={pending} onCheckedChange={(v) => run(() => setAcceptingOrdersAction(id, v), { success: v ? d.branches.resumeOrders : d.branches.pauseOrders })} />
      {accepting ? d.branches.acceptingOrders : d.branches.paused}
    </label>
  );
}
