"use server";
import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { getI18n } from "@/i18n/server";
import type { ActionResult } from "@/server/action";
import { rateLimit } from "@/server/rate-limit";

const safeNext = (n: unknown) =>
  typeof n === "string" && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : "/dashboard";

async function clientKey(prefix: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return `${prefix}:${ip}`;
}

export async function signInAction(_: unknown, formData: FormData): Promise<ActionResult> {
  const { d } = await getI18n();
  const parsed = z
    .object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(200) })
    .safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: d.auth.invalidCredentials };
  if (!rateLimit(await clientKey("login"), 10, 60_000)) return { ok: false, error: d.errors.rate_limited };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { ok: false, error: d.auth.emailNotConfirmed };
    return { ok: false, error: d.auth.invalidCredentials };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signUpAction(_: unknown, formData: FormData): Promise<ActionResult<{ email: string }>> {
  const { d } = await getI18n();
  const parsed = z
    .object({
      fullName: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email().max(200),
      password: z.string().min(8).max(200),
    })
    .safeParse({ fullName: formData.get("fullName"), email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.path[0] === "password" ? d.auth.passwordHint : d.errors.validation;
    return { ok: false, error: d.errors.validation, fieldErrors };
  }
  if (!rateLimit(await clientKey("signup"), 5, 60_000)) return { ok: false, error: d.errors.rate_limited };

  const supabase = await createClient();
  const next = safeNext(formData.get("next") || "/onboarding");
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
      data: { full_name: parsed.data.fullName },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, error: d.auth.weakPassword };
    if (error.code === "user_already_exists") return { ok: false, error: d.auth.userExists };
    return { ok: false, error: error.message };
  }
  // Supabase returns a user with no identities when the email is already registered (anti-enumeration).
  if (data.user && data.user.identities?.length === 0) return { ok: false, error: d.auth.userExists };
  return { ok: true, data: { email: parsed.data.email } };
}

export async function resendConfirmationAction(email: string): Promise<ActionResult> {
  const { d } = await getI18n();
  if (!z.string().email().safeParse(email).success) return { ok: false, error: d.errors.invalid_email };
  if (!rateLimit(await clientKey("resend"), 3, 60_000)) return { ok: false, error: d.errors.rate_limited };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=/onboarding` },
  });
  return error ? { ok: false, error: d.errors.rate_limited } : { ok: true, data: undefined };
}

export async function requestPasswordResetAction(_: unknown, formData: FormData): Promise<ActionResult> {
  const { d } = await getI18n();
  const email = z.string().trim().email().safeParse(formData.get("email"));
  if (!email.success) return { ok: false, error: d.errors.invalid_email };
  if (!rateLimit(await clientKey("reset"), 3, 60_000)) return { ok: false, error: d.errors.rate_limited };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${siteUrl()}/auth/callback?next=/reset-password`,
  });
  // Always succeed (no account enumeration).
  return { ok: true, data: undefined };
}

export async function updatePasswordAction(_: unknown, formData: FormData): Promise<ActionResult> {
  const { d } = await getI18n();
  const pw = z.string().min(8).max(200).safeParse(formData.get("password"));
  if (!pw.success) return { ok: false, error: d.auth.passwordHint };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return { ok: false, error: error.code === "weak_password" ? d.auth.weakPassword : d.auth.linkExpired };
  redirect("/dashboard");
}
