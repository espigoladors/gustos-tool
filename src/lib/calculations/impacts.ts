import { IMPACT_FACTORS } from "@/constants/impacts";

export type ImpactResults = {
  /** kg CO₂ equivalente */
  co2: number;
  /** Puntos (Pt) de uso del suelo */
  land: number;
  /** m³ H₂O equivalente */
  water: number;
  /** Número de comidas equivalentes */
  meals: number;
  /** Coste económico en euros */
  economic: number;
};

/**
 * Calcula todos los impactos JRC a partir del DA total en kg.
 * Se aplica sobre DA total = cocina + comedor.
 */
export function calculateImpacts(totalWasteKg: number): ImpactResults {
  return {
    co2: totalWasteKg * IMPACT_FACTORS.co2_per_kg,
    land: totalWasteKg * IMPACT_FACTORS.land_per_kg,
    water: totalWasteKg * IMPACT_FACTORS.water_per_kg,
    meals: totalWasteKg * IMPACT_FACTORS.meals_per_kg,
    economic: totalWasteKg * IMPACT_FACTORS.economic_per_kg,
  };
}

/**
 * Índice de desperdicio alimentario (%).
 * Se calcula SOLO con datos de comedor (post-consumo), NO incluye cocina.
 *
 * @param diningWasteKg - DA total del comedor en kg
 * @param totalServedKg - Total servido en kg = Σ(ración_media_kg × nº_comensales)
 *   + Σ(kg de repeticiones). Las repeticiones son «servido» y entran en el
 *   denominador (revisión socios 20/07); el numerador (MA) no las incluye.
 * @returns Porcentaje de desperdicio, o 0 si totalServedKg es 0
 */
export function calculateWasteIndex(
  diningWasteKg: number,
  totalServedKg: number
): number {
  if (totalServedKg <= 0) return 0;
  return (diningWasteKg / totalServedKg) * 100;
}

/**
 * MA por comensal en kg.
 * Incluye cocina + comedor.
 */
export function calculateWastePerDiner(
  totalWasteKg: number,
  totalDiners: number
): number {
  if (totalDiners <= 0) return 0;
  return totalWasteKg / totalDiners;
}

/** Convierte gramos a kilogramos */
export function gramsToKg(grams: number): number {
  return grams / 1000;
}
