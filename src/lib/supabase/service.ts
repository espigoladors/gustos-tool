import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase con secret key.
 * Bypassa RLS — usar SOLO en server actions y API routes.
 * Nunca exponer al cliente.
 */
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}
