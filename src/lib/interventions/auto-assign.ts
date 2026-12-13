import type { InterventionWithType } from "@/types";

/**
 * Filtra intervenciones elegibles para autoasignación en una cuantificación:
 * - intervention.is_active = true
 * - intervention.type.is_active = true
 * - date BETWEEN start_date AND end_date (inclusive, ISO YYYY-MM-DD)
 */
export function filterAutoAssignableInterventions(
  interventions: InterventionWithType[],
  date: string
): InterventionWithType[] {
  return interventions.filter(
    (i) =>
      i.is_active &&
      i.type.is_active &&
      date >= i.start_date &&
      date <= i.end_date
  );
}
