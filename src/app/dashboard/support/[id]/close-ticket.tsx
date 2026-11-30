"use client";
import { useI18n } from "@/i18n/client";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { closeTicketAction } from "@/features/support/actions";

export function CloseTicket({ id }: { id: string }) {
  const { d } = useI18n();
  const { pending, run } = useAction();
  return <Button variant="outline" size="sm" loading={pending} onClick={() => run(() => closeTicketAction(id), { success: d.common.saved })}>{d.support.closeTicket}</Button>;
}
