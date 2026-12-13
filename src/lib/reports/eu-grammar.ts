/**
 * Helpers de gramática vasca para el informe PDF en euskera.
 *
 * (1) Rango de fechas del periodo con el formato pedido por la revisión de
 *     socios: "2025eko azaroaren 10(e)tik 14(e)ra" (antes salía mixto
 *     euskera+castellano: "azaroaren 10(a) a azaroaren 14(a) de 2025").
 * (2) Nombres de plato compuestos con el sufijo comitativo -(r)ekin en lugar
 *     del conector castellano "con": "Barazkia con Ortuariak" →
 *     "Barazkia Ortuariekin".
 *
 * TODO(GUSTOS): la declinación es dinámica (el catálogo de ingredientes vive
 * en BD) y se basa en reglas ortográficas generales; pendiente de validación
 * por revisor/a nativo/a de euskera (igual que el resto del informe eu).
 */

/** Genitivo de los meses ("azaroaren" = "de noviembre"). Índice 0-11. */
const EU_MONTHS_GENITIVE = [
  "urtarrilaren",
  "otsailaren",
  "martxoaren",
  "apirilaren",
  "maiatzaren",
  "ekainaren",
  "uztailaren",
  "abuztuaren",
  "irailaren",
  "urriaren",
  "azaroaren",
  "abenduaren",
] as const;

/**
 * Sufijo genitivo-locativo del año ("2025eko", "2026ko"). Depende de cómo
 * termina el numeral pronunciado: consonante → -eko, vocal → -ko.
 */
function euYearSuffix(year: number): string {
  const d = year % 10;
  const t = Math.floor((year % 100) / 10);
  if (d === 1) return t % 2 === 1 ? "ko" : "eko"; // …hamaika (vocal) / …bat (t)
  if (d === 5) return "eko"; // …bost (t)
  if (d === 0) return t % 2 === 1 ? "eko" : "ko"; // …hamar (r) / …ogei (vocal)
  return "ko"; // bi, hiru, lau, sei, zazpi, zortzi, bederatzi → vocal
}

/**
 * Formatea el periodo del informe íntegramente en euskera:
 * - mismo mes:   "2025eko azaroaren 10(e)tik 14(e)ra"
 * - mismo año:   "2025eko azaroaren 24(e)tik abenduaren 5(e)ra"
 * - años distintos: "2025eko azaroaren 10(e)tik 2026ko otsailaren 3(e)ra"
 */
export function formatPeriodRangeEu(startDate: string, endDate: string): string {
  try {
    const s = new Date(startDate + "T00:00:00");
    const e = new Date(endDate + "T00:00:00");
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return `${startDate} - ${endDate}`;
    const y = (yy: number) => `${yy}${euYearSuffix(yy)}`;
    const ms = EU_MONTHS_GENITIVE[s.getMonth()];
    const me = EU_MONTHS_GENITIVE[e.getMonth()];
    const from = `${s.getDate()}(e)tik`;
    const to = `${e.getDate()}(e)ra`;
    if (s.getFullYear() === e.getFullYear()) {
      if (s.getMonth() === e.getMonth()) return `${y(s.getFullYear())} ${ms} ${from} ${to}`;
      return `${y(s.getFullYear())} ${ms} ${from} ${me} ${to}`;
    }
    return `${y(s.getFullYear())} ${ms} ${from} ${y(e.getFullYear())} ${me} ${to}`;
  } catch {
    return `${startDate} - ${endDate}`;
  }
}

/**
 * Declina un nombre de ingrediente al comitativo -(r)ekin ("con X"):
 * - plural -ak → -ekin ("Ortuariak" → "Ortuariekin", "Barazkiak" → "Barazkiekin")
 * - plural -batzuk → -batzuekin ("Beste zereal batzuk" → "Beste zereal batzuekin")
 * - singular acabado en vocal → +rekin ("Arraina" → "Arrainarekin",
 *   "Haragi gorria" → "Haragi gorriarekin")
 * - acabado en consonante → +ekin (aproximación)
 * Si el nombre lleva un paréntesis final ("Haragi gorria (txahala…)"), se
 * declina la parte previa y el paréntesis se conserva tal cual.
 */
export function euComitative(name: string): string {
  const m = name.match(/^(.*?)(\s*\(.*\))?$/);
  const base = (m?.[1] ?? name).trimEnd();
  const parens = m?.[2] ?? "";
  if (!base) return name;
  let declined: string;
  if (/batzuk$/i.test(base)) {
    declined = base.replace(/batzuk$/i, (s) => (s[0] === "B" ? "Batzuekin" : "batzuekin"));
  } else if (/ak$/i.test(base)) {
    declined = base.slice(0, -2) + "ekin";
  } else if (/[aeiou]$/i.test(base)) {
    declined = base + "rekin";
  } else {
    declined = base + "ekin";
  }
  return declined + parens;
}
