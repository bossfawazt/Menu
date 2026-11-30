import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const ACTIVE_ORG_COOKIE = "active_org";

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export async function requireUser(next?: string) {
  const user = await getUser();
  if (!user) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return user;
}

export const getPlatformRole = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("platform_staff")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();
  return data?.is_active ? data.role : null;
});

export type Membership = {
  id: string;
  org_id: string;
  role_key: string;
  all_branches: boolean;
  org: {
    id: string;
    name: string;
    slug: string;
    status: "active" | "suspended";
    logo_path: string | null;
    timezone: string;
    currency: string;
    suspension_reason: string | null;
    onboarding_completed_at: string | null;
  };
};

export const getMemberships = cache(async (): Promise<Membership[]> => {
  const user = await getUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("organization_members")
    .select(
      "id, org_id, role_key, all_branches, status, org:organizations!inner(id, name, slug, status, logo_path, timezone, currency, suspension_reason, onboarding_completed_at)",
    )
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at");
  return (data ?? []) as unknown as Membership[];
});

export async function getActiveOrgId() {
  return (await cookies()).get(ACTIVE_ORG_COOKIE)?.value ?? null;
}
