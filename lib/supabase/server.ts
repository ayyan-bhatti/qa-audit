import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { env, flags } from "@/lib/env";

let client: SupabaseClient | null = null;

/**
 * Service-role Supabase client — SERVER ONLY. Bypasses RLS, so it must never be
 * imported into a client component or leak into the browser bundle. Returns null
 * when Supabase isn't configured (local dev falls back to in-memory stores).
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!flags.hasSupabase) return null;
  if (!client) {
    client = createClient(env.supabaseUrl!, env.supabaseServiceRoleKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
