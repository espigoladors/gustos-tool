"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Download, ExternalLink } from "lucide-react";
import dynamic from "next/dynamic";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getLibraryDocumentById,
  getLibraryDocumentSignedUrl,
} from "@/app/actions/library";
import { getTranslationForLocale, getAvailableFileLocales } from "@/lib/library/locale-fallback";
import type { LibraryDocument, LibraryLocale } from "@/types";

// Cargar el visor PDF sin SSR para evitar problemas con canvas/DOMMatrix
const PdfDocumentViewer = dynamic(
  () => import("./PdfDocumentViewer").then((m) => m.PdfDocumentViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-[#8CD1B2]" />
      </div>
    ),
  }
);

interface PdfViewerModalProps {
  documentId: string;
  adminLocale: LibraryLocale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PdfViewerModal({
  documentId,
  adminLocale,
  open,
  onOpenChange,
}: PdfViewerModalProps) {
  const t = useTranslations("admin");
  const [, startTransition] = useTransition();

  const [doc, setDoc] = useState<LibraryDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedLocale, setSelectedLocale] = useState<LibraryLocale>(adminLocale);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);
  const [servedLocale, setServedLocale] = useState<LibraryLocale>(adminLocale);
  const [urlLoading, setUrlLoading] = useState(false);

  // Cargar documento al abrir
  useEffect(() => {
    if (!open || !documentId) return;
    setLoading(true);
    getLibraryDocumentById(documentId).then((result) => {
      if (result.success) {
        const d = result.data;
        setDoc(d);
        // Determinar el locale a mostrar inicialmente
        const availableLocales = getAvailableFileLocales(d);
        const initial = availableLocales.includes(adminLocale) ? adminLocale : (availableLocales[0] ?? "es");
        setSelectedLocale(initial);
        loadUrl(d, initial);
      }
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, documentId]);

  function loadUrl(document: LibraryDocument, locale: LibraryLocale) {
    setUrlLoading(true);
    setSignedUrl(null);
    startTransition(async () => {
      const result = await getLibraryDocumentSignedUrl(document.id, locale);
      if (result.success) {
        setSignedUrl(result.data.url);
        setServedLocale(result.data.locale);
        setIsFallback(result.data.locale !== locale);
      }
      setUrlLoading(false);
    });
  }

  function handleLocaleChange(locale: LibraryLocale) {
    setSelectedLocale(locale);
    if (doc) loadUrl(doc, locale);
  }

  function handleClose() {
    onOpenChange(false);
    setDoc(null);
    setSignedUrl(null);
    setIsFallback(false);
  }

  const title = doc ? getTranslationForLocale(doc, selectedLocale).title : "…";
  const availableLocales = doc ? getAvailableFileLocales(doc) : [];

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
      <DialogContent className="w-full max-h-[92vh] overflow-y-auto p-0 sm:max-w-4xl">
        {/* Header */}
        <DialogHeader className="px-5 pt-4 pb-0 pr-12 border-b border-[#E0E0E0]">
          <div className="flex items-start justify-between gap-3 pb-3">
            <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C] leading-snug">
              {title}
            </DialogTitle>
            {signedUrl && (
              <a
                href={signedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 flex items-center gap-1.5 rounded-lg border border-[#E0E0E0] px-3 py-1.5 text-[12px] font-medium text-[#1C2F3C] hover:border-[#8CD1B2] transition-colors duration-150"
              >
                <Download className="size-3.5" />
                {t("library.viewer.downloadButton")}
                <ExternalLink className="size-3 text-[#828282]" />
              </a>
            )}
          </div>

          {/* Selector de idioma */}
          {availableLocales.length > 1 && (
            <div className="flex gap-2 pb-3">
              {availableLocales.map((loc) => (
                <button
                  key={loc}
                  onClick={() => handleLocaleChange(loc)}
                  className={`rounded-full px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.04em] transition-colors duration-150 ${
                    selectedLocale === loc
                      ? "bg-[#8CD1B2] text-[#1C2F3C]"
                      : "bg-[#FFF5D6] text-[#1C2F3C] hover:bg-[#F5E3AE]"
                  }`}
                >
                  {loc.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          {/* Badge de fallback */}
          {isFallback && (
            <div className="mb-2 rounded-lg bg-[#FFF5D6] px-3 py-1.5 text-[12px] text-[#1C2F3C]">
              {t("library.viewer.fallbackNotice", {
                requested: selectedLocale.toUpperCase(),
                shown: servedLocale.toUpperCase(),
              })}
            </div>
          )}
        </DialogHeader>

        {/* Cuerpo */}
        <div className="px-5 py-4">
          {loading || urlLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="size-8 animate-spin text-[#8CD1B2]" />
            </div>
          ) : signedUrl ? (
            <PdfDocumentViewer
              url={signedUrl}
              pageLabel={t.raw("library.viewer.pageOf") as string}
              errorLabel={t("library.viewer.loadError")}
              retryLabel={t("library.viewer.retry")}
              zoomInLabel={t("library.viewer.zoomIn")}
              zoomOutLabel={t("library.viewer.zoomOut")}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
