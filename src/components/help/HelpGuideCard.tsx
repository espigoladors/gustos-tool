"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Download, Eye } from "lucide-react";
import { markHelpGuideSeen } from "@/app/actions/help";
import { resolveHelpLocale, type HelpDocumentFiles } from "@/lib/help/documents";
import { HelpGuideModal } from "./HelpGuideModal";

interface HelpGuideCardProps {
  files: HelpDocumentFiles;
  uiLocale: string;
}

/** Tarjeta de la guía de uso en Ayuda de las escuelas: ver y descargar en el idioma de la interfaz. */
export function HelpGuideCard({ files, uiLocale }: HelpGuideCardProps) {
  const t = useTranslations("help");
  const [open, setOpen] = useState(false);
  const locale = resolveHelpLocale(files, uiLocale);
  const file = locale ? files[locale] : undefined;

  function handleOpen() {
    setOpen(true);
    // Abrir la guía desde Ayuda también cuenta: la pastilla del panel desaparece.
    void markHelpGuideSeen();
  }

  return (
    <>
      <div className="rounded-xl border-[0.5px] border-[#E0E0E0] bg-white p-5 transition-colors duration-150 hover:border-[#8CD1B2]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#BDE5D3]">
            <BookOpen className="size-5 text-[#1C2F3C]" />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-[16px] font-semibold text-[#1C2F3C]">{t("guide_title")}</h2>
            <p className="text-[14px] leading-[1.4] text-[#4F4F4F]">
              {file ? t("guide_description") : t("unavailable")}
            </p>
          </div>

          {file && (
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={handleOpen}
                className="flex items-center gap-1.5 rounded-lg bg-[#8CD1B2] px-4 py-2 text-[14px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#7BC4A3]"
              >
                <Eye className="size-4" />
                {t("open")}
              </button>
              <a
                href={file.downloadUrl}
                className="flex items-center gap-1.5 rounded-lg border-[0.5px] border-[#E0E0E0] px-4 py-2 text-[14px] font-medium text-[#1C2F3C] transition-colors duration-150 hover:border-[#8CD1B2]"
              >
                <Download className="size-4" />
                {t("download")}
              </a>
            </div>
          )}
        </div>
      </div>

      <HelpGuideModal files={files} locale={locale} open={open} onOpenChange={setOpen} />
    </>
  );
}
