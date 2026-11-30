"use client";
import { Check } from "lucide-react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/features/org/actions";

export function MarkRead({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="ghost" size="icon-sm" aria-label="✓" disabled={pending} onClick={() => start(async () => { await markNotificationReadAction(id); router.refresh(); })}><Check aria-hidden /></Button>;
}
export function MarkAllRead() {
  const { d } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="outline" loading={pending} onClick={() => start(async () => { await markAllNotificationsReadAction(); router.refresh(); })}>{d.notifications.markAllRead}</Button>;
}
