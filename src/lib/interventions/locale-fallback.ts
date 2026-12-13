import type { InterventionType, InterventionsLocale } from "@/types";

const FALLBACK_ORDER: InterventionsLocale[] = ["es"];

function resolveLocale(
  translations: InterventionType["translations"],
  preferred: InterventionsLocale
): InterventionType["translations"][number] | undefined {
  const order: InterventionsLocale[] = [
    preferred,
    ...FALLBACK_ORDER.filter((l) => l !== preferred),
  ];
  for (const loc of order) {
    const found = translations.find((t) => t.locale === loc);
    if (found) return found;
  }
  return translations[0];
}

export function getInterventionTypeName(
  type: Pick<InterventionType, "translations">,
  preferred: InterventionsLocale
): string {
  return resolveLocale(type.translations, preferred)?.name ?? "";
}

export function getInterventionTypeDescription(
  type: Pick<InterventionType, "translations">,
  preferred: InterventionsLocale
): string | null {
  return resolveLocale(type.translations, preferred)?.description ?? null;
}
