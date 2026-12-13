import type { Trimester } from "@/types";

function toDate(d: Date | string): Date {
  if (d instanceof Date) return d;
  return new Date(d);
}

/**
 * Devuelve el curso escolar español en formato "YYYY-YYYY".
 * Curso escolar va de septiembre a agosto. Ejemplos:
 *   2025-09-15 → "2025-2026"
 *   2026-02-14 → "2025-2026"
 *   2026-08-31 → "2025-2026"
 *   2026-09-01 → "2026-2027"
 */
export function getSchoolYearFromDate(d: Date | string): string {
  const date = toDate(d);
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1-12
  if (month >= 9) {
    return `${year}-${year + 1}`;
  }
  return `${year - 1}-${year}`;
}

/**
 * Devuelve el trimestre del curso escolar.
 * Los trimestres siguen el calendario lectivo español:
 *   first:  septiembre–diciembre (inclusive)
 *   second: enero–marzo (hasta Semana Santa; marzo inclusive como simplificación)
 *   third:  abril–junio (desde Semana Santa hasta fin de curso, inclusive)
 * Julio y agosto son vacaciones — se asignan a `third` por robustez
 * (no debería haber registros lectivos esos meses).
 */
export function getTrimesterFromDate(d: Date | string): Trimester {
  const month = toDate(d).getMonth() + 1;
  if (month >= 9 && month <= 12) return "first";
  if (month >= 1 && month <= 3) return "second";
  return "third";
}

