import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import { UsersTable, type UserWithEmail, type PendingInvitation } from "./users-table";

export default async function UsersPage() {
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const admin = createAdminClient();

  // Solo usuarios de centros escolares (sin superadmins)
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, school_id, created_at, schools ( id, name )")
    .eq("role", "school")
    .order("created_at", { ascending: false });

  // Obtener emails desde auth.users (requiere service_role)
  const { data: authData } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const emailMap = new Map(authData?.users.map((u) => [u.id, u.email ?? ""]));

  // Fusionar perfiles con emails
  const users: UserWithEmail[] = (profiles ?? []).map((p) => {
    const school = Array.isArray(p.schools) ? p.schools[0] : p.schools;
    return {
      id: p.id,
      full_name: p.full_name,
      email: emailMap.get(p.id) ?? "",
      school_id: p.school_id,
      school_name: (school as { id: string; name: string } | null)?.name ?? null,
      created_at: p.created_at,
    };
  });

  // Escuelas para el select del dialog
  const { data: schools } = await supabase
    .from("schools")
    .select("*")
    .order("name", { ascending: true });

  // Invitaciones pendientes (role=school, sin aceptar)
  const { data: pendingRaw } = await admin
    .from("invitation_tokens")
    .select("id, email, full_name, school_id, expires_at, created_at, schools ( id, name )")
    .eq("role", "school")
    .is("accepted_at", null)
    .order("created_at", { ascending: false });

  const pending: PendingInvitation[] = (pendingRaw ?? []).map((p) => {
    const school = Array.isArray(p.schools) ? p.schools[0] : p.schools;
    return {
      id: p.id as string,
      email: p.email as string,
      full_name: p.full_name as string,
      school_id: p.school_id as string | null,
      school_name: (school as { id: string; name: string } | null)?.name ?? null,
      expires_at: p.expires_at as string,
      created_at: p.created_at as string,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="size-5 text-[#1C2F3C]" />
        <h1 className="page-title">{t("users_title")}</h1>
      </div>

      <UsersTable users={users} schools={schools ?? []} pending={pending} />
    </div>
  );
}
