export interface ReportData {
  centerName: string;          // "Institut La Sagrera Sant Andreu"
  centerCity: string | null;   // "Sant Andreu"
  periodLabel: string;         // "Periodo del informe del..."
  periodStart: string;         // "10 de septiembre"
  periodEnd: string;           // "22 de diciembre de 2025"
  /** Rango completo ya compuesto en el idioma del informe (eu: "2025eko
   *  azaroaren 10(e)tik 14(e)ra"). Si está presente, sustituye al par
   *  periodStart + " a " + periodEnd en la plantilla. */
  periodRange?: string | null;
  measurementDays: number;
  schoolYear: string | null;
  trimester: string | null;
  totalMenus: number;
  kpis: {
    totalKg: number;
    perPersonG: number;
    wasteIndexPct: number;
  };
  impact: {
    co2Kg: number;
    waterM3: number;
    landPt: number;
    mealsRecovered: number;
    costEur: number;
  };
  topCauses: Array<{ label: string; pct: number }>;
  topFoods: Array<{
    mainName: string;
    secName: string | null;
    courseType: string;
    /** Kg de DA que determinan la posición en el ranking (DARPA-16) */
    totalKg: number;
    /** % de lo servido que se desperdicia (kg DA ÷ kg servidos × 100).
     *  null si no hay ración registrada y no se puede calcular. */
    pct: number | null;
  }>;
  locale: "es" | "ca" | "eu" | "en";
}
