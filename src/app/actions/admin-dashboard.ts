"use server";

import { createClient } from "@/lib/supabase/server";
import { overlapsWindow } from "@/lib/interventions/alignment";
import { getSchoolYearFromDate } from "@/lib/utils/school-year";
import type { PeriodType } from "@/types";

export type AdminDashboardStats = {
  schoolsCount: number;
  schoolUsersCount: number;
  completedRecordsCount: number;
  totalWasteKg: number;
  totalCo2Kg: number;
  totalWaterM3: number;
  totalEconomicEur: number;
  totalMealsEquivalent: number;
  wasteBySchool: { name: string; waste_kg: number }[];
  wasteByMonth: { month: string; kitchen_kg: number; dining_kg: number }[];
};

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const supabase = await createClient();

  const [
    schoolsResult,
    schoolUsersResult,
    completedRecordsResult,
    calculationsResult,
    schoolsListResult,
  ] = await Promise.all([
    supabase.from("schools").select("*", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "school"),
    supabase
      .from("daily_records")
      .select("*", { count: "exact", head: true })
      .eq("status", "completed"),
    supabase.from("daily_calculations").select(
      "school_id, record_date, total_waste_kg, kitchen_waste_total_kg, dining_waste_total_kg, impact_co2_kg, impact_water_m3, impact_economic_eur, impact_meals_equivalent"
    ),
    supabase.from("schools").select("id, name"),
  ]);

  const schoolNameMap = new Map(
    (schoolsListResult.data ?? []).map((s) => [s.id, s.name])
  );

  const calculations = calculationsResult.data ?? [];
  let totalWasteKg = 0;
  let totalCo2Kg = 0;
  let totalWaterM3 = 0;
  let totalEconomicEur = 0;
  let totalMealsEquivalent = 0;

  const wasteBySchoolMap = new Map<string, number>();
  const wasteByMonthMap = new Map<
    string,
    { kitchen_kg: number; dining_kg: number }
  >();

  for (const calc of calculations) {
    totalWasteKg += calc.total_waste_kg ?? 0;
    totalCo2Kg += calc.impact_co2_kg ?? 0;
    totalWaterM3 += calc.impact_water_m3 ?? 0;
    totalEconomicEur += calc.impact_economic_eur ?? 0;
    totalMealsEquivalent += calc.impact_meals_equivalent ?? 0;

    // Agrupación por escuela
    const sid = calc.school_id as string;
    wasteBySchoolMap.set(sid, (wasteBySchoolMap.get(sid) ?? 0) + (calc.total_waste_kg ?? 0));

    // Agrupación por mes (YYYY-MM)
    if (calc.record_date) {
      const month = String(calc.record_date).slice(0, 7);
      const existing = wasteByMonthMap.get(month) ?? { kitchen_kg: 0, dining_kg: 0 };
      wasteByMonthMap.set(month, {
        kitchen_kg: existing.kitchen_kg + (calc.kitchen_waste_total_kg ?? 0),
        dining_kg: existing.dining_kg + (calc.dining_waste_total_kg ?? 0),
      });
    }
  }

  const wasteBySchool = Array.from(wasteBySchoolMap.entries())
    .map(([id, waste_kg]) => ({
      name: schoolNameMap.get(id) ?? id,
      waste_kg,
    }))
    .filter((s) => s.waste_kg > 0)
    .sort((a, b) => b.waste_kg - a.waste_kg);

  const wasteByMonth = Array.from(wasteByMonthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({ month, ...data }));

  return {
    schoolsCount: schoolsResult.count ?? 0,
    schoolUsersCount: schoolUsersResult.count ?? 0,
    completedRecordsCount: completedRecordsResult.count ?? 0,
    totalWasteKg,
    totalCo2Kg,
    totalWaterM3,
    totalEconomicEur,
    totalMealsEquivalent,
    wasteBySchool,
    wasteByMonth,
  };
}

// ─── Comparativa agregada entre periodos (alineación relativa) ──────────────

const PERIOD_ORDER: PeriodType[] = ["before", "during", "after"];

export type AdminPeriodPhase = {
  start: string;
  end: string;
  days: number;
  diningKg: number;
  diners: number;
  gPerDinerDay: number;
};

export type AdminPeriodComparison = {
  schoolYear: string | null;
  availableSchoolYears: string[];
  totals: {
    period_type: PeriodType;
    diningKg: number;
    totalKg: number;
    diners: number;
    days: number;
    schoolsWithData: number;
    gPerDinerDay: number;
  }[];
  /** Δ% before→after sobre la cohorte de escuelas con datos en AMBAS fases. */
  deltaBeforeAfterPct: number | null;
  pairedSchoolsCount: number;
  schoolsCount: number;
  schools: {
    schoolId: string;
    name: string;
    phases: Record<PeriodType, AdminPeriodPhase | null>;
    deltaPct: number | null;
    interventionsInDuring: number;
  }[];
};

/**
 * Comparativa antes/durante/después agregando TODAS las escuelas.
 *
 * Alineación RELATIVA: cada escuela aporta su propia ventana de medición, no
 * un tramo de calendario común — las intervenciones no ocurrieron en las
 * mismas fechas en todos los centros, así que comparar por trimestre natural
 * daría una lectura falsa.
 *
 * La métrica es g de DA de comedor por comensal y día
 * (Σ kg comedor ÷ Σ comensales × 1000), idéntica al KPI de escuela y
 * equivalente a la media de los centros ponderada por comensales.
 *
 * Nota: igual que el resto del panel admin, incluye registros en borrador.
 */
export async function getAdminPeriodComparison(
  schoolYear?: string
): Promise<AdminPeriodComparison> {
  const supabase = await createClient();

  const [periodsResult, calcResult, interventionsResult, schoolsResult] =
    await Promise.all([
      supabase
        .from("quantification_periods")
        .select("id, school_id, period_type, start_date, end_date"),
      supabase
        .from("daily_calculations")
        .select(
          "period_id, school_id, total_diners, dining_waste_total_kg, total_waste_kg"
        ),
      supabase
        .from("interventions")
        .select("school_id, start_date, end_date, is_active"),
      supabase.from("schools").select("id, name"),
    ]);

  const allPeriods = periodsResult.data ?? [];
  // El curso se deriva de start_date: la columna school_year de la tabla es
  // inconsistente en los datos importados (ver period-templates.ts).
  const availableSchoolYears = Array.from(
    new Set(allPeriods.map((p) => getSchoolYearFromDate(p.start_date)))
  ).sort((a, b) => b.localeCompare(a));

  const selectedYear = schoolYear ?? availableSchoolYears[0] ?? null;
  const periods = selectedYear
    ? allPeriods.filter(
        (p) => getSchoolYearFromDate(p.start_date) === selectedYear
      )
    : [];

  // La pertenencia a este Map ES el filtro de curso de los registros.
  const periodById = new Map(
    periods.map((p) => [
      p.id as string,
      {
        schoolId: p.school_id as string,
        type: p.period_type as PeriodType,
        start: p.start_date as string,
        end: p.end_date as string,
      },
    ])
  );

  type Acc = { diningKg: number; totalKg: number; diners: number; days: number };
  const emptyAcc = (): Acc => ({ diningKg: 0, totalKg: 0, diners: 0, days: 0 });

  const totalsByType = new Map<PeriodType, Acc>();
  const schoolsWithDataByType = new Map<PeriodType, Set<string>>();
  // schoolId → period_type → acumulado
  const bySchool = new Map<string, Map<PeriodType, Acc>>();
  // schoolId → period_type → ventana real
  const windowsBySchool = new Map<
    string,
    Map<PeriodType, { start: string; end: string }>
  >();

  for (const p of periods) {
    const sid = p.school_id as string;
    const type = p.period_type as PeriodType;
    const windows = windowsBySchool.get(sid) ?? new Map();
    const prev = windows.get(type);
    windows.set(type, {
      start: prev && prev.start < p.start_date ? prev.start : p.start_date,
      end: prev && prev.end > p.end_date ? prev.end : p.end_date,
    });
    windowsBySchool.set(sid, windows);
  }

  for (const calc of calcResult.data ?? []) {
    const period = periodById.get(calc.period_id as string);
    if (!period) continue;
    const { type, schoolId } = period;

    const totals = totalsByType.get(type) ?? emptyAcc();
    totals.diningKg += calc.dining_waste_total_kg ?? 0;
    totals.totalKg += calc.total_waste_kg ?? 0;
    totals.diners += calc.total_diners ?? 0;
    totals.days += 1;
    totalsByType.set(type, totals);

    const schools = schoolsWithDataByType.get(type) ?? new Set<string>();
    schools.add(schoolId);
    schoolsWithDataByType.set(type, schools);

    const perSchool = bySchool.get(schoolId) ?? new Map<PeriodType, Acc>();
    const acc = perSchool.get(type) ?? emptyAcc();
    acc.diningKg += calc.dining_waste_total_kg ?? 0;
    acc.totalKg += calc.total_waste_kg ?? 0;
    acc.diners += calc.total_diners ?? 0;
    acc.days += 1;
    perSchool.set(type, acc);
    bySchool.set(schoolId, perSchool);
  }

  const gPerDiner = (diningKg: number, diners: number) =>
    diners > 0 ? (diningKg / diners) * 1000 : 0;

  const schoolNameMap = new Map(
    (schoolsResult.data ?? []).map((s) => [s.id as string, s.name as string])
  );
  const interventions = interventionsResult.data ?? [];

  const schools = Array.from(bySchool.entries())
    .map(([schoolId, perSchool]) => {
      const windows = windowsBySchool.get(schoolId);
      const phases = Object.fromEntries(
        PERIOD_ORDER.map((type) => {
          const acc = perSchool.get(type);
          const win = windows?.get(type);
          if (!acc || !win) return [type, null];
          return [
            type,
            {
              start: win.start,
              end: win.end,
              days: acc.days,
              diningKg: acc.diningKg,
              diners: acc.diners,
              gPerDinerDay: gPerDiner(acc.diningKg, acc.diners),
            } satisfies AdminPeriodPhase,
          ];
        })
      ) as Record<PeriodType, AdminPeriodPhase | null>;

      const before = phases.before;
      const after = phases.after;
      const deltaPct =
        before && after && before.gPerDinerDay > 0
          ? ((after.gPerDinerDay - before.gPerDinerDay) / before.gPerDinerDay) *
            100
          : null;

      const duringWindow = windows?.get("during");
      const interventionsInDuring = duringWindow
        ? interventions.filter(
            (i) =>
              i.school_id === schoolId &&
              i.is_active &&
              overlapsWindow(
                i.start_date,
                i.end_date,
                duringWindow.start,
                duringWindow.end
              )
          ).length
        : 0;

      return {
        schoolId,
        name: schoolNameMap.get(schoolId) ?? schoolId,
        phases,
        deltaPct,
        interventionsInDuring,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  // Δ% global sobre cohorte pareada: mezclar escuelas distintas en cada fase
  // sesgaría el resultado por composición (no todas tienen "después" aún).
  const paired = schools.filter(
    (s) => s.phases.before && s.phases.after && s.phases.before.diners > 0
  );
  const cohortBeforeKg = paired.reduce(
    (sum, s) => sum + (s.phases.before?.diningKg ?? 0),
    0
  );
  const cohortBeforeDiners = paired.reduce(
    (sum, s) => sum + (s.phases.before?.diners ?? 0),
    0
  );
  const cohortAfterKg = paired.reduce(
    (sum, s) => sum + (s.phases.after?.diningKg ?? 0),
    0
  );
  const cohortAfterDiners = paired.reduce(
    (sum, s) => sum + (s.phases.after?.diners ?? 0),
    0
  );
  const cohortBefore = gPerDiner(cohortBeforeKg, cohortBeforeDiners);
  const cohortAfter = gPerDiner(cohortAfterKg, cohortAfterDiners);
  const deltaBeforeAfterPct =
    paired.length > 0 && cohortBefore > 0
      ? ((cohortAfter - cohortBefore) / cohortBefore) * 100
      : null;

  return {
    schoolYear: selectedYear,
    availableSchoolYears,
    totals: PERIOD_ORDER.map((period_type) => {
      const acc = totalsByType.get(period_type) ?? emptyAcc();
      return {
        period_type,
        ...acc,
        schoolsWithData: schoolsWithDataByType.get(period_type)?.size ?? 0,
        gPerDinerDay: gPerDiner(acc.diningKg, acc.diners),
      };
    }),
    deltaBeforeAfterPct,
    pairedSchoolsCount: paired.length,
    schoolsCount: schools.length,
    schools,
  };
}
