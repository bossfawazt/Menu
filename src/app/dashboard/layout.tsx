import Link from "next/link";
import { AlertTriangle, Clock } from "lucide-react";
import { getOrgContext } from "@/server/org-context";
import { getPlatformRole } from "@/server/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { formatDate } from "@/lib/format";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getOrgContext();
  const { d, locale } = await getI18n();
  const supabase = await createClient();
  const [platformRole, { count: unread }] = await Promise.all([
    getPlatformRole(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", ctx.userId).is("read_at", null),
  ]);
  const e = ctx.entitlements;
  const banner =
    ctx.org.status === "suspended"
      ? { tone: "danger" as const, text: d.dashboard.suspendedBanner + (ctx.org.suspension_reason ? ` — ${ctx.org.suspension_reason}` : "") }
      : e.state === "grace" && e.grace_ends_at
        ? { tone: "warning" as const, text: fmt(d.dashboard.graceBanner, { date: formatDate(e.grace_ends_at, locale, ctx.org.timezone) }) }
        : e.state === "expired" && e.subscribed_plan_id !== e.plan.id
          ? { tone: "warning" as const, text: d.dashboard.expiredBanner }
          : e.state === "trialing" && e.trial_ends_at
            ? { tone: "info" as const, text: fmt(d.dashboard.trialBanner, { date: formatDate(e.trial_ends_at, locale, ctx.org.timezone) }) }
            : null;

  return (
    <DashboardShell
      orgs={ctx.memberships.map((m) => ({ id: m.org.id, name: m.org.name, slug: m.org.slug }))}
      activeOrgId={ctx.orgId}
      userId={ctx.userId}
      userEmail={ctx.email}
      roleLabel={d.roles[ctx.role as keyof typeof d.roles] ?? ctx.role}
      permissions={[...ctx.permissions]}
      features={e.features}
      isPlatformStaff={Boolean(platformRole)}
      unreadCount={unread ?? 0}
    >
      {banner && (
        <div
          role="status"
          className={
            banner.tone === "danger"
              ? "mb-4 flex items-start gap-2 rounded-xl bg-danger-soft p-3 text-sm text-danger-foreground"
              : banner.tone === "warning"
                ? "mb-4 flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-sm text-warning-foreground"
                : "mb-4 flex items-start gap-2 rounded-xl bg-info-soft p-3 text-sm text-info-foreground"
          }
        >
          {banner.tone === "info" ? <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <span className="flex-1">{banner.text}</span>
          {ctx.can("billing.manage") && ctx.org.status === "active" && (
            <Link href="/dashboard/subscription" className="font-semibold underline">{d.common.upgradeCta}</Link>
          )}
        </div>
      )}
      {children}
    </DashboardShell>
  );
}
