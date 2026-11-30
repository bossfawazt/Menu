"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { createAnonClient } from "@/lib/supabase/server";
import { dictionaries, errorMessage } from "@/i18n/server";
import { rateLimit } from "@/server/rate-limit";
import { logEvent } from "@/server/action";

const payloadSchema = z.object({
  idempotency_key: z.string().uuid(),
  device_id: z.string().uuid(),
  order_type: z.enum(["dine_in", "pickup"]),
  branch_id: z.string().uuid(),
  table_token: z.string().regex(/^[0-9a-f]{24}$/).optional(),
  customer_name: z.string().trim().max(80).optional(),
  customer_phone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
  locale: z.enum(["ar", "en"]),
  // Only ids/quantities/notes are sent. Prices are never sent or trusted.
  items: z.array(z.object({
    product_id: z.string().uuid(),
    quantity: z.number().int().min(1).max(99),
    option_ids: z.array(z.string().uuid()).max(50),
    notes: z.string().trim().max(200).optional(),
  })).min(1).max(50),
});

export type PlaceOrderPayload = z.input<typeof payloadSchema>;

export async function placeOrderAction(slug: string, payload: PlaceOrderPayload):
  Promise<{ ok: true; token: string; orderNumber: number } | { ok: false; error: string; code?: string }> {
  const locale = payload?.locale === "en" ? "en" : "ar";
  const d = dictionaries[locale];
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success || !/^[a-z0-9-]{3,40}$/.test(slug)) return { ok: false, error: d.errors.validation };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!rateLimit(`order:${ip}`, 15, 60_000)) return { ok: false, error: d.errors.rate_limited, code: "rate_limited" };

  const supabase = await createAnonClient();
  const { data, error } = await supabase.rpc("place_order", { p_slug: slug, p: parsed.data });
  if (error) {
    logEvent("warn", "order.rejected", { slug, code: error.message });
    return { ok: false, error: errorMessage(d, error.message), code: error.message };
  }
  const r = data as { order_number: number; public_token: string; duplicate: boolean };
  logEvent("info", "order.placed", { slug, order_number: r.order_number, duplicate: r.duplicate });
  return { ok: true, token: r.public_token, orderNumber: r.order_number };
}
