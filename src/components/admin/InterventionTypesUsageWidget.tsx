"use client";

import { useTranslations, useLocale } from "next-intl";
import { BarChart3 } from "lucide-react";
import { InterventionTypeColorBadge } from "@/components/interventions/InterventionTypeColorBadge";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import type { InterventionTypeUsageStats, InterventionsLocale } from "@/types";

interface Props {
  stats: InterventionTypeUsageStats[];
}

export function InterventionTypesUsageWidget({ stats }: Props) {
  const t = useTranslations("admin.dashboard.interventionsUsage");
  const locale = useLocale() as InterventionsLocale;

  const totalInterventions = stats.reduce((s, x) => s + x.intervention_count, 0);
  const totalQuantifications = stats.reduce((s, x) => s + x.quantification_link_count, 0);
  const maxCount = Math.max(...stats.map((s) => s.intervention_count), 1);

  const sorted = [...stats].sort((a, b) => b.intervention_count - a.intervention_count);

  return (
    <div className="rounded-xl border border-[#E0E0E0] bg-white p-6">
      <div className="mb-4">
        <h2 className="text-[16px] font-semibold text-[#1C2F3C]">{t("title")}</h2>
        <p className="text-[12px] text-[#828282] mt-0.5">{t("subtitle")}</p>
      </div>

      {/* KPIs */}
      <div className="flex gap-6 mb-6 pb-5 border-b border-[#F0F0F0]">
        <div>
          <p className="text-[32px] font-bold text-[#1C2F3C] leading-none">{totalInterventions}</p>
          <p className="text-[12px] text-[#828282] mt-1">{t("totalInterventions")}</p>
        </div>
        <div>
          <p className="text-[32px] font-bold text-[#1C2F3C] leading-none">{totalQuantifications}</p>
          <p className="text-[12px] text-[#828282] mt-1">{t("totalQuantifications")}</p>
        </div>
      </div>

      {totalInterventions === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <BarChart3 className="size-12 text-[#BDBDBD] mb-3" />
          <p className="text-[13px] text-[#828282]">{t("empty")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((stat) => {
            const tokens = INTERVENTION_COLOR_TOKENS[stat.type.color];
            const pct = maxCount > 0 ? (stat.intervention_count / maxCount) * 100 : 0;
            return (
              <div key={stat.intervention_type_id} className="flex items-center gap-3">
                <div className="w-36 shrink-0">
                  <InterventionTypeColorBadge
                    color={stat.type.color}
                    label={getInterventionTypeName(stat.type, locale)}
                    size="sm"
                    archived={!stat.type.is_active}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="w-full h-2 rounded-full bg-[#F0F0F0]">
                    <div
                      className="h-2 rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: tokens.border,
                      }}
                    />
                  </div>
                </div>
                <div className="text-right shrink-0 w-20">
                  <p className="text-[14px] font-semibold text-[#1C2F3C]">
                    {stat.intervention_count}
                  </p>
                  <p className="text-[11px] text-[#828282]">
                    {stat.quantification_link_count} q.
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
