"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  HELP_BUCKET,
  HELP_DOCUMENT_SLUGS,
  HELP_MAX_FILE_BYTES,
  getHelpDownloadName,
  isHelpLocale,
  type HelpDocumentFiles,
  type HelpDocumentSlug,
  type HelpLocale,
} from "@/lib/help/documents";
import type { ActionResult } from "@/types";

// -------------------------------------------------------
// Lectura (pública: la usa también la home sin sesión)
// -------------------------------------------------------

/**
 * PDF disponibles de una guía, por idioma, con sus URL públicas
 * (tabla `help_document_files` + bucket público `help`, migración 051).
 */
export async function getHelpDocumentFiles(slug: HelpDocumentSlug): Promise<HelpDocumentFiles> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("help_document_files")
    .select("locale, file_path, file_name, file_size_bytes, updated_at")
    .eq("slug", slug);

  if (error) {
    console.error("[getHelpDocumentFiles]", error);
    return {};
  }

  const files: HelpDocumentFiles = {};
  for (const row of data ?? []) {
    if (!isHelpLocale(row.locale)) continue;
    const storage = supabase.storage.from(HELP_BUCKET);
    files[row.locale] = {
      locale: row.locale,
      fileName: row.file_name,
      fileSizeBytes: row.file_size_bytes,
      updatedAt: row.updated_at,
      url: storage.getPublicUrl(row.file_path).data.publicUrl,
      downloadUrl: storage.getPublicUrl(row.file_path, {
        download: getHelpDownloadName(slug, row.locale),
      }).data.publicUrl,
    };
  }
  return files;
}

// -------------------------------------------------------
// Pastilla de primera vez (panel de escuela)
// -------------------------------------------------------

/**
 * ¿Ha abierto ya el usuario la guía de uso? (`profiles.help_guide_seen_at`,
 * migración 050). Decide si el panel de la escuela muestra la pastilla.
 * Ante cualquier error devuelve `true` para no mostrarla por defecto.
 */
export async function hasSeenHelpGuide(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return true;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("help_guide_seen_at")
    .eq("id", user.id)
    .single();
  if (error) {
    console.error("[hasSeenHelpGuide]", error);
    return true;
  }
  return profile?.help_guide_seen_at != null;
}

/**
 * Registra la primera apertura de la guía. Idempotente: solo escribe si aún no
 * había fecha. Sin sesión (home pública) no hace nada.
 */
export async function markHelpGuideSeen(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: true, data: undefined };

  const { error } = await supabase
    .from("profiles")
    .update({ help_guide_seen_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("help_guide_seen_at", null);
  if (error) return { success: false, error: error.message };

  revalidatePath("/dashboard");
  return { success: true, data: undefined };
}

// -------------------------------------------------------
// Gestión (solo superadmin)
// -------------------------------------------------------

async function requireSuperadmin(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "superadmin") return { ok: false, error: "Acceso denegado" };
  return { ok: true, userId: user.id };
}

interface UpsertHelpDocumentFileInput {
  slug: HelpDocumentSlug;
  locale: HelpLocale;
  filePath: string;
  fileName: string;
  fileSizeBytes: number;
}

/**
 * Registra el PDF ya subido (desde el navegador, ver `uploadHelpPdf`) como el de
 * ese idioma y borra del bucket el que sustituye. Si el borrado del antiguo
 * falla, solo se registra en log: el nuevo ya está activo.
 */
export async function upsertHelpDocumentFile(
  input: UpsertHelpDocumentFileInput
): Promise<ActionResult> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const { slug, locale, filePath, fileName, fileSizeBytes } = input;
  if (!HELP_DOCUMENT_SLUGS.includes(slug) || !isHelpLocale(locale)) {
    return { success: false, error: "Documento o idioma no válido" };
  }
  if (!filePath.startsWith(`${slug}/${locale}/`)) {
    return { success: false, error: "Ruta de archivo no válida" };
  }
  if (fileSizeBytes > HELP_MAX_FILE_BYTES) {
    return { success: false, error: "El archivo supera los 20 MB" };
  }

  const supabase = await createClient();
  const { data: previous } = await supabase
    .from("help_document_files")
    .select("file_path")
    .eq("slug", slug)
    .eq("locale", locale)
    .maybeSingle();

  const { error } = await supabase.from("help_document_files").upsert(
    {
      slug,
      locale,
      file_path: filePath,
      file_name: fileName,
      file_size_bytes: fileSizeBytes,
      uploaded_by: auth.userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug,locale" }
  );
  if (error) return { success: false, error: error.message };

  if (previous?.file_path && previous.file_path !== filePath) {
    const { error: removeError } = await supabase.storage
      .from(HELP_BUCKET)
      .remove([previous.file_path]);
    if (removeError) {
      console.error("[upsertHelpDocumentFile] no se pudo borrar el PDF anterior", removeError);
    }
  }

  revalidatePath("/", "layout");
  return { success: true, data: undefined };
}
