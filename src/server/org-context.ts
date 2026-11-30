import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getActiveOrgId, getMemberships, requireUser, type Membership } from "./auth";

export type Permission =
  | "org.manage" | "billing.manage" | "staff.manage" | "branches.manage" | "menu.manage" | "tables.manage"
  | "theme.manage" | "orders.view" | "orders.update_status" | "orders.manage" | "kds.use" | "reports.view"
  | "support.use";

export type FeatureKey =
  | "online_orders" | "kds" | "staff_management" | "basic_reports" | "advanced_reports" | "branch_reports"
  | "advanced_customization" | "basic_customization" | "advanced_permissions" | "remove_branding";

export type Entitlements = {
  plan: { id: string; code: string; name_ar: string; name_en: string; max_branches: number | null; max_products: number | null; max_staff: number | null };
  subscribed_plan_id: string;
  state: "trialing" | "active" | "grace" | "expired";
  status: string;
  billing_cycle: "monthly" | "yearly";
  current_period_end: string | null;
  trial_ends_at: string | null;
  grace_ends_at: string | null;
  cancel_at_period_end: boolean;
  trial_used: boolean;
  pending_plan_id: string | null;
  features: FeatureKey[];
  usage: { branches: number; products: number; staff: number };
};

export type OrgContext = {
  userId: string;
  email: string;
  membership: Membership;
  org: Membership["org"];
  orgId: string;
  role: string;
  permissions: Set<Permission>;
  entitlements: Entitlements;
  memberships: Membership[];
  can: (p: Permission) => boolean;
  has: (f: FeatureKey) => boolean;
};

/**
 * Resolves the active organization for the signed-in user. The active org cookie is only a
 * preference: it is validated against the user's memberships (and RLS enforces it again).
 */
export const getOrgContext = cache(async (): Promise<OrgContext> => {
  const user = await requireUser("/dashboard");
  const memberships = await getMemberships();
  if (memberships.length === 0) redirect("/onboarding");
  const preferred = await getActiveOrgId();
  const membership = memberships.find((m) => m.org_id === preferred) ?? memberships[0]!;

  const supabase = await createClient();
  const [{ data: perms }, { data: ent, error: entError }] = await Promise.all([
    supabase.from("role_permissions").select("permission_key").eq("role_key", membership.role_key),
    supabase.rpc("get_org_entitlements", { p_org: membership.org_id }),
  ]);
  if (entError) throw new Error(entError.message);
  const permissions = new Set((perms ?? []).map((p) => p.permission_key as Permission));
  const entitlements = ent as unknown as Entitlements;
  const features = new Set(entitlements.features);

  return {
    userId: user.id,
    email: user.email ?? "",
    membership,
    org: membership.org,
    orgId: membership.org_id,
    role: membership.role_key,
    permissions,
    entitlements,
    memberships,
    can: (p) => permissions.has(p),
    has: (f) => features.has(f),
  };
});

/** Use at the top of pages/actions: redirects (pages) when the permission is missing. */
export async function requirePermission(p: Permission) {
  const ctx = await getOrgContext();
  if (!ctx.can(p)) redirect("/dashboard?denied=1");
  return ctx;
}
