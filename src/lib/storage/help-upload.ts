import { createClient } from "@/lib/supabase/client";
import {
  HELP_BUCKET,
  buildHelpFilePath,
  type HelpDocumentSlug,
  type HelpLocale,
} from "@/lib/help/documents";

/**
 * Sube un PDF de ayuda al bucket `help` DIRECTAMENTE desde el navegador (sesión del
 * superadmin → cumple la RLS de escritura). Así el fichero no pasa por el body del
 * Server Action. Devuelve la ruta creada; el registro lo hace `upsertHelpDocumentFile`.
 */
export async function uploadHelpPdf(
  slug: HelpDocumentSlug,
  locale: HelpLocale,
  file: File
): Promise<{ path: string | null; error: string | null }> {
  const supabase = createClient();
  const path = buildHelpFilePath(slug, locale);
  const { error } = await supabase.storage.from(HELP_BUCKET).upload(path, file, {
    contentType: "application/pdf",
    upsert: false,
  });
  return error ? { path: null, error: error.message } : { path, error: null };
}

/** Borra un PDF recién subido cuyo registro en BD ha fallado. */
export async function removeHelpPdf(path: string): Promise<void> {
  const supabase = createClient();
  await supabase.storage.from(HELP_BUCKET).remove([path]);
}
