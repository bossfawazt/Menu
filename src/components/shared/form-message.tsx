import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function FormMessage({ type = "error", children, className }: { type?: "error" | "success" | "info"; children: React.ReactNode; className?: string }) {
  if (!children) return null;
  const Icon = type === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
        type === "error" && "bg-danger-soft text-danger-foreground",
        type === "success" && "bg-primary-soft text-primary-soft-foreground",
        type === "info" && "bg-info-soft text-info-foreground",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
