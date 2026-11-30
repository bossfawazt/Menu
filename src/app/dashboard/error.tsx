"use client";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { d } = useI18n();
  useEffect(() => {
    console.error(JSON.stringify({ level: "error", event: "dashboard.render_error", digest: error.digest, message: error.message }));
  }, [error]);
  return (
    <div className="flex flex-col items-center rounded-2xl border border-border bg-surface px-6 py-14 text-center">
      <AlertTriangle className="mb-3 size-10 text-danger" aria-hidden />
      <p className="font-semibold">{d.common.unknownError}</p>
      {error.digest && <p className="mt-1 text-xs text-muted-foreground" dir="ltr">ref: {error.digest}</p>}
      <Button className="mt-4" onClick={reset}>{d.common.retry}</Button>
    </div>
  );
}
