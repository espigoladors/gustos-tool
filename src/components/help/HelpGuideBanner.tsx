"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, ArrowRight } from "lucide-react";
import { markHelpGuideSeen } from "@/app/actions/help";
import { resolveHelpLocale, type HelpDocumentFiles } from "@/lib/help/documents";
import { HelpGuideModal } from "./HelpGuideModal";

interface HelpGuideBannerProps {
  files: HelpDocumentFiles;
  uiLocale: string;
}

/**
 * Pastilla del panel de la escuela para abrir la guía de uso. Solo se renderiza
 * mientras el usuario no la ha abierto nunca (`profiles.help_guide_seen_at`).
 * Al abrirla se marca como vista y desaparece; la guía queda en Ayuda.
 */
export function HelpGuideBanner({ files, uiLocale }: HelpGuideBannerProps) {
  const t = useTranslations("help");
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  function handleOpen() {
    setOpen(true);
    setDismissed(true);
    void markHelpGuideSeen();
  }

  return (
    <>
      {!dismissed && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-[0.5px] border-[#F5E3AE] bg-[#FFF5D6] px-4 py-2.5 sm:w-fit sm:rounded-full sm:py-2 sm:pl-2.5">
          <span className="rounded-full bg-[#BDE5D3] px-2.5 py-0.5 text-[12px] font-semibold text-[#1C2F3C]">
            {t("banner_badge")}
          </span>
          <span className="flex items-center gap-2 text-[14px] text-[#1C2F3C]">
            <BookOpen className="size-4 shrink-0 text-[#365B73]" />
            {t("banner_text")}
          </span>
          <button
            type="button"
            onClick={handleOpen}
            className="flex items-center gap-1.5 rounded-full bg-[#8CD1B2] px-3.5 py-1 text-[13px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#7BC4A3]"
          >
            {t("banner_cta")}
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      )}

      <HelpGuideModal
        files={files}
        locale={resolveHelpLocale(files, uiLocale)}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
