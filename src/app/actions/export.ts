"use server";

import { createClient } from "@/lib/supabase/server";
import {
  calculateImpacts,
  calculateWasteIndex,
  calculateWastePerDiner,
  gramsToKg,
} from "@/lib/calculations/impacts";

/**
 * Row detallado para exportación — incluye causas de cocina, donaciones,
 * detalle de menú y metadatos de curso/trimestre.
 */
export type ExportDailyRow = {
  id: string;
  record_date: string;
  shift_name: string | null;
  total_diners: number;
  status: string;
  school_year: string | null;
  trimester: string | null;
  observations: string | null;
  waste_destination: string | null;
  waste_destination_detail: string | null;
  module_scope: "kitchen" | "dining" | "both" | null;
  menu_description: string | null;
  is_single_course: boolean | null;
  kitchen_comments: string | null;
  dining_comments: string | null;
  kitchen_destination: string | null;
  dining_destination: string | null;
  kitchen_donation_kg: number | null;
  kitchen_donation_temperature: string | null;
  kitchen_destination_kg: number | null;
  dining_donation_kg: number | null;
  dining_donation_temperature: string | null;
  dining_destination_kg: number | null;
  kitchen_waste: {
    spoiled_food_kg: number;
    service_surplus_kg: number;
    spoiled_causes: string[] | null;
    surplus_causes: string[] | null;
    spoiled_causes_other: string | null;
    surplus_causes_other: string | null;
    donation_kg: number | null;
    donation_temperature: string | null;
  }[];
  dining_waste: {
    course_type: string;
    waste_kg: number;
    repetitions_count: number | null;
    repetitions_kg: number | null;
  }[];
  dining_causes: {
    causes: string[];
    causes_other: string | null;
    student_testimonials: string | null;
  }[];
  menu_items: {
    course_type: string;
    main_ingredient_id: string | null;
    secondary_ingredient_id: string | null;
    portion_grams: number | null;
    translations?: { locale: string; food_name: string }[];
  }[];
};

export type ExportRecordRow = ExportDailyRow & {
  kitchenWasteKg: number;
  diningWasteKg: number;
  totalWasteKg: number;
  totalDiners: number;
  totalServedKg: number;
  wasteIndex: number;
  co2: number;
  economic: number;
};

export type CauseCount = {
  causeId: string;
  count: number;
  type: "dining" | "kitchen_spoiled" | "kitchen_surplus";
};

export type ExportData = {
  schoolName: string;
  schoolCity: string | null;
  schoolRegion: string | null;
  periodType: string;
  /** Formato curso escolar "YYYY-YYYY" (cuando filtro por curso/trimestre). */
  schoolYear: string | null;
  trimester: string | null;
  startDate: string;
  endDate: string;
  records: ExportRecordRow[];
  totals: {
    kitchenWasteKg: number;
    diningWasteKg: number;
    totalWasteKg: number;
    totalDiners: number;
    wasteIndex: number;
    wastePerDiner: number;
    co2: number;
    land: number;
    water: number;
    meals: number;
    economic: number;
  };
  /** Ranking combinado cocina + comedor con tipo de origen */
  topCauses: CauseCount[];
  /** Total de menciones de causas (para calcular porcentajes) */
  totalCauseCount: number;
  /** Top 16 combinaciones de ingredientes más desperdiciadas */
  topWasted: TopWastedFood[];
};

export type TopWastedFood = {
  mainIngredientId: string | null;
  secondaryIngredientId: string | null;
  courseType: string;
  totalWasteKg: number;
  /** Kg servidos de ese plato (ración media × comensales, acumulado por día).
   *  Permite expresar el desperdicio en % sobre lo servido, igual que el
   *  índice de DA. 0 si no se registró la ración. */
  totalServedKg: number;
};

const DAILY_SELECT = `
  id,
  record_date,
  shift_name,
  total_diners,
  status,
  school_year,
  trimester,
  observations,
  waste_destination,
  waste_destination_detail,
  module_scope,
  menu_description,
  is_single_course,
  kitchen_comments,
  dining_comments,
  kitchen_destination,
  dining_destination,
  kitchen_donation_kg,
  kitchen_donation_temperature,
  kitchen_destination_kg,
  dining_donation_kg,
  dining_donation_temperature,
  dining_destination_kg,
  kitchen_waste (
    spoiled_food_kg,
    service_surplus_kg,
    spoiled_causes,
    surplus_causes,
    spoiled_causes_other,
    surplus_causes_other,
    donation_kg,
    donation_temperature
  ),
  dining_waste (course_type, waste_kg, repetitions_count, repetitions_kg),
  dining_causes (causes, causes_other, student_testimonials),
  menu_items (course_type, main_ingredient_id, secondary_ingredient_id, portion_grams, menu_item_translations(locale, food_name))
`;

/**
 * Lista los cursos escolares (school_year) con registros, de TODAS las escuelas.
 * Para el selector del export global (solo lo consume superadmin). Orden desc.
 */
export async function getAllSchoolYears(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("daily_records")
    .select("school_year")
    .not("school_year", "is", null);

  const set = new Set<string>();
  for (const r of (data as { school_year: string | null }[] | null) ?? []) {
    if (r.school_year) set.add(r.school_year);
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

/** Export filtrado por school_year + trimestre (a través de todos los periods). */
export async function getExportDataFiltered(
  schoolId: string,
  schoolYear: string,
  trimester?: string
): Promise<ExportData | null> {
  const supabase = await createClient();

  const schoolRes = await supabase
    .from("schools")
    .select("name, city, autonomous_community")
    .eq("id", schoolId)
    .single();

  if (!schoolRes.data) return null;

  let query = supabase
    .from("daily_records")
    .select(DAILY_SELECT)
    .eq("school_id", schoolId)
    .eq("school_year", schoolYear)
    .order("record_date", { ascending: true });

  if (trimester) {
    query = query.eq("trimester", trimester);
  }

  const { data: rawRecords } = await query;
  const rows = (rawRecords as unknown as ExportDailyRow[]) || [];

  const dates = rows.map((r) => r.record_date).sort();
  const startDate = dates[0] ?? schoolYear.split("-")[0] + "-09-01";
  const endDate = dates[dates.length - 1] ?? schoolYear.split("-")[1] + "-06-30";

  return buildExportData(
    schoolRes.data.name,
    schoolRes.data.city ?? null,
    schoolRes.data.autonomous_community ?? null,
    trimester
      ? `${schoolYear} · T${trimester === "first" ? "1" : trimester === "second" ? "2" : "3"}`
      : schoolYear,
    schoolYear,
    trimester ?? null,
    startDate,
    endDate,
    rows
  );
}

function buildExportData(
  schoolName: string,
  schoolCity: string | null,
  schoolRegion: string | null,
  periodType: string,
  schoolYear: string | null,
  trimester: string | null,
  startDate: string,
  endDate: string,
  rawRecords: ExportDailyRow[]
): ExportData {
  const records: ExportRecordRow[] = rawRecords.map((r) => {
    const kw = r.kitchen_waste?.[0];
    const kitchenWasteKg =
      (kw?.spoiled_food_kg || 0) + (kw?.service_surplus_kg || 0);
    const diningWasteKg = (r.dining_waste || []).reduce(
      (sum, dw) => sum + (dw.waste_kg || 0),
      0
    );
    const totalWasteKg = kitchenWasteKg + diningWasteKg;
    const totalDiners = r.total_diners;

    // Servido = raciones × comensales + kg de repeticiones (revisión socios 20/07):
    // las repeticiones son «servido», por eso cuentan en el denominador del índice.
    const repetitionsKg = (r.dining_waste || []).reduce(
      (sum, dw) => sum + (dw.repetitions_kg || 0),
      0
    );
    const totalServedKg =
      (r.menu_items || []).reduce((sum, mi) => {
        const portionKg = mi.portion_grams ? gramsToKg(mi.portion_grams) : 0;
        return sum + portionKg * totalDiners;
      }, 0) + repetitionsKg;

    const wasteIndex = calculateWasteIndex(diningWasteKg, totalServedKg);
    const impacts = calculateImpacts(totalWasteKg);

    return {
      ...r,
      kitchenWasteKg,
      diningWasteKg,
      totalWasteKg,
      totalDiners,
      totalServedKg,
      wasteIndex,
      co2: impacts.co2,
      economic: impacts.economic,
    };
  });

  const totalKitchen = records.reduce((s, r) => s + r.kitchenWasteKg, 0);
  const totalDining = records.reduce((s, r) => s + r.diningWasteKg, 0);
  const totalWaste = totalKitchen + totalDining;
  const totalDiners = records.reduce((s, r) => s + r.totalDiners, 0);
  const totalServed = records.reduce((s, r) => s + r.totalServedKg, 0);
  const impacts = calculateImpacts(totalWaste);

  // Contar causas por tipo (cocina mal estado / cocina excedentes / comedor)
  const byType: Record<CauseCount["type"], Record<string, number>> = {
    dining: {},
    kitchen_spoiled: {},
    kitchen_surplus: {},
  };

  for (const r of records) {
    for (const dc of r.dining_causes || []) {
      for (const c of dc.causes || []) {
        byType.dining[c] = (byType.dining[c] || 0) + 1;
      }
    }
    for (const kw of r.kitchen_waste || []) {
      for (const c of kw.spoiled_causes || []) {
        byType.kitchen_spoiled[c] = (byType.kitchen_spoiled[c] || 0) + 1;
      }
      for (const c of kw.surplus_causes || []) {
        byType.kitchen_surplus[c] = (byType.kitchen_surplus[c] || 0) + 1;
      }
    }
  }

  const allCauses: CauseCount[] = [
    ...Object.entries(byType.dining).map(([causeId, count]) => ({
      causeId,
      count,
      type: "dining" as const,
    })),
    ...Object.entries(byType.kitchen_spoiled).map(([causeId, count]) => ({
      causeId,
      count,
      type: "kitchen_spoiled" as const,
    })),
    ...Object.entries(byType.kitchen_surplus).map(([causeId, count]) => ({
      causeId,
      count,
      type: "kitchen_surplus" as const,
    })),
  ];

  const topCauses = allCauses.sort((a, b) => b.count - a.count).slice(0, 5);
  const totalCauseCount = allCauses.reduce((s, c) => s + c.count, 0);

  // Alimentos más desperdiciados: cruza menu_items con dining_waste por course_type
  const foodWasteMap = new Map<string, TopWastedFood>();
  const courseToWasteType: Record<string, string> = {
    first_course: "first_course",
    second_course: "second_course_garnish",
    dessert: "dessert",
    bread: "bread",
  };
  for (const r of records) {
    const wasteByType: Record<string, number> = {};
    const repetitionsByType: Record<string, number> = {};
    for (const dw of r.dining_waste || []) {
      wasteByType[dw.course_type] = (wasteByType[dw.course_type] || 0) + (dw.waste_kg || 0);
      repetitionsByType[dw.course_type] =
        (repetitionsByType[dw.course_type] || 0) + (dw.repetitions_kg || 0);
    }
    for (const mi of r.menu_items || []) {
      if (!mi.main_ingredient_id) continue;
      const wasteType = courseToWasteType[mi.course_type];
      if (!wasteType) continue;
      const wasteKg = wasteByType[wasteType] || 0;
      if (wasteKg <= 0) continue;
      // Servido de ese plato ese día: ración media (g→kg) × comensales + kg de
      // repeticiones de ese plato (revisión socios 20/07). El % del ranking usa
      // este servido, coherente con el índice de MA.
      const servedKg =
        (mi.portion_grams ? gramsToKg(mi.portion_grams) * (r.total_diners || 0) : 0) +
        (repetitionsByType[wasteType] || 0);
      const key = `${mi.main_ingredient_id}:${mi.secondary_ingredient_id ?? ""}:${mi.course_type}`;
      const existing = foodWasteMap.get(key);
      if (existing) {
        existing.totalWasteKg += wasteKg;
        existing.totalServedKg += servedKg;
      } else {
        foodWasteMap.set(key, {
          mainIngredientId: mi.main_ingredient_id,
          secondaryIngredientId: mi.secondary_ingredient_id ?? null,
          courseType: mi.course_type,
          totalWasteKg: wasteKg,
          totalServedKg: servedKg,
        });
      }
    }
  }
  // Ordenar por ÍNDICE (% = malbaratament/servit) descendente, no por kg (revisión
  // socios 20/07, Pendiente 03). Los platos sin servido registrado van al final.
  const wastePct = (f: TopWastedFood) =>
    f.totalServedKg > 0 ? f.totalWasteKg / f.totalServedKg : -Infinity;
  const topWasted = [...foodWasteMap.values()]
    .sort((a, b) => wastePct(b) - wastePct(a))
    .slice(0, 16);

  return {
    schoolName,
    schoolCity,
    schoolRegion,
    periodType,
    schoolYear,
    trimester,
    startDate,
    endDate,
    records,
    totals: {
      kitchenWasteKg: totalKitchen,
      diningWasteKg: totalDining,
      totalWasteKg: totalWaste,
      totalDiners,
      wasteIndex: calculateWasteIndex(totalDining, totalServed),
      // MA mitjà per comensal (menjador): solo dining waste.
      wastePerDiner: calculateWastePerDiner(totalDining, totalDiners),
      co2: impacts.co2,
      land: impacts.land,
      water: impacts.water,
      meals: impacts.meals,
      economic: impacts.economic,
    },
    topCauses,
    totalCauseCount,
    topWasted,
  };
}
