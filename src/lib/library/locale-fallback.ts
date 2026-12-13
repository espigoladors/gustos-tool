import type {
  LibraryDocument,
  LibraryDocumentFile,
  LibraryDocumentTranslation,
  LibraryLocale,
} from '@/types';

const FALLBACK_ORDER: LibraryLocale[] = ['es'];

/**
 * Devuelve la traducción del documento siguiendo el orden:
 *   1. idioma pedido
 *   2. 'es'
 *   3. primer disponible
 *
 * Asume que el documento siempre tiene al menos la traducción 'es' (validado en server action).
 */
export function getTranslationForLocale(
  doc: LibraryDocument,
  preferred: LibraryLocale
): LibraryDocumentTranslation {
  const order: LibraryLocale[] = [
    preferred,
    ...FALLBACK_ORDER.filter((l) => l !== preferred),
  ];
  for (const loc of order) {
    const found = doc.translations.find((t) => t.locale === loc);
    if (found) return found;
  }
  return doc.translations[0];
}

/**
 * Misma lógica de fallback para archivos PDF.
 */
export function getFileForLocale(
  doc: LibraryDocument,
  preferred: LibraryLocale
): LibraryDocumentFile {
  const order: LibraryLocale[] = [
    preferred,
    ...FALLBACK_ORDER.filter((l) => l !== preferred),
  ];
  for (const loc of order) {
    const found = doc.files.find((f) => f.locale === loc);
    if (found) return found;
  }
  return doc.files[0];
}

/** Locales con archivo PDF disponible. */
export function getAvailableFileLocales(doc: LibraryDocument): LibraryLocale[] {
  return doc.files.map((f) => f.locale);
}
