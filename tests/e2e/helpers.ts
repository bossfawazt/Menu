import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import type { Database } from "../../src/lib/supabase/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("E2E tests only run against local Supabase");
export const admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export const MAILPIT = "http://127.0.0.1:54324";
export const uid = () => randomUUID().slice(0, 8);

/** Reads the newest email for an address from the local Mailpit inbox and returns the first link. */
export async function latestEmailLink(email: string, timeoutMs = 20_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const json = (await res.json()) as { messages: { ID: string }[] };
    if (json.messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${json.messages[0]!.ID}`)).json()) as { HTML: string; Text: string };
      const m = /href="([^"]+)"/.exec(msg.HTML) ?? /(https?:\/\/\S+)/.exec(msg.Text);
      if (m) return m[1]!.replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email for ${email}`);
}

export async function createOwner(planCode = "pro") {
  const email = `e2e-${uid()}@test.menusaas.local`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "E2E Owner" } });
  if (error) throw error;
  const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email, password });
  const slug = `e2e-${uid()}`;
  const { data: org, error: oe } = await client.rpc("create_organization", { p: { name: "مطعم الاختبار", slug, business_type: "restaurant", country_code: "SA", city: "الرياض", phone: "+966500000000", branch_name: "الفرع الرئيسي", plan_code: "free", start_trial: false } });
  if (oe) throw oe;
  const { data: plan } = await admin.from("plans").select("id").eq("code", planCode).single();
  await admin.from("subscriptions").update({ plan_id: plan!.id, status: "active", current_period_end: new Date(Date.now() + 30 * 864e5).toISOString() }).eq("org_id", (org as { org_id: string }).org_id);
  return { email, password, slug, userId: data.user.id, orgId: (org as { org_id: string }).org_id, branchId: (org as { branch_id: string }).branch_id };
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
  await page.waitForURL(/\/(dashboard|onboarding)/);
}
