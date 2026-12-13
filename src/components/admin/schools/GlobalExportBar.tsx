"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  availableYears: string[];
  defaultYear: string;
}

export function GlobalExportBar({ availableYears, defaultYear }: Props) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [year, setYear] = useState(defaultYear);
  const [downloading, setDownloading] = useState(false);

  const handleExport = async () => {
    if (!year) return;
    setDownloading(true);
    try {
      const params = new URLSearchParams({ schoolYear: year, locale });
      const response = await fetch(`/api/export/xlsx-global?${params}`);
      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        response.headers
          .get("Content-Disposition")
          ?.match(/filename="(.+)"/)?.[1] || `GUSTOS_export_global_${year}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t("export_all_error"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-[13px] font-medium text-[#828282] sm:inline">
        {t("export_year_label")}
      </span>
      <Select value={year} onValueChange={(v) => v && setYear(v)}>
        <SelectTrigger className="w-[120px] text-[13px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availableYears.map((y) => (
            <SelectItem key={y} value={y}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <button
        onClick={handleExport}
        disabled={downloading || !year}
        className="flex items-center gap-1.5 rounded-lg bg-[#1C2F3C] px-[18px] py-[9px] text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-[#365B73] disabled:opacity-60"
      >
        {downloading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Download className="size-4" />
        )}
        {t("export_all_xlsx")}
      </button>
    </div>
  );
}
