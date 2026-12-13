// Validación de archivos compartida (cliente y servidor). Devuelve CLAVES i18n,
// no texto, para que cada UI las traduzca con next-intl y muestre el aviso ANTES
// de intentar la subida.

export type FileKind = "photo" | "pdf";

const MB = 1024 * 1024;

export const FILE_LIMITS: Record<
  FileKind,
  { maxBytes: number; maxLabel: string; matches: (type: string) => boolean; typeErrorKey: string }
> = {
  photo: {
    maxBytes: 20 * MB,
    maxLabel: "20 MB",
    matches: (type) => type.startsWith("image/"),
    typeErrorKey: "common.file_not_image",
  },
  pdf: {
    maxBytes: 20 * MB,
    maxLabel: "20 MB",
    matches: (type) => type === "application/pdf",
    typeErrorKey: "common.file_not_pdf",
  },
};

export type FileValidationError = {
  key: string;
  values?: Record<string, string | number>;
};

/**
 * Valida tipo y tamaño de un fichero según su `kind`. Devuelve `null` si es
 * válido, o `{ key, values }` con la clave i18n del error (para `t(key, values)`).
 */
export function validateFile(file: File, kind: FileKind): FileValidationError | null {
  const cfg = FILE_LIMITS[kind];
  if (!cfg.matches(file.type)) {
    return { key: cfg.typeErrorKey };
  }
  if (file.size > cfg.maxBytes) {
    return { key: "common.file_too_large", values: { max: cfg.maxLabel } };
  }
  return null;
}
