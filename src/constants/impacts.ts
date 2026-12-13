/** Factores de impacto JRC — se aplican sobre DA total (cocina + comedor) en kg */
export const IMPACT_FACTORS = {
  /** kg CO₂eq por kg de DA */
  co2_per_kg: 5.1,
  /** Puntos (Pt) de uso del suelo por kg de DA */
  land_per_kg: 168,
  /** m³ H₂O equivalente por kg de DA */
  water_per_kg: 8.4,
  /** Comidas equivalentes por kg de DA (1 / 0.45) */
  meals_per_kg: 1 / 0.45,
  /** Euros de coste económico por kg de DA */
  economic_per_kg: 3,
} as const;
