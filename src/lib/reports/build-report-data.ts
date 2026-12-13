import type { ExportData } from "@/app/actions/export";
import type { IngredientMainWithChildren } from "@/types";
import type { ReportData } from "./types";
import { translateCause } from "@/lib/export/translate-cause";
import { translateMainIngredient, translateSecondaryIngredient } from "@/lib/export/translate-ingredient";
import { formatPeriodRangeEu } from "./eu-grammar";

type MessageNode = string | { [key: string]: MessageNode };

function formatDateLong(dateStr: string, locale: string): string {
  try {
    const bcpLocale = locale === "ca" ? "ca-ES" : locale === "eu" ? "eu-ES" : locale === "en" ? "en-GB" : "es-ES";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString(bcpLocale, { day: "numeric", month: "long" });
  } catch { return dateStr; }
}

function yearOf(dateStr: string): string {
  try { return String(new Date(dateStr + "T00:00:00").getFullYear()); } catch { return ""; }
}

export function buildReportData(
  data: ExportData,
  locale: string,
  messages: MessageNode,
  catalog: IngredientMainWithChildren[]
): ReportData {
  const total = data.totalCauseCount > 0 ? data.totalCauseCount : data.records.length;

  const topCauses = data.topCauses.map((c) => ({
    label: translateCause(c.causeId, messages, c.type),
    pct: total > 0 ? (c.count / total) * 100 : 0,
  }));

  const topFoods = data.topWasted.map((fw) => ({
    mainName: translateMainIngredient(fw.mainIngredientId, locale, catalog),
    secName: fw.secondaryIngredientId
      ? translateSecondaryIngredient(fw.secondaryIngredientId, fw.mainIngredientId, locale, catalog)
      : null,
    courseType: fw.courseType,
    totalKg: fw.totalWasteKg,
    // Mismo criterio que el índice de DA: desperdiciado sobre servido
    pct:
      fw.totalServedKg > 0
        ? (fw.totalWasteKg / fw.totalServedKg) * 100
        : null,
  }));

  const year = yearOf(data.endDate);
  const endWithYear = `${formatDateLong(data.endDate, locale)}${year ? ` de ${year}` : ""}`;

  return {
    centerName: data.schoolName,
    centerCity: data.schoolCity,
    periodLabel: "Periodo del informe del",
    periodStart: formatDateLong(data.startDate, locale),
    periodEnd: endWithYear,
    // En euskera los conectores "a … de {año}" de la plantilla son castellano:
    // se compone el rango entero en euskera ("2025eko azaroaren 10(e)tik 14(e)ra")
    periodRange: locale === "eu" ? formatPeriodRangeEu(data.startDate, data.endDate) : null,
    measurementDays: data.records.length,
    schoolYear: data.schoolYear,
    trimester: data.trimester,
    totalMenus: data.totals.totalDiners,
    kpis: {
      totalKg: data.totals.totalWasteKg,
      perPersonG: data.totals.wastePerDiner * 1000,
      wasteIndexPct: data.totals.wasteIndex,
    },
    impact: {
      co2Kg:          data.totals.co2,
      waterM3:        data.totals.water,
      landPt:         data.totals.land,
      mealsRecovered: data.totals.meals,
      costEur:        data.totals.economic,
    },
    topCauses,
    topFoods,
    locale: (locale as ReportData["locale"]) ?? "es",
  };
}
