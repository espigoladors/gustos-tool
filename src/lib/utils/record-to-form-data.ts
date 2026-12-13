import type { RecordDetail } from "@/app/actions/dashboard";
import {
  DEFAULT_VALUES,
  type QuantificationFormData,
} from "@/lib/schemas/quantification";
import type { IngredientMainWithChildren } from "@/types";

type MenuItem = RecordDetail["menu_items"][number];
type DiningWaste = RecordDetail["dining_waste"][number];

function pickMenu(
  items: MenuItem[],
  type: string,
  ingredientsData: IngredientMainWithChildren[] = [],
  locale = "es"
) {
  const m = items.find((i) => i.course_type === type);
  if (!m) return {
    mainIngredient: "",
    mainIngredientId: null,
    foodName: "",
    portionGrams: 0,
    secondaryIngredientId: null,
  };

  const mainIngredientId = m.main_ingredient_id ?? null;

  // Obtener nombre del principal desde ingredientsData para rellenar mainIngredient (slug)
  const mainSlug = mainIngredientId
    ? ingredientsData.find((ing) => ing.id === mainIngredientId)?.slug ?? ""
    : "";

  // Resolve foodName: locale del usuario → es → ca → cualquier traducción disponible
  const foodName =
    m.translations?.find((tr) => tr.locale === locale)?.food_name
    ?? m.translations?.find((tr) => tr.locale === "es")?.food_name
    ?? m.translations?.find((tr) => tr.locale === "ca")?.food_name
    ?? m.translations?.[0]?.food_name
    ?? "";

  return {
    mainIngredient: mainSlug,
    mainIngredientId,
    foodName,
    portionGrams: m.portion_grams ?? 0,
    secondaryIngredientId: m.secondary_ingredient_id ?? null,
  };
}

function pickPlate(rows: DiningWaste[], type: string) {
  const r = rows.find((x) => x.course_type === type);
  const repetitionsCount = r?.repetitions_count ?? 0;
  const repetitionsKg = r?.repetitions_kg ?? 0;
  // Los gramos/repetición no se persisten: se derivan de los kg totales guardados
  // (kg × 1000 ÷ nº) para repoblar el nuevo paso "Repeticions" al reeditar.
  const repetitionsGrams =
    repetitionsCount > 0 ? (repetitionsKg * 1000) / repetitionsCount : 0;
  return {
    kg: r?.waste_kg ?? 0,
    repetitionsCount,
    repetitionsGrams,
    repetitionsKg,
  };
}

export function mapRecordToFormData(
  record: RecordDetail,
  ingredientsData: IngredientMainWithChildren[] = [],
  locale = "es"
): QuantificationFormData {
  const kw = record.kitchen_waste;
  const dw = record.dining_waste ?? [];
  const mi = record.menu_items ?? [];

  return {
    ...DEFAULT_VALUES,
    date: record.record_date,
    shift: record.shift_name ?? "",
    moduleScope: (record.module_scope ?? "both") as "kitchen" | "dining" | "both",
    totalDiners: record.total_diners,
    isSingleCourse: record.is_single_course ?? false,
    menuDescription: record.menu_description ?? "",
    firstCourse: pickMenu(mi, "first_course", ingredientsData, locale),
    secondCourse: pickMenu(mi, "second_course", ingredientsData, locale),
    garnish: pickMenu(mi, "garnish", ingredientsData, locale),
    dessert: pickMenu(mi, "dessert", ingredientsData, locale),
    bread: pickMenu(mi, "bread", ingredientsData, locale),
    spoiledFoodKg: kw?.spoiled_food_kg ?? 0,
    spoiledCauses: kw?.spoiled_causes ?? [],
    spoiledCausesOther: kw?.spoiled_causes_other ?? "",
    serviceSurplusKg: kw?.service_surplus_kg ?? 0,
    surplusCauses: kw?.surplus_causes ?? [],
    surplusCausesOther: kw?.surplus_causes_other ?? "",
    // Bloque donación/destino de cocina (DARPA-08). Fallback al kitchen_waste
    // histórico por si algún registro antiguo no quedó backfilleado.
    kitchenDonationKg: record.kitchen_donation_kg || (kw?.donation_kg ?? 0),
    kitchenDonationTemperature:
      record.kitchen_donation_temperature ?? kw?.donation_temperature ?? "",
    kitchenDestination: record.kitchen_destination ?? "",
    kitchenComments: record.kitchen_comments ?? "",
    plateFirst: pickPlate(dw, "first_course"),
    plateSecond: pickPlate(dw, "second_course_garnish"),
    plateDessert: pickPlate(dw, "dessert"),
    plateBread: pickPlate(dw, "bread"),
    diningCauses: record.dining_causes ?? [],
    studentTestimonials: record.student_testimonials ?? "",
    diningComments: record.dining_comments ?? "",
    observations: record.observations ?? "",
    wasteDestinationDetail: record.waste_destination_detail ?? "",
  };
}
