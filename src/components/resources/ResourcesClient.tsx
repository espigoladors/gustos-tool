"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Eye, BookOpen } from "lucide-react";
import { PdfViewerModal } from "@/components/admin/library/PdfViewerModal";
import { LocaleBadge } from "@/components/admin/library/LocaleBadge";
import {
  getTranslationForLocale,
  getAvailableFileLocales,
} from "@/lib/library/locale-fallback";
import type { LibraryDocument, LibraryLocale } from "@/types";

interface Props {
  documents: LibraryDocument[];
  userLocale: LibraryLocale;
}

export function ResourcesClient({ documents, userLocale }: Props) {
  const t = useTranslations("resources");
  const [openDocId, setOpenDocId] = useState<string | null>(null);

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E0E0] bg-[#FAFAFA] py-16 px-8 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-[#BDE5D3]">
          <BookOpen className="size-7 text-[#1C2F3C]" />
        </div>
        <h3 className="text-[16px] font-semibold text-[#1C2F3C]">
          {t("empty_title")}
        </h3>
        <p className="mt-1 max-w-sm text-[13px] text-[#828282]">
          {t("empty_subtitle")}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {documents.map((doc) => {
          const tr = getTranslationForLocale(doc, userLocale);
          const fileLocales = getAvailableFileLocales(doc);
          return (
            <article
              key={doc.id}
              className="group flex flex-col rounded-xl border border-[#E0E0E0] bg-white overflow-hidden transition-all duration-150 hover:border-[#8CD1B2] hover:shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
            >
              {/* Cabecera con icono */}
              <div className="flex items-center justify-center bg-[#BDE5D3] py-10">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-white/95 shadow-sm">
                  <FileText className="size-7 text-[#1C2F3C]" />
                </div>
              </div>

              {/* Contenido */}
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-[15px] font-semibold text-[#1C2F3C] leading-snug line-clamp-2">
                  {tr.title}
                </h3>
                {tr.description && (
                  <p className="mt-2 text-[13px] text-[#828282] leading-relaxed line-clamp-3">
                    {tr.description}
                  </p>
                )}

                {/* Idiomas disponibles */}
                {fileLocales.length > 0 && (
                  <div className="mt-4 flex items-center gap-1.5">
                    <span className="text-[11px] text-[#BDBDBD] uppercase tracking-[0.04em]">
                      {t("languages_available")}
                    </span>
                    <div className="flex gap-1">
                      {fileLocales.map((loc) => (
                        <LocaleBadge key={loc} locale={loc} variant="filled" />
                      ))}
                    </div>
                  </div>
                )}

                {/* CTA */}
                <button
                  type="button"
                  onClick={() => setOpenDocId(doc.id)}
                  className="mt-5 flex items-center justify-center gap-1.5 rounded-lg bg-[#8CD1B2] px-4 py-2.5 text-[13px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#7BC4A5]"
                >
                  <Eye className="size-3.5" />
                  {t("view")}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Visor PDF */}
      {openDocId && (
        <PdfViewerModal
          documentId={openDocId}
          adminLocale={userLocale}
          open={!!openDocId}
          onOpenChange={(o) => !o && setOpenDocId(null)}
        />
      )}
    </>
  );
}
