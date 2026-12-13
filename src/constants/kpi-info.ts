/**
 * Metadatos de los KPIs del dashboard para el modal "Cómo se calcula":
 * qué fuentes acompañan a cada indicador.
 *
 * Las URLs son datos de referencia (no se traducen). Los títulos de las fuentes,
 * la fórmula y la descripción de cada KPI se resuelven por i18n bajo
 * `dashboard.kpi_info.*` (la clave de fuente coincide con `kpi_info.sources.<id>`).
 *
 * Fuentes (verificadas):
 * - PEF / Environmental Footprint: metodología LCA de la Comisión Europea (JRC)
 *   de la que derivan los factores ambientales (CO₂, agua, suelo en "Pt").
 * - FAO Food Wastage Footprint (2013): impacto social y contexto global.
 * - Espigoladors: metodología del propio proyecto GUSTOS (datos medidos + índice).
 */

export type KpiInfoKey =
  | "total_waste"
  | "daily_avg"
  | "waste_index"
  | "co2"
  | "economic"
  | "meals";

/** Fuentes citadas con URL. La clave coincide con `dashboard.kpi_info.sources.<id>`. */
// TODO(GUSTOS): revisión de socios (texto_idiomas.xlsx) — el enlace de "Fonts /
// Iturriak / Fuentes" de los tooltips de los 3 KPIs principales (MA total,
// MA mitjà diari per comensal, Índex de MA) es incorrecto. Los 3 usan la fuente
// `espigoladors` (ver KPI_INFO_SOURCE_MAP). Falta la URL correcta por parte del
// cliente; actualizarla aquí cuando la confirmen.
export const KPI_INFO_SOURCES = {
  pef: "https://green-forum.ec.europa.eu/green-business/environmental-footprint-methods/pef-method_en",
  jrc_eplca: "https://eplca.jrc.ec.europa.eu/EnvironmentalFootprint.html",
  fao: "https://www.fao.org/4/ar429e/ar429e.pdf",
  espigoladors: "https://espigoladors.cat/coneixement/",
} as const;

export type KpiInfoSourceId = keyof typeof KPI_INFO_SOURCES;

/** Fuentes asociadas a cada KPI, en orden de relevancia. */
export const KPI_INFO_SOURCE_MAP: Record<KpiInfoKey, KpiInfoSourceId[]> = {
  total_waste: ["espigoladors"],
  daily_avg: ["espigoladors"],
  waste_index: ["espigoladors"],
  co2: ["pef", "jrc_eplca", "fao"],
  economic: ["espigoladors"],
  meals: ["fao", "espigoladors"],
};
