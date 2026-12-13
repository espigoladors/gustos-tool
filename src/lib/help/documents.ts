// Guías de ayuda en PDF (migración 051). Cliente-safe: sin `fs` ni Supabase.
//
// Los PDF viven en el bucket PÚBLICO `help` y la tabla `help_document_files`
// guarda cuál corresponde a cada (slug, locale). El superadmin los sustituye por
// idioma desde /admin/help; si falta un idioma, se muestra el de respaldo ('es').
// Para añadir otra guía basta con añadir su slug a HELP_DOCUMENT_SLUGS.

export const HELP_LOCALES = ["es", "ca", "eu", "en"] as const;
export type HelpLocale = (typeof HELP_LOCALES)[number];

export const HELP_FALLBACK_LOCALE: HelpLocale = "es";

export const HELP_DOCUMENT_SLUGS = ["gustos-tools"] as const;
export type HelpDocumentSlug = (typeof HELP_DOCUMENT_SLUGS)[number];

export const HELP_BUCKET = "help";

/** Tamaño máximo por PDF (coincide con `file_size_limit` del bucket). */
export const HELP_MAX_FILE_BYTES = 20 * 1024 * 1024;

/** PDF de una guía en un idioma, listo para mostrar o descargar. */
export interface HelpDocumentFile {
  locale: HelpLocale;
  fileName: string;
  fileSizeBytes: number | null;
  updatedAt: string;
  /** URL pública para mostrarlo en el visor. */
  url: string;
  /** URL pública que fuerza la descarga con el nombre `downloadName`. */
  downloadUrl: string;
}

export type HelpDocumentFiles = Partial<Record<HelpLocale, HelpDocumentFile>>;

export function isHelpLocale(value: string | null | undefined): value is HelpLocale {
  return HELP_LOCALES.some((l) => l === value);
}

/** Idiomas con PDF, en el orden canónico (es, ca, eu, en). */
export function getAvailableHelpLocales(files: HelpDocumentFiles): HelpLocale[] {
  return HELP_LOCALES.filter((l) => files[l]);
}

/** Idioma a mostrar: el pedido si existe; si no, 'es'; si no, el primero disponible. */
export function resolveHelpLocale(
  files: HelpDocumentFiles,
  requested: string | null | undefined
): HelpLocale | null {
  if (isHelpLocale(requested) && files[requested]) return requested;
  if (files[HELP_FALLBACK_LOCALE]) return HELP_FALLBACK_LOCALE;
  return getAvailableHelpLocales(files)[0] ?? null;
}

/** Nombre de descarga: `gustos-tools.pdf` en 'es', `gustos-tools-ca.pdf` en el resto. */
export function getHelpDownloadName(slug: HelpDocumentSlug, locale: HelpLocale): string {
  return locale === HELP_FALLBACK_LOCALE ? `${slug}.pdf` : `${slug}-${locale}.pdf`;
}

/** Ruta en el bucket. Única por subida para que la CDN no sirva la versión anterior. */
export function buildHelpFilePath(slug: HelpDocumentSlug, locale: HelpLocale): string {
  return `${slug}/${locale}/${Date.now()}-${slug}.pdf`;
}
