import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export function UpgradePrompt({ title, body, cta, canUpgrade }: { title: string; body: string; cta: string; canUpgrade: boolean }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-border bg-surface px-6 py-14 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-warning-soft text-warning-foreground">
        <Lock className="size-6" aria-hidden />
      </span>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {canUpgrade && (
        <Button asChild className="mt-5">
          <Link href="/dashboard/subscription">{cta}</Link>
        </Button>
      )}
    </div>
  );
}
