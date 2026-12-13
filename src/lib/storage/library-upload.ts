import { createClient } from "@/lib/supabase/client";

const BUCKET = "library";

/**
 * Sube un PDF a `library/{documentId}/{locale}.pdf` DIRECTAMENTE desde el navegador
 * (sesión del superadmin → cumple la RLS de escritura del bucket `library`). Así el
 * fichero no pasa por el Server Action (cuyo body está limitado en Vercel).
 * Devuelve `{ error }` (null si OK). El registro en BD lo hace `upsertLibraryDocumentFile`.
 */
export async function uploadLibraryPdf(
  documentId: string,
  locale: string,
  file: File
): Promise<{ error: string | null }> {
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(`${documentId}/${locale}.pdf`, file, {
      contentType: "application/pdf",
      upsert: true,
    });
  return { error: error ? error.message : null };
}
