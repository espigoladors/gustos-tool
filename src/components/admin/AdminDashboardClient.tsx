"use client";

import { useTranslations } from "next-intl";
import {
  School,
  Users,
  ClipboardCheck,
  Trash2,
  Wind,
  Droplets,
  Euro,
  UtensilsCrossed,
} from "lucide-react";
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
import { AdminKpiCard } from "./AdminKpiCard";
import { formatNumberEu, formatWasteParts } from "@/lib/utils/format-numbers";
import type { AdminDashboardStats } from "@/app/actions/admin-dashboard";

function fmt(value: number, decimals = 1): string {
  if (value >= 1000) {
    return formatNumberEu(value / 1000, decimals) + "k";
  }
  return formatNumberEu(value, decimals);
}

interface AdminDashboardClientProps {
  stats: AdminDashboardStats;
}

export function AdminDashboardClient({ stats }: AdminDashboardClientProps) {
  const t = useTranslations("admin");

  // Total de residuo: visualización adaptativa en t/kg (único helper).
  const wasteTotal = formatWasteParts(stats.totalWasteKg);

  const kpis = [
    {
      icon: School,
      label: t("dashboard_kpi_schools"),
      value: stats.schoolsCount,
    },
    {
      icon: Users,
      label: t("dashboard_kpi_users"),
      value: stats.schoolUsersCount,
    },
    {
      icon: ClipboardCheck,
      label: t("dashboard_kpi_records"),
      value: stats.completedRecordsCount,
    },
    {
      icon: Trash2,
      label: t("dashboard_kpi_waste"),
      value: wasteTotal.value,
      unit: wasteTotal.unit,
    },
    {
      icon: Wind,
      label: t("dashboard_kpi_co2"),
      value: fmt(stats.totalCo2Kg),
      unit: "kg CO₂eq",
    },
    {
      icon: Droplets,
      label: t("dashboard_kpi_water"),
      value: fmt(stats.totalWaterM3),
      unit: "m³",
    },
    {
      icon: Euro,
      label: t("dashboard_kpi_economic"),
      value: fmt(stats.totalEconomicEur),
      unit: "€",
    },
    {
      icon: UtensilsCrossed,
      label: t("dashboard_kpi_meals"),
      value: Math.round(stats.totalMealsEquivalent),
    },
  ];

  const hasWasteBySchool = stats.wasteBySchool.length > 0;
  const hasWasteByMonth = stats.wasteByMonth.length > 0;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((kpi) => (
          <AdminKpiCard
            key={kpi.label}
            icon={kpi.icon}
            label={kpi.label}
            value={kpi.value}
            unit={kpi.unit}
          />
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Waste by school */}
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
          <h2 className="text-[14px] font-semibold text-[#1C2F3C] mb-4">
            {t("dashboard_chart_by_school")}
          </h2>
          {hasWasteBySchool ? (
            <ResponsiveContainer width="100%" height={280} minWidth={0}>
              <BarChart
                data={stats.wasteBySchool}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#828282" }}
                  tickFormatter={(v) => `${formatNumberEu(Number(v), 1)} kg`}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={110}
                  tick={{ fontSize: 11, fill: "#828282" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [
                    typeof value === "number" ? `${formatNumberEu(value, 1)} kg` : value,
                    t("dashboard_kpi_waste"),
                  ]}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid #E0E0E0",
                  }}
                />
                <Bar dataKey="waste_kg" fill="#8CD1B2" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-[13px] text-[#828282] text-center py-10">
              {t("dashboard_no_data")}
            </p>
          )}
        </div>

        {/* Monthly evolution */}
        <div className="rounded-xl border border-[#E0E0E0] bg-white p-5">
          <h2 className="text-[14px] font-semibold text-[#1C2F3C] mb-4">
            {t("dashboard_chart_by_month")}
          </h2>
          {hasWasteByMonth ? (
            <ResponsiveContainer width="100%" height={280} minWidth={0}>
              <BarChart
                data={stats.wasteByMonth}
                margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "#828282" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#828282" }}
                  tickFormatter={(v) => `${formatNumberEu(Number(v), 1)} kg`}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                />
                <Tooltip
                  formatter={(value, name) => [
                    typeof value === "number" ? `${formatNumberEu(value, 1)} kg` : value,
                    name === "kitchen_kg" ? t("dashboard_chart_kitchen") : t("dashboard_chart_dining"),
                  ]}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    border: "1px solid #E0E0E0",
                  }}
                />
                <Legend
                  formatter={(value) =>
                    value === "kitchen_kg"
                      ? t("dashboard_chart_kitchen")
                      : t("dashboard_chart_dining")
                  }
                  wrapperStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="kitchen_kg" stackId="a" fill="#365B73" radius={[0, 0, 0, 0]} />
                <Bar dataKey="dining_kg" stackId="a" fill="#8CD1B2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-[13px] text-[#828282] text-center py-10">
              {t("dashboard_no_data")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
