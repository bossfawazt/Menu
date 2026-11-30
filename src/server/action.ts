import "server-only";
import type { z } from "zod";
import { errorMessage, getI18n } from "@/i18n/server";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function fail(code: string | null | undefined): Promise<{ ok: false; error: string }> {
  const { d } = await getI18n();
  // Postgres raised errors carry our code as the message (e.g. "plan_limit:products").
  const normalized = code?.split("\n")[0]?.trim();
  return { ok: false, error: errorMessage(d, normalized) };
}

export async function validationFail(error: z.ZodError): Promise<{ ok: false; error: string; fieldErrors: Record<string, string> }> {
  const { d } = await getI18n();
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: d.errors.validation, fieldErrors };
}

export function ok<T>(data: T): { ok: true; data: T } {
  return { ok: true, data };
}

/** Structured server log line (JSON) — picked up by Vercel / any log drain. */
export function logEvent(level: "info" | "warn" | "error", event: string, data: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, event, ts: new Date().toISOString(), ...data });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}
