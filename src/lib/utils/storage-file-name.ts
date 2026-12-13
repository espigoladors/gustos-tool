/**
 * Sanitiza un nombre de archivo para usarlo como clave de Supabase Storage.
 *
 * Storage rechaza con `400 Invalid key` las claves con caracteres no ASCII
 * (ñ, acentos, ç...) o símbolos raros — muy habituales en nombres de foto en
 * español/catalán/euskera ("camión.jpg", "menjador dilluns.jpg"). Era la causa
 * del BUG 03 de la revisión de socios (fotos que no subían).
 *
 * El nombre ORIGINAL se conserva aparte como metadato (`file_name` en BD);
 * esto solo afecta a la clave del objeto en el bucket.
 */
export function sanitizeStorageFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot + 1) : "";

  const clean = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "") // quitar diacríticos (á→a, ñ→n, ç→c)
      .replace(/[^a-zA-Z0-9_-]+/g, "_") // resto de caracteres no seguros → _
      .replace(/_{2,}/g, "_")
      .replace(/^_+|_+$/g, "");

  const safeBase = clean(base) || "archivo";
  const safeExt = clean(ext).toLowerCase();
  return safeExt ? `${safeBase}.${safeExt}` : safeBase;
}
