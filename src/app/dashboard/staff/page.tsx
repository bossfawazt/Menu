import { requirePermission } from "@/server/org-context";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { pickText } from "@/lib/format";
import { siteUrl } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shared/page-header";
import { UpgradePrompt } from "@/components/shared/feature-gate";
import { StaffManager } from "./staff-manager";

export const metadata = { title: "الموظفون" };

export default async function StaffPage() {
  const ctx = await requirePermission("staff.manage");
  const { d, locale } = await getI18n();
  if (!ctx.has("staff_management")) {
    return (
      <>
        <PageHeader title={d.staff.title} description={d.staff.subtitle} />
        <UpgradePrompt title={d.staff.title} body={d.common.upgradeRequired} cta={d.common.upgradeCta} canUpgrade={ctx.can("billing.manage")} />
      </>
    );
  }
  const supabase = await createClient();
  const [{ data: members }, { data: invites }, { data: branches }, { data: roles }] = await Promise.all([
    supabase.from("organization_members").select("id, user_id, role_key, status, all_branches, created_at, branch_members(branch_id), profile:profiles!organization_members_profile_fk(full_name, email)")
      .eq("org_id", ctx.orgId).order("created_at"),
    supabase.from("invitations").select("id, email, role_key, expires_at, token").eq("org_id", ctx.orgId).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()),
    supabase.from("branches").select("id, name_ar, name_en").eq("org_id", ctx.orgId).is("deleted_at", null).order("sort_order"),
    supabase.from("roles").select("key, rank, branch_scoped").eq("scope", "organization").order("rank", { ascending: false }),
  ]);
  const myRank = roles?.find((r) => r.key === ctx.role)?.rank ?? 0;
  const limit = ctx.entitlements.plan.max_staff;
  return (
    <>
      <PageHeader title={d.staff.title} description={limit ? fmt(d.staff.usage, { used: ctx.entitlements.usage.staff, limit }) : d.staff.subtitle} />
      <StaffManager
        currentUserId={ctx.userId}
        members={(members ?? []).map((m) => ({
          id: m.id, user_id: m.user_id, role: m.role_key, status: m.status, all_branches: m.all_branches,
          branch_ids: m.branch_members.map((b) => b.branch_id),
          name: (m.profile as unknown as { full_name: string | null; email: string | null } | null)?.full_name ?? null,
          email: (m.profile as unknown as { email: string | null } | null)?.email ?? "",
        }))}
        invites={(invites ?? []).map((i) => ({ ...i, link: `${siteUrl()}/invite/${i.token}` }))}
        branches={(branches ?? []).map((b) => ({ id: b.id, name: pickText(b.name_ar, b.name_en, locale) }))}
        assignableRoles={(roles ?? []).filter((r) => r.rank < myRank && r.key !== "restaurant_owner").map((r) => ({ key: r.key, branchScoped: r.branch_scoped }))}
      />
    </>
  );
}
