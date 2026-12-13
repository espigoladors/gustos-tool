"use client";

import { useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import type { DailyRecordRow } from "@/app/actions/dashboard";
import type { PeriodType } from "@/constants/periods";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import {
  computeInterventionRuns,
  interventionsForDate,
  visibleInterventions,
  type InterventionOverlayItem,
} from "@/lib/interventions/overlay";

type WasteEvolutionChartProps = {
  records: DailyRecordRow[];
  /** Intervenciones activas de la escuela, pintadas como franjas bajo el eje. */
  interventions?: InterventionOverlayItem[];
};

// Franjas de intervención: cinta fina en la parte SUPERIOR del área de
// trazado. Arriba queda espacio libre (las barras crecen desde abajo), así
// que no compiten con los datos ni con las bandas de periodo del fondo.
const LANE_HEIGHT = 6;
const LANE_GAP = 2;

// Colores de periodo del design system (mismos que PeriodComparisonChart),
// usados como tinte de fondo suave para segmentar las campañas.
const PERIOD_COLORS: Record<PeriodType, string> = {
  before: "#1C2F3C",
  during: "#365B73",
  after: "#8CD1B2",
};
const PERIOD_ORDER: PeriodType[] = ["before", "during", "after"];

type ChartRow = {
  date: string; // ISO record_date — clave única del eje
  periodType: PeriodType | null;
  kitchen: number;
  dining: number;
};

type Segment = { periodType: PeriodType; x1: string; x2: string };

function prepareData(records: DailyRecordRow[]): ChartRow[] {
  // Una escuela puede registrar varios turnos el mismo día (1.º y 2.º turno de
  // comedor): se suman en un único punto diario. Además de ser lo correcto
  // para una "evolución diaria", evita que dos filas compartan categoría del
  // eje X — cuando eso pasa, recharts descarta las bandas de periodo y las
  // líneas separadoras, y el gráfico pierde el antes/durante/después.
  const byDate = new Map<string, ChartRow>();
  for (const r of records) {
    const kw = r.kitchen_waste?.[0];
    const kitchenWaste =
      (kw?.spoiled_food_kg || 0) + (kw?.service_surplus_kg || 0);
    const diningWaste = (r.dining_waste || []).reduce(
      (sum, dw) => sum + (dw.waste_kg || 0),
      0
    );
    const acc = byDate.get(r.record_date) ?? {
      date: r.record_date,
      periodType: null,
      kitchen: 0,
      dining: 0,
    };
    acc.kitchen += kitchenWaste;
    acc.dining += diningWaste;
    acc.periodType =
      acc.periodType ?? r.quantification_periods?.period_type ?? null;
    byDate.set(r.record_date, acc);
  }

  const rows = Array.from(byDate.values(), (r) => ({
    ...r,
    kitchen: Number(r.kitchen.toFixed(1)),
    dining: Number(r.dining.toFixed(1)),
  }));

  // Ordenar por [orden canónico de periodo, fecha] para que las campañas
  // (before/during/after) queden contiguas aunque sus fechas reales se solapen.
  const orderIdx = (p: PeriodType | null) =>
    p ? PERIOD_ORDER.indexOf(p) : PERIOD_ORDER.length;
  return rows.sort((a, b) => {
    const d = orderIdx(a.periodType) - orderIdx(b.periodType);
    return d !== 0 ? d : a.date.localeCompare(b.date);
  });
}

// Tramos contiguos por periodo (sobre los datos ya ordenados).
function computeSegments(data: ChartRow[]): Segment[] {
  const segments: Segment[] = [];
  for (const row of data) {
    if (!row.periodType) continue;
    const last = segments[segments.length - 1];
    if (last && last.periodType === row.periodType) {
      last.x2 = row.date;
    } else {
      segments.push({
        periodType: row.periodType,
        x1: row.date,
        x2: row.date,
      });
    }
  }
  return segments;
}

function toDdMm(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
  });
}

function toDdMmYyyy(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

type DateTickProps = {
  x?: number;
  y?: number;
  payload?: { value: string };
};

// Tick personalizado del eje X: fecha en vertical, CENTRADA bajo su barra
// (rotación alrededor del punto del tick = centro de la categoría) y colgando
// hacia abajo justo desde la línea del eje (textAnchor="end" + dy centra el glyph).
function DateTick({ x = 0, y = 0, payload }: DateTickProps) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <text
        dy="0.32em"
        textAnchor="end"
        transform="rotate(-90)"
        fontSize={11}
        fill="#4F4F4F"
      >
        {payload ? toDdMm(payload.value) : ""}
      </text>
    </g>
  );
}

export function WasteEvolutionChart({
  records,
  interventions = [],
}: WasteEvolutionChartProps) {
  const t = useTranslations("dashboard");
  const data = prepareData(records);
  const segments = computeSegments(data);
  // Franjas de las intervenciones reales de la escuela. Se anclan a fechas que
  // existen como categoría del eje: cada centro intervino en fechas distintas,
  // así que esto es lo que permite leer la evolución en su contexto.
  const interventionRuns = computeInterventionRuns(data, interventions);
  const legendItems = visibleInterventions(interventionRuns, interventions);

  const periodLabel = (p: PeriodType) => t(`period_${p}`);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("chart_daily_evolution")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full sm:h-[360px]" role="img" aria-label={t("chart_daily_evolution")}>
          {/* initialDimension > 0 evita el warning de recharts en el primer
              render (mide -1×-1 hasta que actúa el ResizeObserver). */}
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: 600, height: 300 }}
          >
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              {/* Bandas de fondo por periodo (campaña). Sin etiqueta de texto:
                  con bandas estrechas las etiquetas se amontonaban ilegibles
                  junto al eje Y (revisión socios); el tooltip ya muestra fecha
                  completa + periodo de cada barra. */}
              {segments.map((seg) => (
                <ReferenceArea
                  key={`${seg.periodType}-${seg.x1}`}
                  x1={seg.x1}
                  x2={seg.x2}
                  fill={PERIOD_COLORS[seg.periodType]}
                  fillOpacity={0.16}
                />
              ))}
              {/* Separador vertical en la frontera entre campañas (a partir de la 2ª) */}
              {segments.slice(1).map((seg) => (
                <ReferenceLine
                  key={`sep-${seg.periodType}-${seg.x1}`}
                  x={seg.x1}
                  stroke="#BDBDBD"
                  strokeDasharray="4 4"
                />
              ))}
              {/* Franjas de las intervenciones reales de la escuela: un carril
                  por intervención (se apilan si solapan en el tiempo). */}
              {interventionRuns.map((run, i) => (
                <ReferenceArea
                  key={`int-${run.interventionId}-${run.x1}-${i}`}
                  x1={run.x1}
                  x2={run.x2}
                  ifOverflow="hidden"
                  shape={(props: {
                    x?: number;
                    y?: number;
                    width?: number;
                  }) => {
                    const { x = 0, y = 0, width = 0 } = props;
                    return (
                      <rect
                        x={x}
                        y={y + run.lane * (LANE_HEIGHT + LANE_GAP)}
                        width={width}
                        height={LANE_HEIGHT}
                        rx={3}
                        fill={INTERVENTION_COLOR_TOKENS[run.color].border}
                      />
                    );
                  }}
                />
              ))}
              <XAxis
                dataKey="date"
                interval={0}
                height={52}
                tickLine={false}
                tick={<DateTick />}
              />
              <YAxis
                tick={{ fontSize: 12 }}
                tickFormatter={(v) => formatNumberEu(Number(v), 0)}
                label={{
                  value: "kg",
                  angle: -90,
                  position: "insideLeft",
                  style: { fontSize: 12 },
                }}
              />
              <Tooltip
                labelFormatter={(label, payload) => {
                  const row = payload?.[0]?.payload as ChartRow | undefined;
                  const datePart = toDdMmYyyy(String(label));
                  const head = row?.periodType
                    ? `${datePart} · ${periodLabel(row.periodType)}`
                    : datePart;
                  const names = interventionsForDate(
                    String(label),
                    interventions
                  );
                  return names.length > 0
                    ? `${head} · ${t("evolution_tooltip_interventions", {
                        names: names.join(", "),
                      })}`
                    : head;
                }}
                formatter={(value, name) => [
                  `${formatNumberEu(Number(value), 1)} kg`,
                  name === "kitchen" ? t("waste_kitchen") : t("waste_dining"),
                ]}
              />
              <Legend
                formatter={(value: string) =>
                  value === "kitchen" ? t("waste_kitchen") : t("waste_dining")
                }
              />
              <Bar
                dataKey="kitchen"
                stackId="waste"
                fill="#365B73"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="dining"
                stackId="waste"
                fill="#8CD1B2"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {legendItems.length > 0 && (
          <div className="mt-3 border-t border-border pt-3">
            <p className="mb-2 text-xs font-medium text-gustos-gray-600">
              {t("evolution_interventions_legend")}
            </p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
              {legendItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-1.5 text-xs text-gustos-gray-700"
                >
                  <span
                    aria-hidden
                    className="inline-block h-1.5 w-4 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        INTERVENTION_COLOR_TOKENS[item.color].border,
                    }}
                  />
                  <span className="font-medium">{item.name}</span>
                  <span className="text-gustos-gray-500">· {item.typeName}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
