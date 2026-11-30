import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";

/** QR entry point: resolves the opaque token server-side, then opens the menu. */
export async function GET(request: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const supabase = await createAnonClient();
  const { data } = await supabase.rpc("resolve_qr", { p_token: token });
  const r = data as { slug: string; kind: string; branch_id: string | null; table_id: string | null } | null;
  if (!r?.slug) return NextResponse.redirect(new URL("/?qr=invalid", request.nextUrl.origin));
  const url = new URL(`/m/${r.slug}`, request.nextUrl.origin);
  if (r.branch_id) url.searchParams.set("b", r.branch_id);
  if (r.kind === "table") url.searchParams.set("t", token);
  return NextResponse.redirect(url);
}
