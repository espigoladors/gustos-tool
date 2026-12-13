"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Plus, ClipboardList, Lightbulb, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getDashboardMeta,
  getDashboardDataFiltered,
  type DashboardMeta,
  type DailyRecordRow,
} from "@/app/actions/dashboard";
import { KPICards } from "./KPICards";
import { WasteEvolutionChart } from "./WasteEvolutionChart";
import { WasteByPlateChart } from "./WasteByPlateChart";
import { PeriodComparisonChart } from "./PeriodComparisonChart";
import { CausesRanking } from "./CausesRanking";
import type { InterventionOverlayItem } from "@/lib/interventions/overlay";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

type DashboardClientProps = {
  schoolId: string;
  interventionStats?: { total: number; active: number };
  /** Intervenciones activas de la escuela, para el overlay de la evolución. */
  interventions?: InterventionOverlayItem[];
};

function trimesterLabel(value: string, t: (key: string) => string): string {
  if (value === "all") return t("trimester_all");
  if (value === "first") return t("trimester_first");
  if (value === "second") return t("trimester_second");
  if (value === "third") return t("trimester_third");
  return value;
}

export function DashboardClient({
  schoolId,
  interventionStats,
  interventions = [],
}: DashboardClientProps) {
  const t = useTranslations("dashboard");
  const tInt = useTranslations("dashboard.school.kpi");

  const [meta, setMeta] = useState<DashboardMeta | null>(null);
  const [schoolYear, setSchoolYear] = useState<string>("");
  const [trimester, setTrimester] = useState<string>("all");
  const [records, setRecords] = useState<DailyRecordRow[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingData, setLoadingData] = useState(false);

  // Load available school years/trimesters on mount
  useEffect(() => {
    getDashboardMeta(schoolId).then((m) => {
      setMeta(m);
      if (m.schoolYears.length > 0) {
        setSchoolYear(m.schoolYears[0]);
      }
      setLoadingMeta(false);
    });
  }, [schoolId]);

  // Reload records whenever year or trimester changes
  useEffect(() => {
    if (!schoolYear) return;
    setLoadingData(true);
    getDashboardDataFiltered(
      schoolId,
      schoolYear,
      trimester === "all" ? undefined : trimester
    ).then((r) => {
      setRecords(r);
      setLoadingData(false);
    });
  }, [schoolId, schoolYear, trimester]);

  const handleYearChange = (year: string | null) => {
    if (!year) return;
    setSchoolYear(year);
    setTrimester("all");
  };

  const handleTrimesterChange = (value: string | null) => {
    if (value !== null) setTrimester(value);
  };

  if (loadingMeta) {
    return <LoadingSkeleton />;
  }

  if (!meta || meta.schoolYears.length === 0) {
    return <EmptyState />;
  }

  const availableTrimesters = meta.trimestersByYear[schoolYear] ?? [];

  return (
    <div className="space-y-6">
      {/* Selectors: school year + trimester */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#828282]">
            {t("school_year")}
          </span>
          <Select value={schoolYear} onValueChange={handleYearChange} >

            <SelectTrigger className="w-full sm:w-[150px] border-[#E0E0E0] focus:border-[#8CD1B2]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {meta.schoolYears.map((year) => (
                <SelectItem key={year} value={year}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#828282]">
            {t("trimester")}
          </span>
          <Select value={trimester} onValueChange={handleTrimesterChange}>
            <SelectTrigger className="w-full sm:w-[200px] border-[#E0E0E0] focus:border-[#8CD1B2]">
              <span className="flex flex-1 text-left">
                {trimesterLabel(trimester, t)}
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("trimester_all")}</SelectItem>
              {availableTrimesters.map((tri) => (
                <SelectItem key={tri} value={tri}>
                  {t(`trimester_${tri}` as Parameters<typeof t>[0])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Content */}
      {loadingData ? (
        <DataSkeleton />
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8">
          <div className="flex flex-col items-center text-center bg-[#FAFAFA] border border-[#E0E0E0] rounded-xl px-6 sm:px-12 py-10 sm:py-12 max-w-sm w-full">
            <div className="size-14 rounded-full bg-[#BDE5D3] flex items-center justify-center mb-4">
              <ClipboardList className="size-6 text-[#1C2F3C]" />
            </div>
            <p className="text-[16px] font-semibold text-[#1C2F3C] leading-tight">
              {t("no_data")}
            </p>
          </div>
        </div>
      ) : (
        <>
          <KPICards records={records} variant="main" />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <WasteEvolutionChart records={records} interventions={interventions} />
            <WasteByPlateChart records={records} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <PeriodComparisonChart schoolId={schoolId} schoolYear={schoolYear} />
            <CausesRanking records={records} />
          </div>

          {/* Impactos (CO2, económico, àpats) movidos después de la cuantificación */}
          <div>
            <h2 className="mb-3 section-title">
              {t("chart_impact_title")}
            </h2>
            <KPICards records={records} variant="impact" />
          </div>

          {/* KPIs de intervenciones */}
          {interventionStats && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Card className="border-l-4 border-l-[#8CD1B2]">
                <CardContent className="flex items-center gap-3 p-3 sm:p-4">
                  <div className="size-9 rounded-full bg-[#FFF5D6] flex items-center justify-center shrink-0">
                    <Lightbulb className="size-4 text-[#1C2F3C]" />
                  </div>
                  <div className="min-w-0">
                    <p className="meta-text truncate leading-snug mb-0.5">
                      {tInt("totalInterventions.label")}
                    </p>
                    <p className="text-xl font-bold leading-tight text-gustos-primary">
                      {interventionStats.total}
                    </p>
                    <p className="text-[11px] text-[#828282] leading-tight mt-0.5">
                      {tInt("totalInterventions.subtitle")}
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-[#BDE5D3]">
                <CardContent className="flex items-center gap-3 p-3 sm:p-4">
                  <div className="size-9 rounded-full bg-[#BDE5D3] flex items-center justify-center shrink-0">
                    <Sparkles className="size-4 text-[#1C2F3C]" />
                  </div>
                  <div className="min-w-0">
                    <p className="meta-text truncate leading-snug mb-0.5">
                      {tInt("activeInterventions.label")}
                    </p>
                    <p className="text-xl font-bold leading-tight text-gustos-primary">
                      {interventionStats.active}
                    </p>
                    <p className="text-[11px] text-[#828282] leading-tight mt-0.5">
                      {tInt("activeInterventions.subtitle")}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      {/* Selectors skeleton */}
      <div className="flex gap-3">
        <div className="h-[62px] w-[150px] animate-pulse rounded-lg bg-muted" />
        <div className="h-[62px] w-[200px] animate-pulse rounded-lg bg-muted" />
      </div>
      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      {/* Charts skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[250px] animate-pulse rounded-xl bg-muted sm:h-[300px]" />
        <div className="h-[250px] animate-pulse rounded-xl bg-muted sm:h-[300px]" />
      </div>
    </div>
  );
}

function DataSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[250px] animate-pulse rounded-xl bg-muted sm:h-[300px]" />
        <div className="h-[250px] animate-pulse rounded-xl bg-muted sm:h-[300px]" />
      </div>
    </div>
  );
}

function EmptyState() {
  const t = useTranslations("dashboard");

  return (
    <div className="flex flex-col items-center justify-center py-8">
      <div className="flex flex-col items-center text-center bg-[#FAFAFA] border border-[#E0E0E0] rounded-xl px-12 py-12 max-w-sm w-full">
        <div className="size-14 rounded-full bg-[#BDE5D3] flex items-center justify-center mb-4">
          <ClipboardList className="size-6 text-[#1C2F3C]" />
        </div>
        <p className="text-[16px] font-semibold text-[#1C2F3C] leading-tight">
          {t("empty_title")}
        </p>
        <p className="mt-2 text-[13px] text-[#828282] leading-relaxed">
          {t("no_data_cta")}
        </p>
        <Link href="/quantification/new" className="mt-5 w-full sm:w-auto">
          <Button size="lg" className="w-full sm:w-auto bg-[#8CD1B2] hover:bg-[#BDE5D3] text-[#1C2F3C] font-semibold">
            <Plus className="size-4" />
            {t("new_record")}
          </Button>
        </Link>
      </div>
    </div>
  );
}
