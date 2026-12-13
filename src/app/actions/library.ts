"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getFileForLocale } from "@/lib/library/locale-fallback";
import type {
  ActionResult,
  LibraryDocument,
  LibraryDocumentFile,
  LibraryDocumentTranslation,
  LibraryLocale,
} from "@/types";

const BUCKET = "library";

// -------------------------------------------------------
// Helper: verificar superadmin
// -------------------------------------------------------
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

// -------------------------------------------------------
// Helper: ensamblar LibraryDocument desde filas de BD
// -------------------------------------------------------
function assembleDocuments(
  docs: Array<{ id: string; slug: string | null; created_at: string; updated_at: string }>,
  translations: LibraryDocumentTranslation[],
  files: LibraryDocumentFile[]
): LibraryDocument[] {
  return docs.map((doc) => ({
    ...doc,
    translations: translations.filter((t) => t.document_id === doc.id),
    files: files.filter((f) => f.document_id === doc.id),
  }));
}

// -------------------------------------------------------
// Lectura
// -------------------------------------------------------

export async function listLibraryDocuments(): Promise<
  ActionResult<LibraryDocument[]>
> {
  const supabase = await createClient();

  const { data: docs, error: docsError } = await supabase
    .from("library_documents")
    .select("id, slug, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (docsError) return { success: false, error: docsError.message };
  if (!docs || docs.length === 0) return { success: true, data: [] };

  const ids = docs.map((d) => d.id);

  const [{ data: translations, error: tError }, { data: files, error: fError }] =
    await Promise.all([
      supabase
        .from("library_document_translations")
        .select("*")
        .in("document_id", ids),
      supabase
        .from("library_document_files")
        .select("*")
        .in("document_id", ids),
    ]);

  if (tError) return { success: false, error: tError.message };
  if (fError) return { success: false, error: fError.message };

  return {
    success: true,
    data: assembleDocuments(
      docs,
      (translations ?? []) as LibraryDocumentTranslation[],
      (files ?? []) as LibraryDocumentFile[]
    ),
  };
}

export async function getLibraryDocumentById(
  id: string
): Promise<ActionResult<LibraryDocument>> {
  const supabase = await createClient();

  const { data: doc, error: docError } = await supabase
    .from("library_documents")
    .select("id, slug, created_at, updated_at")
    .eq("id", id)
    .single();

  if (docError || !doc) {
    return { success: false, error: docError?.message ?? "Documento no encontrado" };
  }

  const [{ data: translations, error: tError }, { data: files, error: fError }] =
    await Promise.all([
      supabase
        .from("library_document_translations")
        .select("*")
        .eq("document_id", id),
      supabase
        .from("library_document_files")
        .select("*")
        .eq("document_id", id),
    ]);

  if (tError) return { success: false, error: tError.message };
  if (fError) return { success: false, error: fError.message };

  return {
    success: true,
    data: {
      ...doc,
      translations: (translations ?? []) as LibraryDocumentTranslation[],
      files: (files ?? []) as LibraryDocumentFile[],
    },
  };
}

export async function getLibraryDocumentSignedUrl(
  documentId: string,
  locale: LibraryLocale
): Promise<
  ActionResult<{ url: string; locale: LibraryLocale }>
> {
  const docResult = await getLibraryDocumentById(documentId);
  if (!docResult.success) return docResult;

  if (docResult.data.files.length === 0) {
    return { success: false, error: "El documento no tiene archivos PDF" };
  }

  // Aplica fallback: locale → es → primer disponible
  const file = getFileForLocale(docResult.data, locale);

  const service = createServiceClient();
  const { data, error } = await service.storage
    .from(BUCKET)
    .createSignedUrl(file.file_path, 3600); // 1h

  if (error || !data) {
    return { success: false, error: error?.message ?? "Error generando URL" };
  }

  return { success: true, data: { url: data.signedUrl, locale: file.locale } };
}

// -------------------------------------------------------
// Creación
// -------------------------------------------------------

/**
 * Crea el "shell" del documento: fila madre + traducción `es` (SIN fichero).
 * El PDF se sube DESPUÉS, directamente desde el navegador a Storage (los File no
 * caben en el body del Server Action), y se registra con `upsertLibraryDocumentFile`.
 * Devuelve el `id` para construir el path `{id}/{locale}.pdf`. El modal hace
 * rollback (deleteLibraryDocument) si la subida del PDF `es` falla.
 */
export async function createLibraryDocumentShell(input: {
  titleEs: string;
  descriptionEs?: string | null;
  slug?: string | null;
}): Promise<ActionResult<{ id: string }>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const titleEs = input.titleEs?.trim();
  const descriptionEs = input.descriptionEs?.trim() || null;
  const slug = input.slug?.trim() || null;

  if (!titleEs) return { success: false, error: "El título en español es obligatorio" };

  const service = createServiceClient();

  // 1. Insertar documento madre
  const { data: doc, error: docError } = await service
    .from("library_documents")
    .insert({ slug, uploaded_by: auth.userId })
    .select("id")
    .single();

  if (docError || !doc) {
    return { success: false, error: docError?.message ?? "Error al crear el documento" };
  }

  // 2. Insertar traducción 'es'
  const { error: translationError } = await service
    .from("library_document_translations")
    .insert({
      document_id: doc.id,
      locale: "es",
      title: titleEs,
      description: descriptionEs,
    });

  if (translationError) {
    await service.from("library_documents").delete().eq("id", doc.id);
    return { success: false, error: translationError.message };
  }

  revalidatePath("/[locale]/admin/library", "page");
  return { success: true, data: { id: doc.id } };
}

// -------------------------------------------------------
// Edición de traducciones
// -------------------------------------------------------

export async function upsertLibraryDocumentTranslation(
  documentId: string,
  locale: LibraryLocale,
  input: { title: string; description?: string | null }
): Promise<ActionResult<LibraryDocumentTranslation>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const title = input.title?.trim();
  if (!title) {
    return { success: false, error: "El título no puede estar vacío" };
  }

  const service = createServiceClient();

  const { data, error } = await service
    .from("library_document_translations")
    .upsert(
      {
        document_id: documentId,
        locale,
        title,
        description: input.description?.trim() ?? null,
      },
      { onConflict: "document_id,locale" }
    )
    .select()
    .single();

  if (error || !data) {
    return { success: false, error: error?.message ?? "Error al guardar la traducción" };
  }

  revalidatePath("/[locale]/admin/library", "page");
  return { success: true, data: data as LibraryDocumentTranslation };
}

export async function deleteLibraryDocumentTranslation(
  documentId: string,
  locale: LibraryLocale
): Promise<ActionResult> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es") {
    return {
      success: false,
      error: "No se puede eliminar la traducción en español. Elimine el documento entero.",
    };
  }

  const service = createServiceClient();

  const { error } = await service
    .from("library_document_translations")
    .delete()
    .eq("document_id", documentId)
    .eq("locale", locale);

  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/admin/library", "page");
  return { success: true, data: undefined };
}

// -------------------------------------------------------
// Edición de archivos PDF
// -------------------------------------------------------

/**
 * Registra (o reemplaza) la fila de `library_document_files` para un PDF que YA
 * se subió a Storage en `{documentId}/{locale}.pdf` desde el navegador. Solo
 * metadatos (payload pequeño). El server construye el `file_path` (convención fija).
 */
export async function upsertLibraryDocumentFile(
  documentId: string,
  locale: LibraryLocale,
  meta: { fileName: string; fileSizeBytes: number }
): Promise<ActionResult<LibraryDocumentFile>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!meta.fileName || meta.fileSizeBytes <= 0) {
    return { success: false, error: "Metadatos de archivo inválidos" };
  }

  const service = createServiceClient();
  const filePath = `${documentId}/${locale}.pdf`;

  const { data, error } = await service
    .from("library_document_files")
    .upsert(
      {
        document_id: documentId,
        locale,
        file_path: filePath,
        file_name: meta.fileName,
        file_size_bytes: meta.fileSizeBytes,
        mime_type: "application/pdf",
        uploaded_by: auth.userId,
      },
      { onConflict: "document_id,locale" }
    )
    .select()
    .single();

  if (error || !data) {
    return { success: false, error: error?.message ?? "Error al registrar el archivo" };
  }

  revalidatePath("/[locale]/admin/library", "page");
  return { success: true, data: data as LibraryDocumentFile };
}

export async function deleteLibraryDocumentFile(
  documentId: string,
  locale: LibraryLocale
): Promise<ActionResult> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es") {
    return {
      success: false,
      error: "No se puede eliminar el archivo en español. Elimine el documento entero.",
    };
  }

  const service = createServiceClient();
  const filePath = `${documentId}/${locale}.pdf`;

  await service.storage.from(BUCKET).remove([filePath]);

  const { error } = await service
    .from("library_document_files")
    .delete()
    .eq("document_id", documentId)
    .eq("locale", locale);

  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/admin/library", "page");
  return { success: true, data: undefined };
}

// -------------------------------------------------------
// Eliminación completa
// -------------------------------------------------------

export async function deleteLibraryDocument(
  documentId: string
): Promise<ActionResult> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();

  // Listar y borrar todos los archivos del bucket bajo {documentId}/
  const { data: storageFiles } = await service.storage
    .from(BUCKET)
    .list(documentId);

  if (storageFiles && storageFiles.length > 0) {
    const paths = storageFiles.map((f) => `${documentId}/${f.name}`);
    await service.storage.from(BUCKET).remove(paths);
  }

  // Borrar documento madre (CASCADE limpia traducciones y archivos en DB)
  const { error } = await service
    .from("library_documents")
    .delete()
    .eq("id", documentId);

  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/admin/library", "page");
  return { success: true, data: undefined };
}
