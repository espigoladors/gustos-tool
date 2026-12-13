"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Globe } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveAppConfig, type AppConfigData } from "@/app/actions/app-config";

interface GeneralConfigFormProps {
  initialData: AppConfigData | null;
  envFallback: string;
}

export function GeneralConfigForm({ initialData, envFallback }: GeneralConfigFormProps) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();
  const [baseUrl, setBaseUrl] = useState(initialData?.base_url ?? "");

  const activeUrl = (baseUrl.trim() || envFallback).replace(/\/$/, "");
  const source = baseUrl.trim() ? t("general_source_db") : t("general_source_env");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveAppConfig({ base_url: baseUrl.trim() || null });
      if (result.success) {
        toast.success(t("general_saved"));
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
      <div className="space-y-1.5">
        <Label className="text-[13px] font-medium text-[#1C2F3C]">
          {t("general_base_url_label")}
        </Label>
        <Input
          type="url"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://tudominio.com"
          className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
        />
        <p className="text-[12px] text-[#828282] leading-[1.5]">
          {t("general_base_url_help")}
        </p>
      </div>

      <div className="rounded-lg border border-[#E0E0E0] bg-[#F8F9FA] px-4 py-3 flex items-start gap-3">
        <Globe className="size-4 text-[#828282] mt-0.5 shrink-0" />
        <div className="space-y-0.5">
          <p className="text-[12px] font-medium text-[#1C2F3C]">
            {t("general_active_url")}
          </p>
          <p className="text-[12px] text-[#4F4F4F] break-all">{activeUrl}</p>
          <p className="text-[11px] text-[#828282]">{source}</p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending}
          className="bg-[#8CD1B2] hover:bg-[#BDE5D3] disabled:opacity-50 text-[#1C2F3C] rounded-lg px-[18px] py-[9px] text-[13px] font-semibold transition-colors duration-150"
        >
          {isPending ? tc("loading") : tc("save")}
        </button>
      </div>
    </form>
  );
}
