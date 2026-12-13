export type PeriodType = "before" | "during" | "after";

export const PERIOD_TYPES = [
  { id: "before" as const, labelKey: "dashboard.period_before" },
  { id: "during" as const, labelKey: "dashboard.period_during" },
  { id: "after" as const, labelKey: "dashboard.period_after" },
] as const;

/** Colores de periodo del design system, compartidos por todas las gráficas. */
export const PERIOD_COLORS: Record<PeriodType, string> = {
  before: "#1C2F3C",
  during: "#365B73",
  after: "#8CD1B2",
};

/** Objetivo del proyecto: reducir un 15 % el DA en platos antes de 2027. */
export const PROJECT_TARGET_REDUCTION_PCT = -15;
