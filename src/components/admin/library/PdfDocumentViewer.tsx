"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Loader2, AlertCircle } from "lucide-react";

// Worker via CDN — funciona en SSR-off dynamic import
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfDocumentViewerProps {
  url: string;
  onNumPages?: (n: number) => void;
  pageLabel: string;
  errorLabel: string;
  retryLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  /** Ancho máximo de la página a escala 100% (px). Por defecto 800. */
  maxPageWidth?: number;
}

export function PdfDocumentViewer({
  url,
  onNumPages,
  pageLabel,
  errorLabel,
  retryLabel,
  zoomInLabel,
  zoomOutLabel,
  maxPageWidth = 800,
}: PdfDocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [containerWidth, setContainerWidth] = useState(600);
  const [loadError, setLoadError] = useState(false);
  const [key, setKey] = useState(0); // para reintentar

  useEffect(() => {
    setPageNumber(1);
    setLoadError(false);
  }, [url]);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 600;
      setContainerWidth(width);
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const onDocumentLoadSuccess = useCallback(
    ({ numPages: n }: { numPages: number }) => {
      setNumPages(n);
      onNumPages?.(n);
      setLoadError(false);
    },
    [onNumPages]
  );

  const pageWidth = Math.min(containerWidth, maxPageWidth) * scale;

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <AlertCircle className="size-10 text-[#EB5757]" />
        <p className="text-[14px] text-[#333333]">{errorLabel}</p>
        <button
          onClick={() => { setLoadError(false); setKey((k) => k + 1); }}
          className="rounded-lg border border-[#E0E0E0] px-4 py-2 text-[13px] text-[#828282] hover:border-[#8CD1B2] transition-colors"
        >
          {retryLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0" ref={containerRef}>
      {/* Documento */}
      <div className="overflow-auto bg-[#F8F9FA] rounded-lg flex justify-center min-h-[400px]">
        <Document
          key={key}
          file={url}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={() => setLoadError(true)}
          loading={
            <div className="flex items-center justify-center py-20">
              <Loader2 className="size-8 animate-spin text-[#8CD1B2]" />
            </div>
          }
        >
          <Page
            pageNumber={pageNumber}
            width={pageWidth}
            renderTextLayer
            renderAnnotationLayer
          />
        </Document>
      </div>

      {/* Controles de navegación y zoom */}
      {numPages > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-[#E0E0E0] bg-white px-4 py-2.5 rounded-b-xl">
          {/* Paginación */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              disabled={pageNumber <= 1}
              className="rounded-lg p-1.5 text-[#828282] hover:bg-[#F0F0F0] disabled:opacity-40 transition-colors"
              aria-label="Página anterior"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="text-[13px] text-[#333333] min-w-[80px] text-center">
              {pageLabel
                .replace("{current}", String(pageNumber))
                .replace("{total}", String(numPages))}
            </span>
            <button
              onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
              disabled={pageNumber >= numPages}
              className="rounded-lg p-1.5 text-[#828282] hover:bg-[#F0F0F0] disabled:opacity-40 transition-colors"
              aria-label="Página siguiente"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setScale((s) => Math.max(0.5, s - 0.25))}
              disabled={scale <= 0.5}
              title={zoomOutLabel}
              className="rounded-lg p-1.5 text-[#828282] hover:bg-[#F0F0F0] disabled:opacity-40 transition-colors"
            >
              <ZoomOut className="size-4" />
            </button>
            <span className="text-[12px] text-[#828282] w-10 text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              onClick={() => setScale((s) => Math.min(2.0, s + 0.25))}
              disabled={scale >= 2.0}
              title={zoomInLabel}
              className="rounded-lg p-1.5 text-[#828282] hover:bg-[#F0F0F0] disabled:opacity-40 transition-colors"
            >
              <ZoomIn className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
