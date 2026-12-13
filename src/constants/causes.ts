export type CauseItem = {
  readonly id: string;
  readonly labelKey: string;
};

/** 14 causas de alimentos en mal estado (cocina) */
export const KITCHEN_CAUSES_SPOILED = [
  { id: "reception_spoiled", labelKey: "kitchen.spoiled_causes.reception_spoiled" },
  { id: "inadequate_storage", labelKey: "kitchen.spoiled_causes.inadequate_storage" },
  { id: "insufficient_rotation", labelKey: "kitchen.spoiled_causes.insufficient_rotation" },
  { id: "incorrect_handling", labelKey: "kitchen.spoiled_causes.incorrect_handling" },
  { id: "lack_skill", labelKey: "kitchen.spoiled_causes.lack_skill" },
  { id: "preparation_errors", labelKey: "kitchen.spoiled_causes.preparation_errors" },
  { id: "lack_utensils", labelKey: "kitchen.spoiled_causes.lack_utensils" },
  { id: "prolonged_exposure", labelKey: "kitchen.spoiled_causes.prolonged_exposure" },
  { id: "wrong_timing_defrost", labelKey: "kitchen.spoiled_causes.wrong_timing_defrost" },
  { id: "purchase_planning_errors", labelKey: "kitchen.spoiled_causes.purchase_planning_errors" },
  { id: "pests", labelKey: "kitchen.spoiled_causes.pests" },
  { id: "faulty_cold_equipment", labelKey: "kitchen.spoiled_causes.faulty_cold_equipment" },
  { id: "power_outage", labelKey: "kitchen.spoiled_causes.power_outage" },
  { id: "poorly_cooked", labelKey: "kitchen.spoiled_causes.poorly_cooked" },
] as const satisfies readonly CauseItem[];

/** 9 causas de excedentes alimentarios (cocina) */
export const KITCHEN_CAUSES_SURPLUS = [
  { id: "excess_quantity", labelKey: "kitchen.surplus_causes.excess_quantity" },
  { id: "last_minute_changes", labelKey: "kitchen.surplus_causes.last_minute_changes" },
  { id: "menu_planning_errors", labelKey: "kitchen.surplus_causes.menu_planning_errors" },
  { id: "difficult_adjust_large", labelKey: "kitchen.surplus_causes.difficult_adjust_large" },
  { id: "low_acceptance_dishes", labelKey: "kitchen.surplus_causes.low_acceptance_dishes" },
  { id: "large_fruit_caliber", labelKey: "kitchen.surplus_causes.large_fruit_caliber" },
  { id: "sensory_quality_errors", labelKey: "kitchen.surplus_causes.sensory_quality_errors" },
  { id: "no_reuse_mechanisms", labelKey: "kitchen.surplus_causes.no_reuse_mechanisms" },
  { id: "sanitary_restrictions", labelKey: "kitchen.surplus_causes.sanitary_restrictions" },
] as const satisfies readonly CauseItem[];

/** 11 causas de DA en comedor (post-consumo) */
export const DINING_CAUSES = [
  { id: "insufficient_time", labelKey: "dining.causes.insufficient_time" },
  { id: "oversized_portions", labelKey: "dining.causes.oversized_portions" },
  { id: "repeated_unpopular", labelKey: "dining.causes.repeated_unpopular" },
  { id: "wrong_temperature", labelKey: "dining.causes.wrong_temperature" },
  { id: "noisy_environment", labelKey: "dining.causes.noisy_environment" },
  { id: "distraction", labelKey: "dining.causes.distraction" },
  { id: "short_breakfast_gap", labelKey: "dining.causes.short_breakfast_gap" },
  { id: "unattractive_plating", labelKey: "dining.causes.unattractive_plating" },
  { id: "lack_educational_support", labelKey: "dining.causes.lack_educational_support" },
  { id: "kitchen_service_coordination", labelKey: "dining.causes.kitchen_service_coordination" },
  { id: "default_bread_service", labelKey: "dining.causes.default_bread_service" },
  // IDs heredados del seed de datos
  { id: "not_liked", labelKey: "dining.causes.not_liked" },
  { id: "too_much_served", labelKey: "dining.causes.too_much_served" },
  { id: "not_hungry", labelKey: "dining.causes.not_hungry" },
  // "distractions" eliminado (duplicaba "distraction"; los registros históricos
  // se remapearon en la migración 048)
  { id: "low_food_acceptance", labelKey: "dining.causes.low_food_acceptance" },
] as const satisfies readonly CauseItem[];
