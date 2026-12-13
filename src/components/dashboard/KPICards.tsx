"use client";

import { useTranslations } from "next-intl";
import { Scale, User, Percent, Cloud, Euro, UtensilsCrossed } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { DailyRecordRow } from "@/app/actions/dashboard";
import {
  calculateImpacts,
  calculateWasteIndex,
  calculateWastePerDiner,
  gramsToKg,
} from "@/lib/calculations/impacts";
import { formatNumberEu, formatWasteParts } from "@/lib/utils/format-numbers";
import { KpiInfoModal } from "./KpiInfoModal";
import type { KpiInfoKey } from "@/constants/kpi-info";

type KPICardsProps = {
  records: DailyRecordRow[];
  variant?: "main" | "impact";
};

type KPIItem = {
  labelKey: string;
  value: string;
  unitKey: string;
  icon: React.ReactNode;
  color: string;
  infoKey: KpiInfoKey;
};

function computeKPIs(records: DailyRecordRow[]) {
  let totalKitchenWaste = 0;
  let totalDiningWaste = 0;
  let totalDiners = 0;
  let totalServedKg = 0;

  for (const r of records) {
    const kw = r.kitchen_waste?.[0];
    totalKitchenWaste += (kw?.spoiled_food_kg || 0) + (kw?.service_surplus_kg || 0);

    const diners = r.total_diners;
    totalDiners += diners;

    for (const dw of r.dining_waste || []) {
      totalDiningWaste += dw.waste_kg || 0;
      // Repeticiones = servido (revisión socios 20/07): suman al denominador del índice.
      totalServedKg += dw.repetitions_kg || 0;
    }

    // Calculate total served from menu items
    for (const mi of r.menu_items || []) {
      if (mi.portion_grams && mi.portion_grams > 0) {
        totalServedKg += gramsToKg(mi.portion_grams) * diners;
      }
    }
  }

  const totalWaste = totalKitchenWaste + totalDiningWaste;
  const impacts = calculateImpacts(totalWaste);
  // Índice de MA: solo comedor (post-consumo) sobre total servido.
  const wasteIndex = calculateWasteIndex(totalDiningWaste, totalServedKg);
  const wastePerDiner = calculateWastePerDiner(totalDiningWaste, totalDiners);
  // MA mitjà diari per comensal (menjador): g/día·comensal sobre MA de comedor.
  const days = records.length || 1;
  const avgDinersPerDay = totalDiners / days;
  const dailyAvgGrams =
    avgDinersPerDay > 0 ? (totalDiningWaste / days / avgDinersPerDay) * 1000 : 0;

  return { totalWaste, dailyAvgGrams, wasteIndex, impacts, wastePerDiner };
}

export function KPICards({ records, variant = "main" }: KPICardsProps) {
  const t = useTranslations("dashboard");

  const { totalWaste, dailyAvgGrams, wasteIndex, impacts } =
    computeKPIs(records);

  // Total de residuo: visualización adaptativa en t/kg (único helper).
  const wasteTotal = formatWasteParts(totalWaste);

  const mainKpis: KPIItem[] = [
    {
      labelKey: "kpi_total_waste",
      value: wasteTotal.value,
      unitKey: wasteTotal.unit === "t" ? "unit_t" : "unit_kg",
      icon: <Scale className="h-5 w-5" />,
      color: "border-l-gustos-primary",
      infoKey: "total_waste",
    },
    {
      labelKey: "kpi_daily_avg",
      value: formatNumberEu(dailyAvgGrams, 1),
      unitKey: "unit_g_diner_day",
      icon: <User className="h-5 w-5" />,
      color: "border-l-gustos-secondary",
      infoKey: "daily_avg",
    },
    {
      labelKey: "kpi_waste_index",
      value: formatNumberEu(wasteIndex, 1),
      unitKey: "unit_percent",
      icon: <Percent className="h-5 w-5" />,
      color: "border-l-gustos-blue-light",
      infoKey: "waste_index",
    },
  ];

  const impactKpis: KPIItem[] = [
    {
      labelKey: "kpi_co2",
      value: formatNumberEu(impacts.co2, 1),
      unitKey: "unit_kg_co2",
      icon: <Cloud className="h-5 w-5" />,
      color: "border-l-gustos-yellow",
      infoKey: "co2",
    },
    {
      labelKey: "kpi_economic",
      value: formatNumberEu(impacts.economic, 1),
      unitKey: "unit_eur",
      icon: <Euro className="h-5 w-5" />,
      color: "border-l-warning",
      infoKey: "economic",
    },
    {
      labelKey: "kpi_meals",
      value: formatNumberEu(impacts.meals, 0),
      unitKey: "unit_meals",
      icon: <UtensilsCrossed className="h-5 w-5" />,
      color: "border-l-gustos-green-light",
      infoKey: "meals",
    },
  ];

  const kpis = variant === "impact" ? impactKpis : mainKpis;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
      {kpis.map((kpi) => (
        <Card
          key={kpi.labelKey}
          className={`relative border-l-4 ${kpi.color}`}
        >
          <KpiInfoModal infoKey={kpi.infoKey} />
          <CardContent className="flex items-center gap-3 p-3 pr-8 sm:p-4 sm:pr-8">
            <div className="text-gustos-gray-500 shrink-0">{kpi.icon}</div>
            <div className="min-w-0">
              <p className="meta-text truncate leading-snug mb-0.5">
                {t(kpi.labelKey)}
              </p>
              <p className="text-xl font-bold leading-tight text-gustos-primary">
                {kpi.value}{" "}
                <span className="text-xs font-normal text-gustos-gray-500">
                  {t(kpi.unitKey)}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
