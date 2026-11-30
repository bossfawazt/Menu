"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_ORG_COOKIE, requireUser } from "@/server/auth";
import { fail, ok, validationFail, type ActionResult } from "@/server/action";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  business_type: z.enum(["restaurant", "cafe", "bakery", "sweets", "juices", "food_truck", "other"]),
  country_code: z.enum(["SA", "AE", "KW", "QA", "BH", "OM"]),
  city: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/),
  branch_name: z.string().trim().min(1).max(80),
  branch_address: z.string().trim().max(300).optional(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/),
  plan_code: z.string().regex(/^[a-z0-9_]{2,30}$/),
  start_trial: z.boolean(),
  billing_cycle: z.enum(["monthly", "yearly"]).default("monthly"),
});

export type OnboardingInput = z.input<typeof schema>;

export async function checkSlugAction(slug: string): Promise<boolean> {
  await requireUser();
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug)) return false;
  const supabase = await createClient();
  const { data } = await supabase.rpc("slug_available", { p_slug: slug });
  return Boolean(data);
}

export async function createOrganizationAction(input: OnboardingInput): Promise<ActionResult<{ orgId: string; slug: string }>> {
  await requireUser();
  const parsed = schema.safeParse({ ...input, phone: input.phone?.replace(/[\s-]/g, "") });
  if (!parsed.success) return validationFail(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organization", { p: parsed.data });
  if (error) return fail(error.message);
  const r = data as { org_id: string; slug: string };
  (await cookies()).set(ACTIVE_ORG_COOKIE, r.org_id, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  return ok({ orgId: r.org_id, slug: r.slug });
}

export async function setOrgLogoAction(orgId: string, path: string): Promise<ActionResult> {
  await requireUser();
  if (!path.startsWith(`${orgId}/`)) return fail("forbidden");
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update({ logo_path: path }).eq("id", orgId);
  return error ? fail(error.message) : ok(undefined);
}
