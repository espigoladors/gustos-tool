import { createClient } from "@supabase/supabase-js";

/**
 * Client con secret key (bypassa RLS) para operaciones administrativas
 * (invitaciones, crear storage folders, etc.)
 * SOLO usar en Server Actions / Route Handlers.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  );
}
