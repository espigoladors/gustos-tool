import type { InterventionColor } from "@/types";

/**
 * Forma mínima serializable de una intervención para pintarla sobre la
 * evolución diaria. Se resuelve en el servidor (nombre del tipo ya traducido)
 * para no arrastrar todas las traducciones al cliente.
 */
export type InterventionOverlayItem = {
  id: string;
  name: string;
  typeName: string;
  color: InterventionColor;
  start_date: string;
  end_date: string;
};

/**
 * Tramo contiguo de filas del gráfico cubiertas por una intervención.
 * `x1`/`x2` son valores REALES del eje (record_date existentes): el eje X del
 * gráfico es categórico, así que un ReferenceArea con fechas que no son
 * categoría se descartaría en silencio.
 */
export type InterventionRun = {
  interventionId: string;
  name: string;
  typeName: string;
  color: InterventionColor;
  /** Carril vertical para apilar intervenciones solapadas. */
  lane: number;
  x1: string;
  x2: string;
};

const MAX_LANES = 3;

/** ¿La fecha del registro cae dentro del rango de la intervención? */
function covers(date: string, item: InterventionOverlayItem): boolean {
  return date >= item.start_date && date <= item.end_date;
}

/**
 * Calcula los tramos a pintar. Un mismo `interventionId` puede producir varios
 * tramos si sus días cubiertos no son contiguos en el eje (p. ej. cuando el
 * gráfico ordena por campaña y no cronológicamente, o cuando hay días sin
 * registro en medio de campañas distintas).
 *
 * Las intervenciones sin ninguna fila cubierta no generan tramos: no se pintan
 * ni aparecen en la leyenda.
 */
export function computeInterventionRuns(
  rows: Array<{ date: string }>,
  interventions: InterventionOverlayItem[]
): InterventionRun[] {
  if (rows.length === 0 || interventions.length === 0) return [];

  // Carril estable por intervención, en orden de inicio (las más antiguas abajo).
  const ordered = [...interventions].sort(
    (a, b) => a.start_date.localeCompare(b.start_date) || a.id.localeCompare(b.id)
  );
  const laneById = new Map<string, number>();
  ordered.forEach((item, idx) => laneById.set(item.id, idx % MAX_LANES));

  const runs: InterventionRun[] = [];
  for (const item of ordered) {
    let current: InterventionRun | null = null;
    for (const row of rows) {
      if (covers(row.date, item)) {
        if (current) {
          current.x2 = row.date;
        } else {
          current = {
            interventionId: item.id,
            name: item.name,
            typeName: item.typeName,
            color: item.color,
            lane: laneById.get(item.id) ?? 0,
            x1: row.date,
            x2: row.date,
          };
        }
      } else if (current) {
        runs.push(current);
        current = null;
      }
    }
    if (current) runs.push(current);
  }
  return runs;
}

/** Nombres de las intervenciones que cubren una fecha concreta (para tooltip). */
export function interventionsForDate(
  date: string,
  interventions: InterventionOverlayItem[]
): string[] {
  return interventions.filter((i) => covers(date, i)).map((i) => i.name);
}

/** Intervenciones con al menos un tramo visible (para la leyenda). */
export function visibleInterventions(
  runs: InterventionRun[],
  interventions: InterventionOverlayItem[]
): InterventionOverlayItem[] {
  const ids = new Set(runs.map((r) => r.interventionId));
  return interventions.filter((i) => ids.has(i.id));
}
