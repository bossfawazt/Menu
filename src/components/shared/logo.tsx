import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#064E3B" />
      <path d="M16 44V22l10 12 6-7 6 7 10-12v22" fill="none" stroke="#ECFDF5" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="16" r="3.5" fill="#34D399" />
    </svg>
  );
}

export function Logo({ href = "/", className, light = false }: { href?: string; className?: string; light?: boolean }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-bold text-lg", className)} aria-label="MenusaaS">
      <LogoMark />
      <span dir="ltr" className={light ? "text-white" : "text-foreground"}>
        Menu<span className={light ? "text-emerald-300" : "text-primary"}>saaS</span>
      </span>
    </Link>
  );
}
