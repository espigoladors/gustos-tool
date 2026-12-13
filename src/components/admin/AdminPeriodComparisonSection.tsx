"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import {
  PERIOD_COLORS,
  PROJECT_TARGET_REDUCTION_PCT,
} from "@/constants/periods";
import {
  getAdminPeriodComparison,
  type AdminPeriodComparison,
} from "@/app/actions/admin-dashboard";
import type { PeriodType } from "@/types";

type Props = {
  initial: AdminPeriodComparison;
};

function toDdMm(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

function formatDelta(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${formatNumberEu(pct, 1)} %`;
}

/**
 * Comparativa antes/durante/después agregando todas las escuelas.
 *
 * Alineación RELATIVA: cada centro aporta su propia ventana de medición
 * porque las intervenciones no ocurrieron en las mismas fechas. Por eso la
 * métrica es g/comensal·día (normalizada) y no kg absolutos.
 */
export function AdminPeriodComparisonSection({ initial }: Props) {
  const t = useTranslations("admin.period_comparison");
  const tDash = useTranslations("dashboard");
  const [data, setData] = useState(initial);
  const [year, setYear] = useState(initial.schoolYear ?? "");
  const [expanded, setExpanded] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!year || year === data.schoolYear) return;
    startTransition(() => {
      getAdminPeriodComparison(year).then(setData);
    });
    // `data.schoolYear` se actualiza al resolver; evitar re-disparo en bucle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  const chartData = data.totals.map((row) => ({
    periodType: row.period_type,
    label: tDash(`period_short_${row.period_type}`),
    gPerDinerDay: Number(row.gPerDinerDay.toFixed(1)),
    days: row.days,
    schoolsWithData: row.schoolsWithData,
  }));

  const hasData = data.totals.some((r) => r.days > 0);
  const delta = data.deltaBeforeAfterPct;
  const targetMet = delta !== null && delta <= PROJECT_TARGET_REDUCTION_PCT;

  return (
    <div className="rounded-xl border border-[#E0E0E0] bg-white p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold text-[#1C2F3C]">
            {t("title")}
          </h2>
          <p className="mt-0.5 text-[12px] text-[#828282]">{t("subtitle")}</p>
        </div>
        {data.availableSchoolYears.length > 0 && (
          <div className="shrink-0">
            <label className="mb-1 block text-[12px] text-[#828282]">
              {t("year_label")}
            </label>
            <Select value={year} onValueChange={(v) => v && setYear(v)}>
              <SelectTrigger className="w-full sm:w-[160px] border-[#E0E0E0]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.availableSchoolYears.map((y) => (
                  <SelectItem key={y} value={y}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {!hasData ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <BarChart3 className="mb-3 size-12 text-[#BDBDBD]" />
          <p className="text-[13px] text-[#828282]">{t("empty")}</p>
        </div>
      ) : (
        <div className={isPending ? "opacity-60 transition-opacity" : undefined}>
          {/* KPI del objetivo del proyecto */}
          {delta !== null && (
            <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-[#F0F0F0] pb-5">
              <p
                className={`text-[32px] font-bold leading-none ${
                  targetMet ? "text-gustos-success" : "text-[#1C2F3C]"
                }`}
              >
                {formatDelta(delta)}
              </p>
              <div>
                <p className="text-[12px] font-medium text-[#4F4F4F]">
                  {t("kpi_delta_label")}
                </p>
                <p className="text-[11px] text-[#828282]">
                  {t("kpi_delta_cohort", {
                    paired: data.pairedSchoolsCount,
                    total: data.schoolsCount,
                  })}{" "}
                  · {t("kpi_delta_target", { target: PROJECT_TARGET_REDUCTION_PCT })}
                </p>
              </div>
            </div>
          )}

          <p className="mb-2 text-[12px] text-[#828282]">{t("metric_hint")}</p>

          <div className="h-[240px] w-full">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 600, height: 240 }}
            >
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v) => formatNumberEu(Number(v), 0)}
                  label={{
                    value: "g",
                    angle: -90,
                    position: "insideLeft",
                    style: { fontSize: 12 },
                  }}
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatNumberEu(Number(value), 1)} g`,
                    tDash("comparison_metric_normalized"),
                  ]}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as
                      | (typeof chartData)[number]
                      | undefined;
                    if (!row) return String(label);
                    return `${row.label} · ${t("tooltip_meta", {
                      schools: row.schoolsWithData,
                      days: row.days,
                    })}`;
                  }}
                />
                <Bar dataKey="gPerDinerDay" radius={[4, 4, 0, 0]}>
                  {chartData.map((row) => (
                    <Cell
                      key={row.periodType}
                      fill={PERIOD_COLORS[row.periodType as PeriodType]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Drill-down por escuela */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-4 flex items-center gap-1.5 text-[13px] font-medium text-[#365B73] transition-colors duration-150 hover:text-[#1C2F3C]"
          >
            {expanded ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
            {t("table_toggle", { count: data.schools.length })}
          </button>

          {expanded && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13px]">
                <thead>
                  <tr className="bg-gustos-primary text-white">
                    <th className="px-3 py-2 text-left font-medium">
                      {t("table.school")}
                    </th>
                    {(["before", "during", "after"] as PeriodType[]).map((p) => (
                      <th
                        key={p}
                        className="px-3 py-2 text-right font-medium whitespace-nowrap"
                      >
                        {tDash(`period_short_${p}`)}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-right font-medium">
                      {t("table.delta")}
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      {t("table.interventions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E0E0]">
                  {data.schools.map((school) => (
                    <tr key={school.schoolId}>
                      <td className="px-3 py-2 font-medium text-[#1C2F3C]">
                        {school.name}
                      </td>
                      {(["before", "during", "after"] as PeriodType[]).map(
                        (p) => {
                          const phase = school.phases[p];
                          return (
                            <td
                              key={p}
                              className="px-3 py-2 text-right whitespace-nowrap"
                            >
                              {phase ? (
                                <>
                                  <span className="font-medium text-[#1C2F3C]">
                                    {formatNumberEu(phase.gPerDinerDay, 1)} g
                                  </span>
                                  <span className="block text-[11px] text-[#828282]">
                                    {toDdMm(phase.start)}–{toDdMm(phase.end)} ·{" "}
                                    {t("table.days_short", {
                                      count: phase.days,
                                    })}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[#BDBDBD]">
                                  {t("table.no_phase")}
                                </span>
                              )}
                            </td>
                          );
                        }
                      )}
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {school.deltaPct !== null ? (
                          <span
                            className={
                              school.deltaPct <= PROJECT_TARGET_REDUCTION_PCT
                                ? "font-medium text-gustos-success"
                                : school.deltaPct < 0
                                  ? "text-[#1C2F3C]"
                                  : "text-gustos-error"
                            }
                          >
                            {formatDelta(school.deltaPct)}
                          </span>
                        ) : (
                          <span className="text-[#BDBDBD]">
                            {t("table.no_phase")}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-2 text-right ${
                          school.interventionsInDuring === 0
                            ? "text-[#BDBDBD]"
                            : "text-[#1C2F3C]"
                        }`}
                      >
                        {school.interventionsInDuring}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
