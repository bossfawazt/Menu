"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type Result = { ok: true; data?: unknown } | { ok: false; error: string };

/** Runs a server action with a pending state, toasts the outcome and refreshes server data. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function run(fn: () => Promise<Result>, opts: { success?: string; refresh?: boolean; onSuccess?: () => void } = {}) {
    return new Promise<boolean>((resolve) => {
      start(async () => {
        try {
          const r = await fn();
          if (r.ok) {
            if (opts.success) toast.success(opts.success);
            opts.onSuccess?.();
            if (opts.refresh !== false) router.refresh();
            resolve(true);
          } else {
            toast.error(r.error);
            resolve(false);
          }
        } catch {
          toast.error("Error");
          resolve(false);
        }
      });
    });
  }
  return { pending, run };
}
