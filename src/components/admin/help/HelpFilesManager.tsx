"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, Eye, Loader2, Upload } from "lucide-react";
import { upsertHelpDocumentFile } from "@/app/actions/help";
import { removeHelpPdf, uploadHelpPdf } from "@/lib/storage/help-upload";
import {
  HELP_LOCALES,
  HELP_MAX_FILE_BYTES,
  type HelpDocumentFiles,
  type HelpDocumentSlug,
  type HelpLocale,
} from "@/lib/help/documents";
import { HelpGuideModal } from "@/components/help/HelpGuideModal";

interface HelpFilesManagerProps {
  slug: HelpDocumentSlug;
  files: HelpDocumentFiles;
  uiLocale: string;
}

function formatSize(bytes: number | null): string | null {
  if (bytes == null) return null;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-ES", { maximumFractionDigits: 1 })} MB`;
}

const actionClass =
  "flex items-center gap-1.5 rounded-lg border-[0.5px] border-[#E0E0E0] px-3 py-1.5 text-[13px] font-medium text-[#1C2F3C] transition-colors duration-150 hover:border-[#8CD1B2] disabled:opacity-50";

/** Superadmin: ver, descargar y sustituir el PDF de la guía en cada idioma (es, ca, eu, en). */
export function HelpFilesManager({ slug, files, uiLocale }: HelpFilesManagerProps) {
  const t = useTranslations("help.manage");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<HelpLocale | null>(null);
  const [uploading, setUploading] = useState<HelpLocale | null>(null);
  const [viewing, setViewing] = useState<HelpLocale | null>(null);

  function pickFile(locale: HelpLocale) {
    setTarget(locale);
    inputRef.current?.click();
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    const locale = target;
    if (!file || !locale) return;

    if (file.type !== "application/pdf" || file.size > HELP_MAX_FILE_BYTES) {
      toast.error(t("invalid_file"));
      return;
    }

    setUploading(locale);
    const upload = await uploadHelpPdf(slug, locale, file);
    if (upload.error || !upload.path) {
      toast.error(`${t("error")}: ${upload.error ?? ""}`);
      setUploading(null);
      return;
    }

    const result = await upsertHelpDocumentFile({
      slug,
      locale,
      filePath: upload.path,
      fileName: file.name,
      fileSizeBytes: file.size,
    });
    if (!result.success) {
      await removeHelpPdf(upload.path);
      toast.error(`${t("error")}: ${result.error}`);
      setUploading(null);
      return;
    }

    toast.success(t("success", { locale: locale.toUpperCase() }));
    setUploading(null);
    router.refresh();
  }

  return (
    <div className="rounded-xl border-[0.5px] border-[#E0E0E0] bg-white p-5">
      <h2 className="text-[16px] font-semibold text-[#1C2F3C]">{t("title")}</h2>
      <p className="mt-1 text-[14px] leading-[1.4] text-[#828282]">{t("hint")}</p>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleFile}
      />

      <ul className="mt-4 divide-y divide-[#E0E0E0] border-y-[0.5px] border-[#E0E0E0]">
        {HELP_LOCALES.map((locale) => {
          const file = files[locale];
          const isUploading = uploading === locale;
          const size = file ? formatSize(file.fileSizeBytes) : null;
          return (
            <li key={locale} className="flex flex-wrap items-center gap-3 py-3">
              <span className="w-10 shrink-0 rounded-full bg-[#FFF5D6] py-0.5 text-center text-[11px] font-semibold uppercase text-[#1C2F3C]">
                {locale}
              </span>

              <div className="min-w-0 flex-1">
                {file ? (
                  <>
                    <p className="truncate text-[14px] text-[#1C2F3C]">{file.fileName}</p>
                    <p className="text-[12px] text-[#828282]">
                      {t("updated", {
                        date: new Date(file.updatedAt).toLocaleDateString(uiLocale, {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        }),
                      })}
                      {size ? ` · ${size}` : ""}
                    </p>
                  </>
                ) : (
                  <p className="text-[13px] text-[#828282]">{t("not_uploaded")}</p>
                )}
              </div>

              <div className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto">
                {file && (
                  <>
                    <button type="button" onClick={() => setViewing(locale)} className={actionClass}>
                      <Eye className="size-3.5" />
                      {t("view")}
                    </button>
                    <a href={file.downloadUrl} className={actionClass}>
                      <Download className="size-3.5" />
                      {t("download")}
                    </a>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => pickFile(locale)}
                  disabled={uploading !== null}
                  className={actionClass}
                >
                  {isUploading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Upload className="size-3.5" />
                  )}
                  {isUploading ? t("uploading") : file ? t("replace") : t("upload")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <HelpGuideModal
        files={files}
        locale={viewing}
        showLocale
        open={viewing !== null}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
      />
    </div>
  );
}
