"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/server/org-context";
import { fail, ok, type ActionResult } from "@/server/action";

async function tCtx() {
  const ctx = await getOrgContext();
  if (!ctx.can("tables.manage")) return null;
  return { ctx, supabase: await createClient() };
}
const uuid = z.string().uuid();

function done() {
  revalidatePath("/dashboard/tables");
  revalidatePath("/dashboard/qr");
}

export async function createTablesAction(branchId: string, input: { label?: string; seats?: number | null; count?: number; startAt?: number; prefix?: string }): Promise<ActionResult<{ created: number }>> {
  const c = await tCtx();
  if (!c || !uuid.safeParse(branchId).success) return fail("forbidden");
  const s = z.object({
    label: z.string().trim().min(1).max(40).optional(),
    seats: z.number().int().min(1).max(100).nullable().optional(),
    count: z.number().int().min(1).max(200).optional(),
    startAt: z.number().int().min(0).max(99999).optional(),
    prefix: z.string().trim().max(20).optional(),
  }).safeParse(input);
  if (!s.success) return fail("validation");
  type Row = { org_id: string; branch_id: string; label: string; number: number | null; seats: number | null };
  const rows: Row[] = s.data.count
    ? Array.from({ length: s.data.count }, (_, i) => {
        const n = (s.data.startAt ?? 1) + i;
        return { org_id: c.ctx.orgId, branch_id: branchId, label: `${s.data.prefix ?? ""}${n}`.trim(), number: n, seats: s.data.seats ?? null };
      })
    : [{ org_id: c.ctx.orgId, branch_id: branchId, label: s.data.label ?? "1", number: null, seats: s.data.seats ?? null }];
  const { data, error } = await c.supabase.from("restaurant_tables").insert(rows).select("id");
  if (error) return fail(error.code === "23505" ? "validation" : error.message);
  const { error: qe } = await c.supabase.from("qr_codes").insert(data.map((t) => ({ org_id: c.ctx.orgId, kind: "table" as const, branch_id: branchId, table_id: t.id })));
  if (qe) return fail(qe.message);
  done();
  return ok({ created: data.length });
}

export async function updateTableAction(id: string, patch: { label?: string; seats?: number | null; is_active?: boolean }): Promise<ActionResult> {
  const c = await tCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const s = z.object({ label: z.string().trim().min(1).max(40).optional(), seats: z.number().int().min(1).max(100).nullable().optional(), is_active: z.boolean().optional() }).safeParse(patch);
  if (!s.success) return fail("validation");
  const { error } = await c.supabase.from("restaurant_tables").update(s.data).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.code === "23505" ? "validation" : error.message);
  if (s.data.is_active !== undefined) await c.supabase.from("qr_codes").update({ is_active: s.data.is_active }).eq("table_id", id).eq("org_id", c.ctx.orgId);
  done();
  return ok(undefined);
}

export async function deleteTableAction(id: string): Promise<ActionResult> {
  const c = await tCtx();
  if (!c || !uuid.safeParse(id).success) return fail("forbidden");
  const { error } = await c.supabase.from("restaurant_tables").update({ deleted_at: new Date().toISOString(), is_active: false }).eq("id", id).eq("org_id", c.ctx.orgId);
  if (error) return fail(error.message);
  await c.supabase.from("qr_codes").delete().eq("table_id", id).eq("org_id", c.ctx.orgId);
  done();
  return ok(undefined);
}

export async function createBranchQrAction(branchId: string): Promise<ActionResult> {
  const c = await tCtx();
  if (!c || !uuid.safeParse(branchId).success) return fail("forbidden");
  const { error } = await c.supabase.from("qr_codes").insert({ org_id: c.ctx.orgId, kind: "branch", branch_id: branchId, label: "Branch" });
  if (error) return fail(error.message);
  done();
  return ok(undefined);
}

/** Replace a QR token (e.g. printed card leaked). The old code stops working immediately. */
export async function regenerateQrAction(qrId: string): Promise<ActionResult> {
  const c = await tCtx();
  if (!c || !uuid.safeParse(qrId).success) return fail("forbidden");
  const { data: q } = await c.supabase.from("qr_codes").select("*").eq("id", qrId).eq("org_id", c.ctx.orgId).single();
  if (!q) return fail("forbidden");
  const { error: de } = await c.supabase.from("qr_codes").delete().eq("id", qrId).eq("org_id", c.ctx.orgId);
  if (de) return fail(de.message);
  const { error } = await c.supabase.from("qr_codes").insert({ org_id: c.ctx.orgId, kind: q.kind, branch_id: q.branch_id, table_id: q.table_id, label: q.label });
  if (error) return fail(error.message);
  done();
  return ok(undefined);
}
