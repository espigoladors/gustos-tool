"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveHelpLocale, type HelpDocumentFiles } from "@/lib/help/documents";
import { HelpGuideModal } from "./HelpGuideModal";

interface LandingHelpGuideProps {
  files: HelpDocumentFiles;
  uiLocale: string;
}

/** Bloque de la home pública («Cómo funciona») que abre la guía de uso en un modal. */
export function LandingHelpGuide({ files, uiLocale }: LandingHelpGuideProps) {
  const t = useTranslations("help");
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="mt-6 flex flex-col gap-4 rounded-xl bg-gustos-yellow-light p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gustos-green-light">
            <BookOpen className="size-4 text-gustos-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gustos-primary mb-1">
              {t("landing_title")}
            </h3>
            <p className="text-xs text-gustos-gray-500 leading-relaxed max-w-xl">
              {t("landing_text")}
            </p>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full sm:w-auto shrink-0 bg-gustos-secondary text-gustos-primary hover:bg-gustos-green-light font-semibold px-6 h-11"
        >
          {t("landing_cta")}
        </Button>
      </div>

      <HelpGuideModal
        files={files}
        locale={resolveHelpLocale(files, uiLocale)}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
