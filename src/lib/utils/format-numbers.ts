const EU_LOCALE = "es-ES";

export function formatNumberEu(
  value: number | null | undefined,
  decimals = 0,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "";
  return new Intl.NumberFormat(EU_LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Visualización de TOTALES de residuo (kg en crudo) de forma adaptativa:
 * toneladas cuando el total es ≥ 1000 kg, kg por debajo. Único punto de verdad
 * de la regla — las entradas, pesos individuales y cálculos JRC siguen en kg.
 *
 * `wasteUnit`/`wasteValueInUnit` exponen solo la regla (sin formato), para que
 * superficies con su propio formateador (p. ej. el PDF) la reutilicen sin
 * duplicar el umbral. "t"/"kg" son símbolos SI, idénticos en los 4 locales.
 */
export const WASTE_TONNE_THRESHOLD_KG = 1000;

export function wasteUnit(kg: number | null | undefined): "t" | "kg" {
  return (kg ?? 0) >= WASTE_TONNE_THRESHOLD_KG ? "t" : "kg";
}

export function wasteValueInUnit(kg: number | null | undefined): number {
  const n = kg ?? 0;
  return n >= WASTE_TONNE_THRESHOLD_KG ? n / 1000 : n;
}

/** Total de residuo en partes (número europeo + unidad) — 1 decimal. */
export function formatWasteParts(
  kg: number | null | undefined,
): { value: string; unit: "t" | "kg" } {
  if (kg === null || kg === undefined || Number.isNaN(kg))
    return { value: "", unit: "kg" };
  return { value: formatNumberEu(wasteValueInUnit(kg), 1), unit: wasteUnit(kg) };
}

/** Total de residuo como string: "3,1 t" / "85,3 kg". */
export function formatWasteEu(kg: number | null | undefined): string {
  const { value, unit } = formatWasteParts(kg);
  return value === "" ? "" : `${value} ${unit}`;
}

/**
 * Acepta entradas en formato europeo (`1.234,56`), americano (`1,234.56`),
 * o decimales puros (`1234.56` / `1234,56`). Devuelve NaN si no se puede parsear.
 */
export function parseDecimalEu(input: string | number | null | undefined): number {
  if (input === null || input === undefined || input === "") return NaN;
  if (typeof input === "number") return input;
  const trimmed = input.trim();
  if (trimmed === "") return NaN;
  const hasComma = trimmed.includes(",");
  const hasDot = trimmed.includes(".");
  let normalized: string;
  if (hasComma && hasDot) {
    const lastComma = trimmed.lastIndexOf(",");
    const lastDot = trimmed.lastIndexOf(".");
    if (lastComma > lastDot) {
      normalized = trimmed.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = trimmed.replace(/,/g, "");
    }
  } else if (hasComma) {
    normalized = trimmed.replace(",", ".");
  } else {
    normalized = trimmed;
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

