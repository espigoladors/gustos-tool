"use server";

import { createServiceClient } from "@/lib/supabase/service";

export type PublicStats = {
  schoolsCount: number;
  totalWasteKg: number;
  avgDailyWastePerDinerG: number;
};

export async function getPublicStats(): Promise<PublicStats> {
  const supabase = createServiceClient();

  // Count schools
  const { count: schoolsCount } = await supabase
    .from("schools")
    .select("id", { count: "exact", head: true });

  // Sum kitchen waste
  const { data: kitchenRows } = await supabase
    .from("kitchen_waste")
    .select("spoiled_food_kg, service_surplus_kg");

  const kitchenKg = (kitchenRows ?? []).reduce(
    (sum, r) => sum + (r.spoiled_food_kg ?? 0) + (r.service_surplus_kg ?? 0),
    0
  );

  // Sum dining waste
  const { data: diningRows } = await supabase
    .from("dining_waste")
    .select("waste_kg");

  const diningKg = (diningRows ?? []).reduce(
    (sum, r) => sum + (r.waste_kg ?? 0),
    0
  );

  const totalWasteKg = kitchenKg + diningKg;

  // TODO (Q1): validar fórmula con producto. Provisionalmente: MA total (kg) /
  // (suma de comensales × días con registro). Usamos daily_records completados
  // como proxy de "días de registro".
  const { data: records } = await supabase
    .from("daily_records")
    .select("total_diners, status")
    .eq("status", "completed");

  let totalDiners = 0;
  let totalDays = 0;
  (records ?? []).forEach((r) => {
    const diners = r.total_diners ?? 0;
    totalDiners += diners;
    if (diners > 0) totalDays += 1;
  });

  // MA mitjà diari per comensal (menjador): solo dining waste, no cocina.
  const avgDailyWastePerDinerKg =
    totalDiners > 0 && totalDays > 0 ? diningKg / totalDiners : 0;
  const avgDailyWastePerDinerG = avgDailyWastePerDinerKg * 1000;

  return {
    schoolsCount: schoolsCount ?? 0,
    totalWasteKg,
    avgDailyWastePerDinerG,
  };
}
