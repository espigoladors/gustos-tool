"use client";

import { useState, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import {
  FileText,
  FileSpreadsheet,
  FileDown,
  Download,
  ClipboardList,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  getDashboardMeta,
  type DashboardMeta,
} from "@/app/actions/dashboard";
import { getExportDataFiltered, type ExportData } from "@/app/actions/export";
import { Link } from "@/i18n/navigation";
import { formatNumberEu, formatWasteEu } from "@/lib/utils/format-numbers";
import {
  DINING_CAUSES,
  KITCHEN_CAUSES_SPOILED,
  KITCHEN_CAUSES_SURPLUS,
} from "@/constants/causes";

// Map causeId → namespace so we never call t() with the wrong namespace
const CAUSE_NS_MAP = new Map<string, "dining" | "spoiled" | "surplus">();
DINING_CAUSES.forEach((c) => CAUSE_NS_MAP.set(c.id, "dining"));
KITCHEN_CAUSES_SPOILED.forEach((c) => CAUSE_NS_MAP.set(c.id, "spoiled"));
KITCHEN_CAUSES_SURPLUS.forEach((c) => CAUSE_NS_MAP.set(c.id, "surplus"));

type ReportsClientProps = {
  schoolId: string;
};

function trimesterLabel(value: string, t: (key: string) => string): string {
  if (value === "all") return t("trimester_all");
  if (value === "first") return t("trimester_first");
  if (value === "second") return t("trimester_second");
  if (value === "third") return t("trimester_third");
  return value;
}

export function ReportsClient({ schoolId }: ReportsClientProps) {
  const t = useTranslations("reports");
  const tDash = useTranslations("dashboard");
  const tImpacts = useTranslations("impacts");
  const locale = useLocale();

  const [meta, setMeta] = useState<DashboardMeta | null>(null);
  const [schoolYear, setSchoolYear] = useState<string>("");
  const [trimester, setTrimester] = useState<string>("all");
  const [exportData, setExportData] = useState<ExportData | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingExport, setLoadingExport] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  // Load available school years/trimesters
  useEffect(() => {
    getDashboardMeta(schoolId).then((m) => {
      setMeta(m);
      if (m.schoolYears.length > 0) {
        setSchoolYear(m.schoolYears[0]);
      }
      setLoadingMeta(false);
    });
  }, [schoolId]);

  // Reload export data when year or trimester changes
  useEffect(() => {
    if (!schoolYear) return;
    setLoadingExport(true);
    getExportDataFiltered(
      schoolId,
      schoolYear,
      trimester === "all" ? undefined : trimester
    ).then((result) => {
      setExportData(result);
      setLoadingExport(false);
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

  const handleDownload = async (format: "pdf" | "xlsx" | "csv") => {
    if (!schoolYear) return;
    setDownloading(format);

    try {
      const baseUrl =
        format === "pdf" ? "/api/export/pdf" : "/api/export/xlsx";
      const params = new URLSearchParams({
        schoolId,
        schoolYear,
        locale,
        ...(trimester !== "all" ? { trimester } : {}),
        ...(format === "csv" ? { format: "csv" } : {}),
      });

      const response = await fetch(`${baseUrl}?${params}`);
      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        response.headers
          .get("Content-Disposition")
          ?.match(/filename="(.+)"/)?.[1] || `export.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al generar el informe";
      toast.error(msg);
    } finally {
      setDownloading(null);
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString(
      locale === "ca"
        ? "ca-ES"
        : locale === "eu"
          ? "eu-ES"
          : locale === "en"
            ? "en-GB"
            : "es-ES",
      { day: "2-digit", month: "2-digit", year: "numeric" }
    );

  const fmt = (n: number, d = 1) => formatNumberEu(n, d);

  if (loadingMeta) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!meta || meta.schoolYears.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
        <ClipboardList className="mb-4 h-12 w-12 text-muted-foreground" />
        <p className="mb-2 text-lg font-medium text-muted-foreground">
          {t("no_periods")}
        </p>
        <p className="mb-6 text-sm text-muted-foreground">
          {t("no_periods_cta")}
        </p>
        <Link href="/quantification/new">
          <Button>{tDash("new_record")}</Button>
        </Link>
      </div>
    );
  }

  const availableTrimesters = meta.trimestersByYear[schoolYear] ?? [];

  return (
    <div className="space-y-6">
      {/* Selectors */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#828282]">
            {tDash("school_year")}
          </span>
          <Select value={schoolYear} onValueChange={handleYearChange}>
            <SelectTrigger className="w-[150px] border-[#E0E0E0] focus:border-[#8CD1B2]">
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
            {tDash("trimester")}
          </span>
          <Select value={trimester} onValueChange={handleTrimesterChange}>
            <SelectTrigger className="w-[200px] border-[#E0E0E0] focus:border-[#8CD1B2]">
              <span className="flex flex-1 text-left">
                {trimesterLabel(trimester, tDash)}
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tDash("trimester_all")}</SelectItem>
              {availableTrimesters.map((tri) => (
                <SelectItem key={tri} value={tri}>
                  {tDash(`trimester_${tri}` as Parameters<typeof tDash>[0])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Download buttons */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Download className="h-5 w-5" />
            {t("title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => handleDownload("pdf")}
              disabled={!!downloading || loadingExport}
              className="gap-2"
            >
              {downloading === "pdf" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              {downloading === "pdf" ? t("generating") : t("download_pdf")}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleDownload("xlsx")}
              disabled={!!downloading || loadingExport}
              className="gap-2"
            >
              {downloading === "xlsx" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              {downloading === "xlsx" ? t("generating") : t("download_xlsx")}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleDownload("csv")}
              disabled={!!downloading || loadingExport}
              className="gap-2"
            >
              {downloading === "csv" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              {downloading === "csv" ? t("generating") : t("download_csv")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preview section */}
      {loadingExport ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : exportData && exportData.records.length > 0 ? (
        <div className="space-y-6">
          {/* Period summary KPIs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("period_summary")}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {t("date_range", {
                  start: formatDate(exportData.startDate),
                  end: formatDate(exportData.endDate),
                })}{" "}
                · {t("records_count", { count: exportData.records.length })}
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                <KPICard
                  label={tDash("kpi_total_waste")}
                  value={formatWasteEu(exportData.totals.totalWasteKg)}
                />
                <KPICard
                  label={tDash("kpi_daily_avg")}
                  value={`${fmt(exportData.totals.wastePerDiner * 1000, 0)} g`}
                />
                <KPICard
                  label={tDash("kpi_waste_index")}
                  value={`${fmt(exportData.totals.wasteIndex, 1)}%`}
                />
                <KPICard
                  label={tImpacts("co2")}
                  value={`${fmt(exportData.totals.co2)} kg`}
                />
                <KPICard
                  label={tImpacts("water")}
                  value={`${fmt(exportData.totals.water)} m³`}
                />
                <KPICard
                  label={tImpacts("economic")}
                  value={`${fmt(exportData.totals.economic)} €`}
                />
              </div>
            </CardContent>
          </Card>

          {/* Top causes */}
          {exportData.topCauses.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("top_causes")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(() => {
                    const totalCount = exportData.topCauses.reduce(
                      (sum, c) => sum + c.count,
                      0
                    );
                    return exportData.topCauses.map((cause) => {
                      const pct =
                        totalCount > 0 ? (cause.count / totalCount) * 100 : 0;
                      return (
                        <CauseBar
                          key={cause.causeId}
                          causeId={cause.causeId}
                          pct={pct}
                        />
                      );
                    });
                  })()}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Daily summary table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("daily_summary")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">{t("col_date")}</TableHead>
                    <TableHead className="hidden sm:table-cell whitespace-nowrap text-right">
                      {t("col_diners")}
                    </TableHead>
                    <TableHead className="hidden md:table-cell text-right">
                      {t("col_kitchen_waste")}
                    </TableHead>
                    <TableHead className="hidden md:table-cell text-right">
                      {t("col_dining_waste")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("col_total_waste")}
                    </TableHead>
                    <TableHead className="text-right">
                      {t("col_waste_index")}
                    </TableHead>
                    <TableHead className="hidden sm:table-cell text-right">
                      {t("col_waste_per_diner")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exportData.records.map((r) => {
                    const perDinerG =
                      r.totalDiners > 0
                        ? (r.diningWasteKg / r.totalDiners) * 1000
                        : 0;
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium whitespace-nowrap">
                          {formatDate(r.record_date)}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-right">
                          {r.totalDiners}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-right">
                          {fmt(r.kitchenWasteKg)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-right">
                          {fmt(r.diningWasteKg)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {fmt(r.totalWasteKg)}
                        </TableCell>
                        <TableCell className="text-right">
                          {fmt(r.wasteIndex, 1)}%
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-right">
                          {fmt(perDinerG, 0)} g
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {/* Totals row */}
                  <TableRow className="bg-gustos-primary/5 font-bold">
                    <TableCell>{t("total_row")}</TableCell>
                    <TableCell className="hidden sm:table-cell text-right">
                      {exportData.totals.totalDiners}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-right">
                      {fmt(exportData.totals.kitchenWasteKg)}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-right">
                      {fmt(exportData.totals.diningWasteKg)}
                    </TableCell>
                    <TableCell className="text-right">
                      {fmt(exportData.totals.totalWasteKg)}
                    </TableCell>
                    <TableCell className="text-right">
                      {fmt(exportData.totals.wasteIndex, 1)}%
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-right">
                      {fmt(exportData.totals.wastePerDiner * 1000, 0)} g
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : exportData ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ClipboardList className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
            <p className="text-muted-foreground">{t("no_records")}</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function KPICard({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-lg border bg-card p-3 text-center">
      <p className="flex-1 text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 text-lg font-bold text-gustos-primary">{value}</p>
    </div>
  );
}

function CauseBar({
  causeId,
  pct,
}: {
  causeId: string;
  pct: number;
}) {
  const tDining = useTranslations("dining.causes");
  const tKitchenSpoiled = useTranslations("kitchen.spoiled_causes");
  const tKitchenSurplus = useTranslations("kitchen.surplus_causes");

  // Use the namespace map to avoid MISSING_MESSAGE logs from next-intl
  const ns = CAUSE_NS_MAP.get(causeId);
  let label: string;
  if (ns === "dining") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    label = tDining(causeId as any);
  } else if (ns === "spoiled") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    label = tKitchenSpoiled(causeId as any);
  } else if (ns === "surplus") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    label = tKitchenSurplus(causeId as any);
  } else {
    // Legacy ID not in current constants — use raw ID as fallback
    label = causeId;
  }

  return (
    <div className="flex items-center gap-3">
      <p className="w-2/5 truncate text-sm text-muted-foreground" title={label}>
        {label}
      </p>
      <div className="flex-1">
        <div className="h-5 rounded-full bg-muted">
          <div
            className="h-5 rounded-full bg-gustos-secondary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <span className="w-12 text-right text-sm font-medium">
        {pct.toFixed(1).replace(".", ",")}%
      </span>
    </div>
  );
}
