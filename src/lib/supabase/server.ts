import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { publicEnv } from "./env";

/**
 * Supabase client bound to the current user's session (cookies).
 * Every query runs with the user's JWT, so PostgreSQL RLS is always enforced.
 * There is intentionally NO service-role client in the request path.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = publicEnv();
  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are refreshed by proxy.ts instead.
        }
      },
    },
  });
}

/** Anonymous client for public RPCs (menu, ordering, tracking). */
export async function createAnonClient() {
  const { createClient: create } = await import("@supabase/supabase-js");
  const { url, anonKey } = publicEnv();
  return create<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
