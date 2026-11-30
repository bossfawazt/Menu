"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ACTIVE_ORG_COOKIE, getMemberships } from "@/server/auth";
import { createClient } from "@/lib/supabase/server";

export async function switchOrgAction(orgId: string) {
  const memberships = await getMemberships();
  if (!memberships.some((m) => m.org_id === orgId)) return;
  (await cookies()).set(ACTIVE_ORG_COOKIE, orgId, {
    path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}

export async function markNotificationReadAction(id: string) {
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
}

export async function markAllNotificationsReadAction() {
  const supabase = await createClient();
  await supabase.rpc("mark_all_notifications_read");
  revalidatePath("/dashboard/notifications");
}
