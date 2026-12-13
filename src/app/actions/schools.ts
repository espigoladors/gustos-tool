"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServiceClient } from "@/lib/supabase/service";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createInvitation } from "@/app/actions/invitations";
import { materializeTemplatesForSchool } from "@/app/actions/period-templates";
import {
  createSchoolSchema,
  updateSchoolSchema,
  inviteUserSchema,
  type CreateSchoolInput,
  type UpdateSchoolInput,
  type InviteUserInput,
} from "@/lib/schemas/school";
import type { ActionResult, School } from "@/types";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export async function createSchool(
  input: CreateSchoolInput
): Promise<ActionResult<School>> {
  const parsed = createSchoolSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { city, province } = parsed.data;
  const location = city && province ? `${city}, ${province}` : city ?? province ?? null;

  const { data, error } = await supabase
    .from("schools")
    .insert({
      name: parsed.data.name,
      postal_code: parsed.data.postal_code,
      autonomous_community: parsed.data.autonomous_community,
      province: parsed.data.province,
      city: parsed.data.city,
      location,
      kitchen_type: parsed.data.kitchen_type,
      language: parsed.data.language,
      default_student_diners: parsed.data.default_student_diners,
      default_adult_diners: parsed.data.default_adult_diners,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Create storage folders
  const folderResult = await createStorageFolders(data.id, data.name);
  if (!folderResult.success) {
    // School created but storage failed — not fatal, log and continue
    console.error("Storage folder creation failed:", folderResult.error);
  }

  // Update school with storage_path
  const storagePath = `schools/${slugify(data.name)}_${data.id}`;
  await supabase
    .from("schools")
    .update({ storage_path: storagePath })
    .eq("id", data.id);

  // Auto-asignar los periodos de cuantificación desde las plantillas de curso.
  // No bloqueante: si falla, la escuela queda creada y los periodos se pueden
  // aplicar luego desde /admin/periods o el detalle de la escuela.
  try {
    await materializeTemplatesForSchool(data.id);
  } catch (e) {
    console.error("Period templates materialization failed:", e);
  }

  revalidatePath("/admin/schools");
  return { success: true, data: { ...data, storage_path: storagePath } };
}

export async function updateSchool(
  input: UpdateSchoolInput
): Promise<ActionResult<School>> {
  const parsed = updateSchoolSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { id, city, province, ...rest } = parsed.data;
  const location =
    city && province
      ? `${city}, ${province}`
      : city ?? province ?? undefined;

  const updates = {
    ...rest,
    ...(city !== undefined && { city }),
    ...(province !== undefined && { province }),
    ...(location !== undefined && { location }),
    updated_at: new Date().toISOString(),
  };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("schools")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/schools");
  revalidatePath(`/admin/schools/${id}`);
  return { success: true, data };
}

async function requireSuperadmin(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "superadmin") {
    return { ok: false, error: "Acceso denegado: se requiere rol superadmin" };
  }
  return { ok: true, userId: user.id };
}

// Lista recursivamente TODOS los objetos del bucket bajo un prefijo. El bucket
// `schools` tiene subcarpetas anidadas (fotos/{period}/{record}/…), así que
// Storage no las borra en cascada: hay que recolectar cada archivo. En Supabase
// Storage las "carpetas" aparecen como entradas con `id === null`.
async function listAllStorageObjects(
  service: SupabaseClient,
  bucket: string,
  prefix: string
): Promise<string[]> {
  const out: string[] = [];
  const { data, error } = await service.storage
    .from(bucket)
    .list(prefix, { limit: 1000 });
  if (error || !data) return out;

  for (const entry of data) {
    const full = `${prefix}/${entry.name}`;
    if (entry.id === null) {
      out.push(...(await listAllStorageObjects(service, bucket, full)));
    } else {
      out.push(full);
    }
  }
  return out;
}

// Borrado COMPLETO e irreversible de una escuela (solo superadmin). El único FK
// bloqueante es profiles.school_id (RESTRICT): se borran antes los usuarios de la
// escuela vía auth.admin.deleteUser (CASCADE limpia sus profiles). Después, borrar
// la escuela arrastra en cascada periodos, registros diarios y todos sus hijos,
// documentos, invitaciones e intervenciones. El Storage no cae en cascada, así que
// se limpia aparte. Ver plan revisión 20/07 (Perfil administradora → eliminar escola).
export async function deleteSchool(id: string): Promise<ActionResult> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();

  // 1. Cargar la escuela (nombre + storage_path para la limpieza de Storage).
  const { data: school, error: schoolErr } = await service
    .from("schools")
    .select("id, name, storage_path")
    .eq("id", id)
    .single();
  if (schoolErr || !school) {
    return { success: false, error: schoolErr?.message ?? "Escuela no encontrada" };
  }

  // 2. Borrar los usuarios de la escuela (auth.users). El CASCADE de
  //    profiles.id → auth.users limpia sus perfiles y libera el FK RESTRICT
  //    profiles.school_id que, si no, bloquearía el DELETE de la escuela.
  const { data: profiles, error: profilesErr } = await service
    .from("profiles")
    .select("id")
    .eq("school_id", id);
  if (profilesErr) {
    return { success: false, error: profilesErr.message };
  }
  for (const p of profiles ?? []) {
    const { error: delUserErr } = await service.auth.admin.deleteUser(p.id);
    // "user not found" = perfil huérfano sin auth.users; no es bloqueante.
    if (delUserErr && !/not\s*found/i.test(delUserErr.message)) {
      return {
        success: false,
        error: `No se pudo eliminar un usuario de la escuela: ${delUserErr.message}`,
      };
    }
  }

  // 3. Borrar la escuela → CASCADE de todos los datos en BD.
  const { error: delErr } = await service.from("schools").delete().eq("id", id);
  if (delErr) {
    return { success: false, error: delErr.message };
  }

  // 4. Limpiar el Storage (no cae en cascada). No bloqueante: si algo falla, la
  //    escuela ya está borrada; a lo sumo quedan archivos huérfanos.
  if (school.storage_path) {
    try {
      const paths = await listAllStorageObjects(
        service,
        "schools",
        school.storage_path
      );
      for (let i = 0; i < paths.length; i += 100) {
        await service.storage.from("schools").remove(paths.slice(i, i + 100));
      }
    } catch (e) {
      console.error("School storage cleanup failed:", e);
    }
  }

  revalidatePath("/admin/schools");
  return { success: true, data: undefined };
}

export async function inviteSchoolUser(
  input: InviteUserInput
): Promise<ActionResult> {
  const parsed = inviteUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  // Usar el idioma de la escuela como locale de la invitación (no el idioma del admin)
  const { data: schoolData } = await supabase
    .from("schools")
    .select("language")
    .eq("id", parsed.data.school_id)
    .single();
  const schoolLocale = schoolData?.language ?? (await getLocale());

  const result = await createInvitation({
    email: parsed.data.email,
    fullName: parsed.data.full_name,
    role: "school",
    schoolId: parsed.data.school_id,
    locale: schoolLocale,
    invitedBy: auth.user?.id ?? null,
  });

  if (!result.success) return result;

  revalidatePath(`/admin/schools/${parsed.data.school_id}`);
  revalidatePath("/admin/users");
  return { success: true, data: undefined };
}

export async function createStorageFolders(
  schoolId: string,
  schoolName: string
): Promise<ActionResult> {
  const admin = createAdminClient();
  const basePath = `schools/${slugify(schoolName)}_${schoolId}`;

  // Supabase Storage needs a file to create "folders"
  // We upload empty .keep files to establish the folder structure
  const folders = [
    `${basePath}/fotos/.keep`,
    `${basePath}/logo/.keep`,
    `${basePath}/documentos/.keep`,
  ];

  for (const path of folders) {
    const { error } = await admin.storage
      .from("schools")
      .upload(path, new Uint8Array(0), {
        contentType: "application/octet-stream",
        upsert: true,
      });

    if (error) {
      return { success: false, error: `Failed to create ${path}: ${error.message}` };
    }
  }

  return { success: true, data: undefined };
}
