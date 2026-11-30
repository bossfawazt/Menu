"use client";
import { useRouter } from "next/navigation";
import { useAction } from "@/lib/use-action";
import { Button } from "@/components/ui/button";
import { acceptInvitationAction } from "@/features/staff/actions";

export function AcceptButton({ token, label }: { token: string; label: string }) {
  const router = useRouter();
  const { pending, run } = useAction();
  return (
    <Button className="mt-5 w-full" loading={pending} onClick={() => run(() => acceptInvitationAction(token), { onSuccess: () => router.push("/dashboard") })}>
      {label}
    </Button>
  );
}
