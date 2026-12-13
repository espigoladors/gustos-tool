import type {
  IngredientMain,
  IngredientSecondary,
  IngredientsLocale,
} from "@/types";

const FALLBACK_ORDER: IngredientsLocale[] = ["es"];

type IngredientWithTranslations =
  | Pick<IngredientMain, "translations">
  | Pick<IngredientSecondary, "translations">;

/**
 * Devuelve el nombre del ingrediente para el locale pedido, con fallback:
 *   1. locale preferido
 *   2. 'es'
 *   3. primer disponible
 */
export function getIngredientName(
  ingredient: IngredientWithTranslations,
  preferred: IngredientsLocale
): string {
  const order: IngredientsLocale[] = [
    preferred,
    ...FALLBACK_ORDER.filter((l) => l !== preferred),
  ];
  for (const loc of order) {
    const found = ingredient.translations.find((t) => t.locale === loc);
    if (found) return found.name;
  }
  return ingredient.translations[0]?.name ?? "";
}
