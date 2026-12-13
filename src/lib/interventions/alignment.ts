/**
 * Cruce entre las ventanas de medición del proyecto (before/during/after) y
 * las intervenciones reales de cada escuela.
 *
 * Motivo: las intervenciones no ocurrieron todas en el mismo trimestre, así
 * que el eje comparable no es el calendario sino la ventana propia de cada
 * escuela. Estos helpers permiten saber qué intervenciones caen dentro de una
 * ventana concreta.
 */

type DateRange = { start_date: string; end_date: string };

/**
 * Solape de dos rangos de fechas, inclusive en ambos extremos.
 * Compara strings ISO `YYYY-MM-DD` directamente (mismo criterio que
 * `filterAutoAssignableInterventions`): el orden lexicográfico coincide con
 * el cronológico y evita zonas horarias.
 */
export function overlapsWindow(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart <= bEnd && aEnd >= bStart;
}

/**
 * Cuenta las intervenciones activas que solapan una ventana de medición.
 * Si la ventana no tiene fechas (periodo no definido en la escuela) devuelve 0.
 */
export function countInterventionsInWindow(
  interventions: Array<DateRange & { is_active: boolean }>,
  windowStart: string | null,
  windowEnd: string | null
): number {
  if (!windowStart || !windowEnd) return 0;
  return interventions.filter(
    (i) =>
      i.is_active &&
      overlapsWindow(i.start_date, i.end_date, windowStart, windowEnd)
  ).length;
}
