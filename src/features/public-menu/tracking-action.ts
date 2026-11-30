"use server";
import { createAnonClient } from "@/lib/supabase/server";

export async function getTrackingAction(token: string) {
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  const supabase = await createAnonClient();
  const { data } = await supabase.rpc("get_order_tracking", { p_token: token });
  return data;
}
