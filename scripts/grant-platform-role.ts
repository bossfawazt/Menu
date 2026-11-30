/**
 * Grants (or revokes) a platform staff role. Runs from a trusted machine with the service key.
 *   pnpm admin:grant owner@example.com platform_owner
 *   pnpm admin:grant support@example.com platform_support
 *   pnpm admin:grant someone@example.com revoke
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

config({ path: ".env.local", quiet: true });
const [email, role = "platform_owner"] = process.argv.slice(2);
if (!email || !["platform_owner", "platform_support", "revoke"].includes(role)) {
  console.error("usage: pnpm admin:grant <email> [platform_owner|platform_support|revoke]");
  process.exit(1);
}
const admin = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const { data: profile } = await admin.from("profiles").select("id").eq("email", email.toLowerCase()).maybeSingle();
if (!profile) {
  console.error(`No user with email ${email}. The user must sign up and verify their email first.`);
  process.exit(1);
}
if (role === "revoke") {
  await admin.from("platform_staff").delete().eq("user_id", profile.id);
  console.log(`Revoked platform role for ${email}`);
} else {
  const { error } = await admin.from("platform_staff").upsert({ user_id: profile.id, role: role as "platform_owner" | "platform_support", is_active: true });
  if (error) throw error;
  console.log(`Granted ${role} to ${email}`);
}
