"use client";

import { useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import type { DailyRecordRow } from "@/app/actions/dashboard";

type WasteByPlateChartProps = {
  records: DailyRecordRow[];
};

const PLATE_COLORS: Record<string, string> = {
  first_course: "#1C2F3C",
  second_course_garnish: "#365B73",
  dessert: "#8CD1B2",
  bread: "#F5E3AE",
};

const PLATE_KEYS: Record<string, string> = {
  first_course: "first_course",
  second_course_garnish: "second_course",
  dessert: "dessert",
  bread: "bread",
};

function prepareData(records: DailyRecordRow[]) {
  const totals: Record<string, number> = {
    first_course: 0,
    second_course_garnish: 0,
    dessert: 0,
    bread: 0,
  };

  for (const r of records) {
    for (const dw of r.dining_waste || []) {
      if (dw.course_type in totals) {
        totals[dw.course_type] += dw.waste_kg || 0;
      }
    }
  }

  return Object.entries(totals).map(([key, value]) => ({
    key,
    value: Number(value.toFixed(1)),
  }));
}

export function WasteByPlateChart({ records }: WasteByPlateChartProps) {
  const t = useTranslations("dashboard");
  const data = prepareData(records);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("chart_by_plate")} (kg)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[250px] w-full sm:h-[300px]" role="img" aria-label={t("chart_by_plate")}>
          {/* initialDimension > 0 evita el warning de recharts en el primer
              render (mide -1×-1 hasta que actúa el ResizeObserver). */}
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: 600, height: 250 }}
          >
            <BarChart data={data} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                type="number"
                tick={{ fontSize: 12 }}
                tickFormatter={(v) => `${formatNumberEu(Number(v), 0)} kg`}
              />
              <YAxis
                type="category"
                dataKey="key"
                tick={{ fontSize: 12 }}
                width={120}
                tickFormatter={(key: string) =>
                  t(PLATE_KEYS[key] || key)
                }
              />
              <Tooltip
                formatter={(value) => [`${formatNumberEu(Number(value), 1)} kg`]}
                labelFormatter={(label) =>
                  t(PLATE_KEYS[String(label)] || String(label))
                }
              />
              <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                {data.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={PLATE_COLORS[entry.key] || "#828282"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
