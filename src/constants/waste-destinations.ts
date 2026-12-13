export type WasteDestinationItem = {
  readonly id: string;
  readonly labelKey: string;
};

/**
 * 3 destinos según la spec de Espigoladors (sec. 7.5 / 8.3).
 * Aplica tanto a cocina como a comedor.
 */
export const WASTE_DESTINATIONS = [
  { id: "animal_feed", labelKey: "waste_destinations.animal_feed" },
  { id: "industrial_byproduct", labelKey: "waste_destinations.industrial_byproduct" },
  { id: "composting_or_energy", labelKey: "waste_destinations.composting_or_energy" },
] as const satisfies readonly WasteDestinationItem[];
