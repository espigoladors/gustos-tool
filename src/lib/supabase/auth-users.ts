import type { SupabaseClient, User } from "@supabase/supabase-js";

const PER_PAGE = 1000;

/**
 * Busca un usuario de Auth por email recorriendo todas las páginas de
 * `listUsers` (la API de administración no ofrece búsqueda directa por email
 * y, sin paginar, solo devuelve los primeros 50 usuarios).
 * Requiere un cliente con secret key (`createAdminClient`).
 */
export async function findAuthUserByEmail(
  admin: SupabaseClient,
  email: string
): Promise<User | null> {
  const target = email.trim().toLowerCase();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: PER_PAGE,
    });
    if (error || !data) return null;
    const match = data.users.find((u) => u.email?.toLowerCase() === target);
    if (match) return match;
    if (data.users.length < PER_PAGE) return null;
  }
}
