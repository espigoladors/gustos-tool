import type { IngredientMainWithChildren } from "@/types";

type IngredientsCatalog = IngredientMainWithChildren[];

/**
 * Traduce el nombre de un ingrediente principal usando el catálogo cargado.
 * Acepta UUID (main_ingredient_id) o slug (legado).
 * Fallback: devuelve el valor tal cual si no se encuentra en el catálogo.
 */
export function translateMainIngredient(
  slugOrId: string | null,
  locale: string,
  catalog: IngredientsCatalog
): string {
  if (!slugOrId) return "—";
  // Buscar por UUID primero, luego por slug (compatibilidad legada)
  const main = catalog.find((m) => m.id === slugOrId) ?? catalog.find((m) => m.slug === slugOrId);
  if (!main) return slugOrId;
  const translation = main.translations.find((t) => t.locale === locale) ?? main.translations.find((t) => t.locale === "es") ?? main.translations[0];
  return translation?.name ?? slugOrId;
}

/**
 * Traduce el nombre de un ingrediente secundario (por UUID) usando el catálogo cargado.
 * Fallback: devuelve "" si no se encuentra.
 */
export function translateSecondaryIngredient(
  secondaryId: string | null,
  mainIngredientId: string | null,
  locale: string,
  catalog: IngredientsCatalog
): string {
  if (!secondaryId) return "";
  const main = mainIngredientId ? catalog.find((m) => m.id === mainIngredientId) : null;
  if (main) {
    const sec = main.secondaries.find((s) => s.id === secondaryId);
    if (sec) {
      const translation = sec.translations.find((t) => t.locale === locale) ?? sec.translations.find((t) => t.locale === "es") ?? sec.translations[0];
      return translation?.name ?? "";
    }
  }
  // Buscar en todos los principales
  for (const m of catalog) {
    const sec = m.secondaries.find((s) => s.id === secondaryId);
    if (sec) {
      const translation = sec.translations.find((t) => t.locale === locale) ?? sec.translations.find((t) => t.locale === "es") ?? sec.translations[0];
      return translation?.name ?? "";
    }
  }
  return "";
}
