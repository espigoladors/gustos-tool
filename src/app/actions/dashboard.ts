"use server";

import { createClient } from "@/lib/supabase/server";
import { calculateImpacts } from "@/lib/calculations/impacts";
import { countInterventionsInWindow } from "@/lib/interventions/alignment";
import { getSchoolYearFromDate } from "@/lib/utils/school-year";
import type { PeriodType } from "@/types";

// ─── Detalle completo de un registro diario ───────────────────────────────

export type RecordDetail = {
  id: string;
  school_id: string;
  period_id: string;
  record_date: string;
  shift_name: string | null;
  school_year: string | null;
  trimester: string | null;
  total_diners: number;
  observations: string | null;
  waste_destination: string | null;
  waste_destination_detail: string | null;
  module_scope: "kitchen" | "dining" | "both" | null;
  menu_description: string | null;
  is_single_course: boolean;
  kitchen_comments: string | null;
  dining_comments: string | null;
  kitchen_destination: string | null;
  dining_destination: string | null;
  // Bloque «Donación + destino del MA» por módulo (migración 044, DARPA-08)
  kitchen_donation_kg: number;
  kitchen_donation_temperature: string | null;
  kitchen_destination_kg: number;
  dining_donation_kg: number;
  dining_donation_temperature: string | null;
  dining_destination_kg: number;
  status: "draft" | "completed";
  created_at: string;
  // Period
  period_type: string;
  period_start: string;
  period_end: string;
  // Kitchen
  kitchen_waste: {
    spoiled_food_kg: number;
    service_surplus_kg: number;
    spoiled_causes: string[];
    spoiled_causes_other: string | null;
    surplus_causes: string[];
    surplus_causes_other: string | null;
    donation_kg: number;
    donation_temperature: string | null;
  } | null;
  // Dining
  dining_waste: {
    course_type: string;
    waste_kg: number;
    repetitions_count: number | null;
    repetitions_kg: number | null;
  }[];
  dining_causes: string[];
  dining_causes_other: string | null;
  student_testimonials: string | null;
  // Menu
  menu_items: {
    course_type: string;
    main_ingredient_id: string | null;
    secondary_ingredient_id: string | null;
    portion_grams: number | null;
    translations: { locale: string; food_name: string }[];
  }[];
  // Photos
  photo_count: number;
  photo_urls: string[];
  photos: { storage_path: string; url: string; file_name: string | null }[];
  // Computed KPIs
  totalDiners: number;
  kitchenWasteKg: number;
  diningWasteKg: number;
  totalWasteKg: number;
  wastePerDinerG: number;
  wasteIndex: number;
  co2Kg: number;
  landPt: number;
  waterM3: number;
  mealsEquiv: number;
  economicEur: number;
};

export async function getRecordDetail(
  recordId: string
): Promise<RecordDetail | null> {
  const supabase = await createClient();

  const { data: record } = await supabase
    .from("daily_records")
    .select(
      `
      id, record_date, shift_name, total_diners,
      status, school_year, trimester, observations,
      waste_destination, waste_destination_detail, created_at, period_id, school_id,
      module_scope, menu_description, is_single_course,
      kitchen_comments, dining_comments,
      kitchen_destination, dining_destination,
      kitchen_donation_kg, kitchen_donation_temperature, kitchen_destination_kg,
      dining_donation_kg, dining_donation_temperature, dining_destination_kg,
      kitchen_waste (
        spoiled_food_kg, service_surplus_kg,
        spoiled_causes, spoiled_causes_other,
        surplus_causes, surplus_causes_other,
        donation_kg, donation_temperature
      ),
      dining_waste (course_type, waste_kg, repetitions_count, repetitions_kg),
      dining_causes (causes, causes_other, student_testimonials),
      menu_items (course_type, main_ingredient_id, secondary_ingredient_id, portion_grams, menu_item_translations(locale, food_name)),
      record_photos (storage_path, file_name)
    `
    )
    .eq("id", recordId)
    .single();

  if (!record) return null;

  // Verify access
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();
  if (!profile) return null;
  const r = record as unknown as {
    school_id: string;
    period_id: string;
    [key: string]: unknown;
  };
  if (profile.role !== "superadmin" && profile.school_id !== r.school_id) {
    return null;
  }

  // Get period info
  const { data: period } = await supabase
    .from("quantification_periods")
    .select("period_type, start_date, end_date")
    .eq("id", r.period_id)
    .single();

  // Get signed photo URLs
  const photos = (r.record_photos as { storage_path: string; file_name: string | null }[] | null) ?? [];
  const photo_urls: string[] = [];
  const photosWithUrls: { storage_path: string; url: string; file_name: string | null }[] = [];
  for (const p of photos) {
    const { data } = await supabase.storage
      .from("schools")
      .createSignedUrl(p.storage_path, 3600);
    if (data?.signedUrl) {
      photo_urls.push(data.signedUrl);
      photosWithUrls.push({
        storage_path: p.storage_path,
        url: data.signedUrl,
        file_name: p.file_name ?? null,
      });
    }
  }

  // Parse sub-tables
  const kw = (r.kitchen_waste as RecordDetail["kitchen_waste"][] | null)?.[0] ?? null;
  const dining_waste = (r.dining_waste as RecordDetail["dining_waste"]) ?? [];
  const dc = (r.dining_causes as {
    causes: string[];
    causes_other: string | null;
    student_testimonials: string | null;
  }[] | null)?.[0];
  const rawMenuItems = (r.menu_items as (Omit<RecordDetail["menu_items"][number], "translations"> & {
    menu_item_translations?: { locale: string; food_name: string }[];
  })[] | null) ?? [];
  const menu_items: RecordDetail["menu_items"] = rawMenuItems.map((mi) => ({
    ...mi,
    translations: mi.menu_item_translations ?? [],
  }));

  // Compute KPIs
  const totalDiners = r.total_diners as number;
  const kitchenWasteKg = kw ? (kw.spoiled_food_kg + kw.service_surplus_kg) : 0;
  const diningWasteKg = dining_waste.reduce((s, dw) => s + (dw.waste_kg || 0), 0);
  const totalWasteKg = kitchenWasteKg + diningWasteKg;
  // MA mitjà per comensal (menjador): solo dining waste, no cocina.
  const wastePerDinerG = totalDiners > 0 ? (diningWasteKg / totalDiners) * 1000 : 0;

  // Waste index: diningWaste / totalServed × 100.
  // Servido = raciones × comensales + kg de repeticiones (revisión socios 20/07).
  const repetitionsKg = dining_waste.reduce(
    (s, dw) => s + (dw.repetitions_kg || 0),
    0
  );
  const totalServedKg =
    menu_items.reduce(
      (s, mi) => s + ((mi.portion_grams ?? 0) / 1000) * totalDiners,
      0
    ) + repetitionsKg;
  const wasteIndex = totalServedKg > 0 ? (diningWasteKg / totalServedKg) * 100 : 0;

  // Impactos JRC (CO₂, suelo, agua, àpats, económico) sobre DA total.
  const impacts = calculateImpacts(totalWasteKg);

  return {
    id: r.id as string,
    school_id: r.school_id as string,
    period_id: r.period_id as string,
    record_date: r.record_date as string,
    shift_name: r.shift_name as string | null,
    school_year: r.school_year as string | null,
    trimester: r.trimester as string | null,
    total_diners: totalDiners,
    observations: r.observations as string | null,
    waste_destination: r.waste_destination as string | null,
    waste_destination_detail: r.waste_destination_detail as string | null,
    module_scope: r.module_scope as RecordDetail["module_scope"],
    menu_description: r.menu_description as string | null,
    is_single_course: (r.is_single_course as boolean | null) ?? false,
    kitchen_comments: r.kitchen_comments as string | null,
    dining_comments: r.dining_comments as string | null,
    kitchen_destination: r.kitchen_destination as string | null,
    dining_destination: r.dining_destination as string | null,
    kitchen_donation_kg: (r.kitchen_donation_kg as number | null) ?? 0,
    kitchen_donation_temperature: r.kitchen_donation_temperature as string | null,
    kitchen_destination_kg: (r.kitchen_destination_kg as number | null) ?? 0,
    dining_donation_kg: (r.dining_donation_kg as number | null) ?? 0,
    dining_donation_temperature: r.dining_donation_temperature as string | null,
    dining_destination_kg: (r.dining_destination_kg as number | null) ?? 0,
    status: r.status as "draft" | "completed",
    created_at: r.created_at as string,
    period_type: period?.period_type ?? "before",
    period_start: period?.start_date ?? "",
    period_end: period?.end_date ?? "",
    kitchen_waste: kw,
    dining_waste,
    dining_causes: dc?.causes ?? [],
    dining_causes_other: dc?.causes_other ?? null,
    student_testimonials: dc?.student_testimonials ?? null,
    menu_items,
    photo_count: photos.length,
    photo_urls,
    photos: photosWithUrls,
    totalDiners,
    kitchenWasteKg,
    diningWasteKg,
    totalWasteKg,
    wastePerDinerG,
    wasteIndex,
    co2Kg: impacts.co2,
    landPt: impacts.land,
    waterM3: impacts.water,
    mealsEquiv: impacts.meals,
    economicEur: impacts.economic,
  };
}

export type DailyRecordRow = {
  id: string;
  record_date: string;
  shift_name: string | null;
  total_diners: number;
  status: string;
  kitchen_waste: {
    spoiled_food_kg: number;
    service_surplus_kg: number;
  }[];
  dining_waste: {
    course_type: string;
    waste_kg: number;
    repetitions_kg: number | null;
  }[];
  dining_causes: {
    causes: string[];
  }[];
  menu_items: {
    course_type: string;
    portion_grams: number | null;
  }[];
  /** Periodo (before/during/after) al que pertenece el registro vía period_id.
   *  Relación many-to-one → objeto (o null). Lo usa la gráfica de evolución
   *  diaria para segmentar/etiquetar por campaña. */
  quantification_periods?: { period_type: PeriodType } | null;
};

/** Fetch distinct school_years and trimesters available for a school */
export type DashboardMeta = {
  schoolYears: string[];
  trimestersByYear: Record<string, string[]>;
};

export async function getDashboardMeta(
  schoolId: string
): Promise<DashboardMeta> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("daily_records")
    .select("school_year, trimester")
    .eq("school_id", schoolId)
    .not("school_year", "is", null);

  if (!data || data.length === 0) {
    return { schoolYears: [], trimestersByYear: {} };
  }

  const schoolYearsSet = new Set<string>();
  const trimByYear: Record<string, Set<string>> = {};

  for (const row of data) {
    if (!row.school_year) continue;
    schoolYearsSet.add(row.school_year);
    if (!trimByYear[row.school_year]) trimByYear[row.school_year] = new Set();
    if (row.trimester) trimByYear[row.school_year].add(row.trimester);
  }

  const schoolYears = Array.from(schoolYearsSet).sort().reverse();
  const trimestersByYear: Record<string, string[]> = {};
  for (const year of schoolYears) {
    trimestersByYear[year] = Array.from(trimByYear[year] ?? []).sort();
  }

  return { schoolYears, trimestersByYear };
}

/** Fetch records filtered by school_year and optionally trimester (across all periods) */
export async function getDashboardDataFiltered(
  schoolId: string,
  schoolYear: string,
  trimester?: string
): Promise<DailyRecordRow[]> {
  const supabase = await createClient();

  let query = supabase
    .from("daily_records")
    .select(
      `
      id,
      record_date,
      shift_name,
      total_diners,
      status,
      kitchen_waste (spoiled_food_kg, service_surplus_kg),
      dining_waste (course_type, waste_kg, repetitions_kg),
      dining_causes (causes),
      menu_items (course_type, portion_grams),
      quantification_periods ( period_type )
    `
    )
    .eq("school_id", schoolId)
    .eq("school_year", schoolYear)
    .order("record_date", { ascending: true });

  if (trimester) {
    query = query.eq("trimester", trimester);
  }

  const { data } = await query;
  return (data as unknown as DailyRecordRow[]) || [];
}

export type PeriodComparisonRow = {
  period_type: PeriodType;
  exists: boolean;
  startDate: string | null;
  endDate: string | null;
  totalWasteKg: number;
  kitchenWasteKg: number;
  diningWasteKg: number;
  totalDiners: number;
  recordCount: number;
  /** g de DA de comedor por comensal y día — misma fórmula que el KPI
   *  `daily_avg` de KPICards: (kg comedor ÷ comensales) × 1000. */
  gPerDinerDay: number;
  /** Intervenciones activas de la escuela que solapan esta ventana. */
  interventionsCount: number;
};

/** Fetch summary data for ALL periods (for comparison chart).
 *  Devuelve SIEMPRE los 3 periodos canónicos (before/during/after) en orden,
 *  con totales a 0 cuando el periodo no existe o no tiene registros, para que
 *  la comparativa nunca omita "after" (post-intervención).
 *
 *  `schoolYear` acota la comparativa a un curso escolar. El curso se deriva de
 *  `start_date` con `getSchoolYearFromDate` y NO de la columna `school_year` de
 *  la tabla, inconsistente en los datos importados (ver period-templates.ts).
 *  Sin `schoolYear` se fusionan todos los cursos (comportamiento histórico). */
export async function getAllPeriodsData(
  schoolId: string,
  schoolYear?: string
): Promise<PeriodComparisonRow[]> {
  const supabase = await createClient();

  const { data: allPeriods } = await supabase
    .from("quantification_periods")
    .select("id, period_type, start_date, end_date")
    .eq("school_id", schoolId)
    .order("start_date", { ascending: true });

  const periods = (allPeriods ?? []).filter(
    (p) => !schoolYear || getSchoolYearFromDate(p.start_date) === schoolYear
  );

  type PeriodTotals = {
    totalWasteKg: number;
    kitchenWasteKg: number;
    diningWasteKg: number;
    totalDiners: number;
    recordCount: number;
  };
  const emptyTotals = (): PeriodTotals => ({
    totalWasteKg: 0,
    kitchenWasteKg: 0,
    diningWasteKg: 0,
    totalDiners: 0,
    recordCount: 0,
  });

  const totalsByType = new Map<PeriodType, PeriodTotals>();
  // Rango de fechas por tipo (min start – max end si hubiera varios cursos).
  // Permite al chart mostrar las fechas de cada ventana de medición y
  // distinguir "periodo sin registros" de "periodo inexistente".
  const datesByType = new Map<PeriodType, { start: string; end: string }>();
  const typeByPeriodId = new Map<string, PeriodType>();

  for (const period of periods) {
    const type = period.period_type as PeriodType;
    typeByPeriodId.set(period.id, type);
    totalsByType.set(type, totalsByType.get(type) ?? emptyTotals());

    const dates = datesByType.get(type);
    datesByType.set(type, {
      start:
        dates && dates.start < period.start_date ? dates.start : period.start_date,
      end: dates && dates.end > period.end_date ? dates.end : period.end_date,
    });
  }

  // Una sola query para todas las ventanas (antes: una por periodo).
  if (periods.length > 0) {
    const { data: records } = await supabase
      .from("daily_records")
      .select(
        `
        period_id,
        total_diners,
        kitchen_waste (spoiled_food_kg, service_surplus_kg),
        dining_waste (course_type, waste_kg, repetitions_kg)
      `
      )
      .in(
        "period_id",
        periods.map((p) => p.id)
      )
      .eq("school_id", schoolId);

    for (const r of (records ?? []) as unknown as (DailyRecordRow & {
      period_id: string;
    })[]) {
      const type = typeByPeriodId.get(r.period_id);
      if (!type) continue;
      const acc = totalsByType.get(type) ?? emptyTotals();
      const kw = r.kitchen_waste?.[0];
      const kitchen =
        (kw?.spoiled_food_kg || 0) + (kw?.service_surplus_kg || 0);
      const dining = (r.dining_waste || []).reduce(
        (sum, dw) => sum + (dw.waste_kg || 0),
        0
      );
      acc.kitchenWasteKg += kitchen;
      acc.diningWasteKg += dining;
      acc.totalWasteKg += kitchen + dining;
      acc.totalDiners += r.total_diners;
      acc.recordCount += 1;
      totalsByType.set(type, acc);
    }
  }

  // Intervenciones reales de la escuela: cada ventana muestra cuántas la
  // solapan, porque no todas las escuelas intervinieron en las mismas fechas.
  const { data: interventions } = await supabase
    .from("interventions")
    .select("start_date, end_date, is_active")
    .eq("school_id", schoolId);

  // Orden canónico fijo: la comparativa siempre contempla los 3 periodos,
  // aunque alguno (p. ej. "after") no tenga datos todavía. `exists` distingue
  // "periodo definido sin registros" de "periodo no definido en la escuela".
  const ORDER: PeriodType[] = ["before", "during", "after"];
  return ORDER.map((period_type) => {
    const totals = totalsByType.get(period_type) ?? emptyTotals();
    const dates = datesByType.get(period_type);
    return {
      period_type,
      exists: totalsByType.has(period_type),
      startDate: dates?.start ?? null,
      endDate: dates?.end ?? null,
      ...totals,
      gPerDinerDay:
        totals.totalDiners > 0
          ? (totals.diningWasteKg / totals.totalDiners) * 1000
          : 0,
      interventionsCount: countInterventionsInWindow(
        interventions ?? [],
        dates?.start ?? null,
        dates?.end ?? null
      ),
    };
  });
}
