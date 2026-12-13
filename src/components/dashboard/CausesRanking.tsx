"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DailyRecordRow } from "@/app/actions/dashboard";
import {
  KITCHEN_CAUSES_SPOILED,
  KITCHEN_CAUSES_SURPLUS,
  DINING_CAUSES,
} from "@/constants/causes";

type CausesRankingProps = {
  records: DailyRecordRow[];
};

const ALL_CAUSES = [
  ...KITCHEN_CAUSES_SPOILED,
  ...KITCHEN_CAUSES_SURPLUS,
  ...DINING_CAUSES,
];

function countCauses(records: DailyRecordRow[]) {
  const counts: Record<string, number> = {};

  for (const r of records) {
    for (const dc of r.dining_causes || []) {
      const causes = dc.causes || [];
      for (const causeId of causes) {
        counts[causeId] = (counts[causeId] || 0) + 1;
      }
    }
  }

  return Object.entries(counts)
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
}

export function CausesRanking({ records }: CausesRankingProps) {
  const t = useTranslations();
  const tDashboard = useTranslations("dashboard");
  const ranked = countCauses(records);

  if (ranked.length === 0) return null;

  const totalCount = ranked.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tDashboard("chart_causes_ranking")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {ranked.map((item) => {
            const cause = ALL_CAUSES.find((c) => c.id === item.id);
            const label = cause ? t(cause.labelKey) : item.id;
            const pct = totalCount > 0 ? (item.count / totalCount) * 100 : 0;

            return (
              <div key={item.id}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="truncate pr-2">{label}</span>
                  <span className="shrink-0 font-medium text-muted-foreground">
                    {pct.toFixed(1).replace(".", ",")}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gustos-secondary transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
