"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import { getAllPeriodsData } from "@/app/actions/dashboard";

type PeriodComparisonChartProps = {
  schoolId: string;
  /** Curso escolar seleccionado en el dashboard. Sin él se fusionan todos. */
  schoolYear?: string;
};

/** Normalizada (g/comensal·día, solo comedor) vs. kg totales cocina+comedor. */
type Metric = "normalized" | "kg";

type PeriodRow = {
  shortLabel: string;
  periodType: string;
  kitchen: number;
  dining: number;
  gPerDinerDay: number;
  recordCount: number;
  totalDiners: number;
  interventionsCount: number;
  exists: boolean;
  dateLabel: string; // "10/11 – 21/11", vacío si el periodo no está definido
  metaLabel: string; // "5 dies" o "Període no definit"
  interventionsLabel: string; // "2 intervencions"
};

// dd/mm (mismo formato que WasteEvolutionChart)
function toDdMm(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

// Tick multilínea del eje X: etiqueta corta + fechas de la ventana + días
// medidos (o "Període no definit") + intervenciones que solapan la ventana.
// Con interval={0} las 3 etiquetas se pintan SIEMPRE — antes Recharts
// ocultaba "Durant" cuando no cabía.
type PeriodTickProps = {
  x?: number;
  y?: number;
  payload?: { index?: number };
  data?: PeriodRow[];
};

function PeriodTick({ x = 0, y = 0, payload, data = [] }: PeriodTickProps) {
  const row = payload?.index !== undefined ? data[payload.index] : undefined;
  if (!row) return null;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <text textAnchor="middle" fill="#1C2F3C">
        <tspan x={0} dy={12} fontSize={12} fontWeight={500}>
          {row.shortLabel}
        </tspan>
        {row.dateLabel && (
          <tspan x={0} dy={14} fontSize={11} fill="#828282">
            {row.dateLabel}
          </tspan>
        )}
        <tspan
          x={0}
          dy={14}
          fontSize={11}
          fill="#828282"
          fontStyle={row.exists ? undefined : "italic"}
        >
          {row.metaLabel}
        </tspan>
        {row.exists && (
          <tspan x={0} dy={14} fontSize={11} fill="#365B73">
            {row.interventionsLabel}
          </tspan>
        )}
      </text>
    </g>
  );
}

/**
 * Comparativa del DA entre las ventanas de medición de la metodología GUSTOS
 * (before/during/after, 10 días lectivos por ventana). Son periodos del
 * PROYECTO, no de una intervención concreta de la escuela — el título y el
 * subtítulo lo explicitan tras la confusión reportada por los socios.
 *
 * La métrica por defecto es g/comensal·día (solo comedor) porque las ventanas
 * tienen distinto número de días y comensales: los kg absolutos no son
 * comparables entre sí. El toggle permite volver a los kg totales.
 */
export function PeriodComparisonChart({
  schoolId,
  schoolYear,
}: PeriodComparisonChartProps) {
  const t = useTranslations("dashboard");
  const [data, setData] = useState<PeriodRow[]>([]);
  const [metric, setMetric] = useState<Metric>("normalized");

  useEffect(() => {
    getAllPeriodsData(schoolId, schoolYear).then((results) => {
      setData(
        results.map((r) => ({
          shortLabel: t(`period_short_${r.period_type}`),
          periodType: r.period_type,
          kitchen: Number(r.kitchenWasteKg.toFixed(1)),
          dining: Number(r.diningWasteKg.toFixed(1)),
          gPerDinerDay: Number(r.gPerDinerDay.toFixed(1)),
          recordCount: r.recordCount,
          totalDiners: r.totalDiners,
          interventionsCount: r.interventionsCount,
          exists: r.exists,
          dateLabel:
            r.exists && r.startDate && r.endDate
              ? `${toDdMm(r.startDate)} – ${toDdMm(r.endDate)}`
              : "",
          metaLabel: r.exists
            ? t("period_days", { count: r.recordCount })
            : t("period_not_defined"),
          interventionsLabel: t("period_interventions_count", {
            count: r.interventionsCount,
          }),
        }))
      );
    });
  }, [schoolId, schoolYear, t]);

  const normalized = metric === "normalized";
  // La comparativa solo tiene sentido si al menos 2 ventanas tienen registros.
  // Si no, la card se mantiene con un estado vacío explicativo (antes
  // desaparecía sin avisar y parecía un fallo de la plataforma).
  const periodsWithData = data.filter((d) => d.recordCount > 0).length;
  const hasComparison = periodsWithData >= 2;

  const metricButton = (value: Metric, label: string) => (
    <button
      type="button"
      onClick={() => setMetric(value)}
      aria-pressed={metric === value}
      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 ${
        metric === value
          ? "bg-gustos-primary text-white"
          : "text-gustos-gray-600 hover:bg-gustos-gray-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle>{t("chart_period_comparison")}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {normalized
                ? t("chart_period_comparison_hint_normalized")
                : t("chart_period_comparison_hint")}
            </p>
          </div>
          {hasComparison && (
            <div className="flex shrink-0 gap-1 rounded-lg bg-gustos-gray-100 p-1">
              {metricButton("normalized", t("comparison_metric_normalized"))}
              {metricButton("kg", t("comparison_metric_kg"))}
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!hasComparison ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg bg-[#FAFAFA] px-6 py-10 text-center">
            <BarChart3 className="h-8 w-8 text-gustos-gray-400" />
            <p className="text-sm font-medium text-gustos-primary">
              {t("chart_period_comparison_empty_title")}
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              {t("chart_period_comparison_empty_hint")}
            </p>
            {data.some((d) => d.exists) && (
              <ul className="mt-1 space-y-0.5 text-xs text-gustos-gray-600">
                {data
                  .filter((d) => d.exists)
                  .map((d) => (
                    <li key={d.periodType}>
                      {d.shortLabel}
                      {d.dateLabel ? ` · ${d.dateLabel}` : ""} · {d.metaLabel}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        ) : (
          <div
            className="h-82.5 w-full sm:h-95"
            role="img"
            aria-label={t("chart_period_comparison")}
          >
            {/* initialDimension > 0: recharts 3 avisa (también en producción)
                si el primer render mide -1×-1 antes de que el ResizeObserver
                actúe. Con un tamaño inicial válido el warning desaparece. */}
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 600, height: 280 }}
            >
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="shortLabel"
                  interval={0}
                  height={72}
                  tickLine={false}
                  tick={<PeriodTick data={data} />}
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v) => formatNumberEu(Number(v), 0)}
                  label={{
                    value: normalized ? "g" : "kg",
                    angle: -90,
                    position: "insideLeft",
                    style: { fontSize: 12 },
                  }}
                />
                <Tooltip
                  formatter={(value, name) => [
                    normalized
                      ? `${formatNumberEu(Number(value), 1)} g`
                      : `${formatNumberEu(Number(value), 1)} kg`,
                    name === "kitchen"
                      ? t("waste_kitchen")
                      : name === "gPerDinerDay"
                        ? t("comparison_metric_normalized")
                        : t("waste_dining"),
                  ]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as PeriodRow | undefined;
                    if (!row) return "";
                    if (!row.exists)
                      return `${row.shortLabel} · ${row.metaLabel}`;
                    return `${row.shortLabel} · ${row.dateLabel} · ${t("period_tooltip_meta", {
                      days: row.recordCount,
                      diners: formatNumberEu(row.totalDiners, 0),
                    })}`;
                  }}
                />
                {!normalized && (
                  <Legend
                    formatter={(value: string) =>
                      value === "kitchen"
                        ? t("waste_kitchen")
                        : t("waste_dining")
                    }
                  />
                )}
                {normalized ? (
                  <Bar
                    dataKey="gPerDinerDay"
                    fill="#8CD1B2"
                    radius={[4, 4, 0, 0]}
                  />
                ) : (
                  <>
                    <Bar dataKey="kitchen" fill="#365B73" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="dining" fill="#8CD1B2" radius={[4, 4, 0, 0]} />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
