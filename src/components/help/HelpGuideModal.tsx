"use client";

import { useTranslations } from "next-intl";
import { Loader2, Download } from "lucide-react";
import dynamic from "next/dynamic";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { HelpDocumentFiles, HelpLocale } from "@/lib/help/documents";

// Cargar el visor PDF sin SSR para evitar problemas con canvas/DOMMatrix
const PdfDocumentViewer = dynamic(
  () => import("@/components/admin/library/PdfDocumentViewer").then((m) => m.PdfDocumentViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-[#8CD1B2]" />
      </div>
    ),
  }
);

// La guía son diapositivas 16:9: el ancho de página se limita para que la
// diapositiva entera y los controles quepan en la altura de la ventana.
const GUIDE_ASPECT_RATIO = 16 / 9;
const GUIDE_MAX_PAGE_WIDTH = 1200;
// Alto aproximado de cabecera + márgenes + barra de controles del modal (px).
const MODAL_CHROME_HEIGHT = 170;

function getGuidePageWidth(): number {
  if (typeof window === "undefined") return GUIDE_MAX_PAGE_WIDTH;
  const availableHeight = window.innerHeight * 0.95 - MODAL_CHROME_HEIGHT;
  return Math.max(
    600,
    Math.min(GUIDE_MAX_PAGE_WIDTH, Math.round(availableHeight * GUIDE_ASPECT_RATIO))
  );
}

interface HelpGuideModalProps {
  files: HelpDocumentFiles;
  /** Idioma del PDF a mostrar (ya resuelto por quien abre el modal). */
  locale: HelpLocale | null;
  /** Muestra el código de idioma junto al título (superadmin). */
  showLocale?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Visor en ventana modal de la guía de uso en un idioma, con descarga. */
export function HelpGuideModal({
  files,
  locale,
  showLocale = false,
  open,
  onOpenChange,
}: HelpGuideModalProps) {
  const t = useTranslations("help");
  const file = locale ? files[locale] : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[95vh] overflow-y-auto p-0"
        style={{ width: "min(96vw, 1280px)", maxWidth: "min(96vw, 1280px)" }}
      >
        <DialogHeader className="px-5 pt-4 pb-3 pr-12 border-b border-[#E0E0E0]">
          <div className="flex items-start justify-between gap-3">
            <DialogTitle className="flex items-center gap-2 text-[16px] font-semibold text-[#1C2F3C] leading-snug">
              {t("guide_title")}
              {showLocale && locale && (
                <span className="rounded-full bg-[#FFF5D6] px-2 py-0.5 text-[11px] font-semibold uppercase">
                  {locale}
                </span>
              )}
            </DialogTitle>
            {file && (
              <a
                href={file.downloadUrl}
                className="shrink-0 flex items-center gap-1.5 rounded-lg border border-[#E0E0E0] px-3 py-1.5 text-[12px] font-medium text-[#1C2F3C] hover:border-[#8CD1B2] transition-colors duration-150"
              >
                <Download className="size-3.5" />
                {t("download")}
              </a>
            )}
          </div>
        </DialogHeader>

        <div className="px-3 py-3 sm:px-4">
          {!file ? (
            <p className="py-16 text-center text-[14px] text-[#828282]">{t("unavailable")}</p>
          ) : (
            open && (
              <PdfDocumentViewer
                url={file.url}
                pageLabel={t.raw("viewer.page_of") as string}
                errorLabel={t("viewer.load_error")}
                retryLabel={t("viewer.retry")}
                zoomInLabel={t("viewer.zoom_in")}
                zoomOutLabel={t("viewer.zoom_out")}
                maxPageWidth={getGuidePageWidth()}
              />
            )
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
