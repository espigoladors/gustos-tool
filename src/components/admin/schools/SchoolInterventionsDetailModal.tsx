"use client";

import { useState, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { InterventionTypeColorBadge } from "@/components/interventions/InterventionTypeColorBadge";
import {
  listInterventionsForSchool,
} from "@/app/actions/interventions";
import { getSchoolInterventionStats } from "@/app/actions/intervention-types";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import type { InterventionWithType, InterventionsLocale } from "@/types";

interface Props {
  schoolId: string;
  schoolName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SchoolInterventionsDetailModal({ schoolId, schoolName, open, onOpenChange }: Props) {
  const t = useTranslations("admin.schools.interventionsModal");
  const locale = useLocale() as InterventionsLocale;
  const [loading, setLoading] = useState(false);
  const [interventions, setInterventions] = useState<InterventionWithType[]>([]);
  const [stats, setStats] = useState<{ total: number; active: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    Promise.all([
      listInterventionsForSchool(schoolId, { onlyActive: false }),
      getSchoolInterventionStats(schoolId),
    ]).then(([invResult, statsResult]) => {
      setLoading(false);
      if (invResult.success) setInterventions(invResult.data);
      if (statsResult.success) {
        setStats({
          total: statsResult.data.total_interventions,
          active: statsResult.data.active_interventions,
        });
      }
    });
  }, [open, schoolId]);

  // Agrupar por tipo
  const byType = new Map<string, { typeName: string; color: InterventionWithType["type"]["color"]; typeActive: boolean; items: InterventionWithType[] }>();
  for (const inv of interventions) {
    const typeId = inv.intervention_type_id;
    if (!byType.has(typeId)) {
      byType.set(typeId, {
        typeName: getInterventionTypeName(inv.type, locale),
        color: inv.type.color,
        typeActive: inv.type.is_active,
        items: [],
      });
    }
    byType.get(typeId)!.items.push(inv);
  }

  function formatDateRange(start: string, end: string) {
    const fmt = (d: string) =>
      new Date(d + "T00:00:00").toLocaleDateString(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    return `${fmt(start)} – ${fmt(end)}`;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-semibold text-[#1C2F3C]">
            {t("title", { name: schoolName })}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-6 animate-spin text-[#8CD1B2]" />
          </div>
        ) : interventions.length === 0 ? (
          <p className="text-[13px] text-[#828282] py-6 text-center">{t("empty")}</p>
        ) : (
          <div className="space-y-5 py-2">
            {/* KPIs */}
            {stats && (
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 rounded-lg border border-[#E0E0E0] p-4">
                  <p className="text-[12px] text-[#828282]">{t("totalLabel")}</p>
                  <p className="text-[24px] font-bold text-[#1C2F3C]">{stats.total}</p>
                </div>
                <div className="flex-1 rounded-lg border border-[#E0E0E0] p-4">
                  <p className="text-[12px] text-[#828282]">{t("activeLabel")}</p>
                  <p className="text-[24px] font-bold text-[#1C2F3C]">{stats.active}</p>
                </div>
              </div>
            )}

            {/* Por tipo */}
            <div className="space-y-4">
              <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-wide">
                {t("byTypeSection")}
              </h3>
              {[...byType.entries()].map(([typeId, group]) => (
                <div key={typeId}>
                  <div className="flex items-center gap-2 mb-2">
                    <InterventionTypeColorBadge
                      color={group.color}
                      label={group.typeName}
                      size="sm"
                      archived={!group.typeActive}
                    />
                    <span className="text-[12px] text-[#828282]">({group.items.length})</span>
                  </div>
                  <div className="space-y-1 pl-2">
                    {group.items.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center gap-2 py-1.5 border-b border-[#F5F5F5]"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-medium text-[#1C2F3C] truncate">
                            {inv.name}
                          </p>
                          <p className="text-[11px] text-[#828282]">
                            {formatDateRange(inv.start_date, inv.end_date)}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                            inv.is_active
                              ? "bg-[#BDE5D3] text-[#1C2F3C]"
                              : "bg-[#E5E7EB] text-[#828282]"
                          }`}
                        >
                          {inv.is_active ? "Activa" : "Inactiva"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-4 border-t border-[#E0E0E0]">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-[13px]"
          >
            {t("close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
