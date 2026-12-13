"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Loader2, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PdfDropzone } from "./PdfDropzone";
import {
  getLibraryDocumentById,
  upsertLibraryDocumentTranslation,
  upsertLibraryDocumentFile,
  deleteLibraryDocumentTranslation,
  deleteLibraryDocumentFile,
  deleteLibraryDocument,
} from "@/app/actions/library";
import { uploadLibraryPdf } from "@/lib/storage/library-upload";
import type { LibraryDocument, LibraryLocale } from "@/types";

interface EditDocumentModalProps {
  documentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

type LocaleTab = { locale: LibraryLocale; label: string };

const TABS: LocaleTab[] = [
  { locale: "es", label: "Español" },
  { locale: "ca", label: "Català" },
  { locale: "eu", label: "Euskara" },
  { locale: "en", label: "English" },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function EditDocumentModal({
  documentId,
  open,
  onOpenChange,
  onSuccess,
}: EditDocumentModalProps) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [doc, setDoc] = useState<LibraryDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<LibraryLocale>("es");

  // Per-tab local form state (mirrors doc data + user edits)
  const [titles, setTitles] = useState<Record<LibraryLocale, string>>({ es: "", ca: "", eu: "", en: "" });
  const [descriptions, setDescriptions] = useState<Record<LibraryLocale, string>>({ es: "", ca: "", eu: "", en: "" });
  const [newFiles, setNewFiles] = useState<Record<LibraryLocale, File | null>>({ es: null, ca: null, eu: null, en: null });

  // Delete locale confirm
  const [deleteLocaleConfirm, setDeleteLocaleConfirm] = useState<LibraryLocale | null>(null);
  const [deleteDocConfirm, setDeleteDocConfirm] = useState(false);

  // Load document when modal opens
  useEffect(() => {
    if (!open || !documentId) return;
    setLoading(true);
    getLibraryDocumentById(documentId).then((result) => {
      if (result.success) {
        const d = result.data;
        setDoc(d);
        const t: Record<LibraryLocale, string> = { es: "", ca: "", eu: "", en: "" };
        const desc: Record<LibraryLocale, string> = { es: "", ca: "", eu: "", en: "" };
        d.translations.forEach((tr) => {
          t[tr.locale] = tr.title;
          desc[tr.locale] = tr.description ?? "";
        });
        setTitles(t);
        setDescriptions(desc);
        setNewFiles({ es: null, ca: null, eu: null, en: null });
      } else {
        toast.error(result.error);
      }
      setLoading(false);
    });
  }, [open, documentId]);

  function handleClose() {
    if (isPending) return;
    onOpenChange(false);
    setDoc(null);
    setActiveTab("es");
  }

  function handleSaveTab(locale: LibraryLocale) {
    const title = titles[locale].trim();
    const description = descriptions[locale].trim();
    const file = newFiles[locale];
    const hasExistingTranslation = doc?.translations.some((tr) => tr.locale === locale);

    if (!title && locale === "es") {
      toast.error(t("library.create.errors.titleRequired"));
      return;
    }
    if (file && !title) {
      toast.error(t("library.create.errors.titleRequiredIfFile"));
      return;
    }

    startTransition(async () => {
      // Guardar traducción si hay título (nuevo o actualizado)
      if (title || hasExistingTranslation) {
        if (title) {
          const tResult = await upsertLibraryDocumentTranslation(documentId, locale, {
            title,
            description: description || null,
          });
          if (!tResult.success) {
            toast.error(tResult.error);
            return;
          }
        }
      }

      // Guardar archivo si hay uno nuevo: subir directo a Storage y registrar fila.
      if (file) {
        const up = await uploadLibraryPdf(documentId, locale, file);
        if (up.error) {
          toast.error(t("library.create.uploadError"));
          return;
        }
        const fResult = await upsertLibraryDocumentFile(documentId, locale, {
          fileName: file.name,
          fileSizeBytes: file.size,
        });
        if (!fResult.success) {
          toast.error(fResult.error);
          return;
        }
        setNewFiles((prev) => ({ ...prev, [locale]: null }));
      }

      toast.success(t("library.edit.tabSavedToast"));
      onSuccess();

      // Refrescar datos del modal
      const refreshed = await getLibraryDocumentById(documentId);
      if (refreshed.success) setDoc(refreshed.data);
    });
  }

  function handleDeleteLocale(locale: LibraryLocale) {
    setDeleteLocaleConfirm(locale);
  }

  function confirmDeleteLocale() {
    if (!deleteLocaleConfirm) return;
    const locale = deleteLocaleConfirm;
    setDeleteLocaleConfirm(null);

    startTransition(async () => {
      const [tResult, fResult] = await Promise.all([
        deleteLibraryDocumentTranslation(documentId, locale),
        deleteLibraryDocumentFile(documentId, locale),
      ]);

      if (!tResult.success && tResult.error !== "No se puede eliminar la traducción en español. Elimine el documento entero.") {
        toast.error(tResult.error);
        return;
      }
      if (!fResult.success && fResult.error !== "No se puede eliminar el archivo en español. Elimine el documento entero.") {
        toast.error(fResult.error);
        return;
      }

      toast.success(t("library.edit.deleteLocaleSuccessToast"));
      setTitles((prev) => ({ ...prev, [locale]: "" }));
      setDescriptions((prev) => ({ ...prev, [locale]: "" }));
      setNewFiles((prev) => ({ ...prev, [locale]: null }));
      onSuccess();
      setActiveTab("es");

      const refreshed = await getLibraryDocumentById(documentId);
      if (refreshed.success) setDoc(refreshed.data);
    });
  }

  function confirmDeleteDocument() {
    setDeleteDocConfirm(false);
    startTransition(async () => {
      const result = await deleteLibraryDocument(documentId);
      if (result.success) {
        toast.success(t("library.delete.successToast"));
        handleClose();
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const currentLocaleHasContent =
    doc?.translations.some((tr) => tr.locale === activeTab) ||
    doc?.files.some((f) => f.locale === activeTab);

  const existingFile = doc?.files.find((f) => f.locale === activeTab) ?? null;

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
        <DialogContent
          className="!w-[calc(100vw-1rem)] !max-w-[calc(100vw-1rem)] sm:!w-auto sm:!max-w-xl md:!max-w-2xl lg:!max-w-3xl xl:!max-w-[880px] max-h-[90vh] overflow-y-auto overflow-x-hidden p-3 sm:p-4"
        >
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
              {t("library.edit.modalTitle")}
            </DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="size-6 animate-spin text-[#8CD1B2]" />
            </div>
          ) : (
            <div className="min-w-0 space-y-5 pt-1">
              {/* Selector de idioma — dropdown en móvil, tabs en sm+ */}
              <div>
                {/* Móvil: dropdown nativo */}
                <select
                  value={activeTab}
                  onChange={(e) => setActiveTab(e.target.value as LibraryLocale)}
                  className="sm:hidden w-full h-11 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] font-medium text-[#1C2F3C] focus:border-[#8CD1B2] outline-none"
                >
                  {TABS.map((tab) => {
                    const hasTranslation = doc?.translations.some((tr) => tr.locale === tab.locale);
                    const hasFile = doc?.files.some((f) => f.locale === tab.locale);
                    const isFilled = hasTranslation || hasFile;
                    return (
                      <option key={tab.locale} value={tab.locale}>
                        {tab.label}  {isFilled ? "●" : "○"}
                      </option>
                    );
                  })}
                </select>

                {/* Desktop: tabs horizontales */}
                <div className="hidden sm:flex gap-0 border-b border-[#E0E0E0] -mx-4 px-4 pb-0">
                  {TABS.map((tab) => {
                    const hasTranslation = doc?.translations.some((tr) => tr.locale === tab.locale);
                    const hasFile = doc?.files.some((f) => f.locale === tab.locale);
                    const isActive = activeTab === tab.locale;
                    const isFilled = hasTranslation || hasFile;

                    return (
                      <button
                        key={tab.locale}
                        type="button"
                        onClick={() => setActiveTab(tab.locale)}
                        className={`relative flex items-center gap-1.5 shrink-0 px-4 py-2.5 text-[13px] font-medium transition-colors duration-150 border-b-2 ${
                          isActive
                            ? "border-[#8CD1B2] text-[#1C2F3C]"
                            : "border-transparent text-[#828282] hover:text-[#1C2F3C]"
                        }`}
                      >
                        {tab.label}
                        <span
                          className={`size-1.5 rounded-full ${
                            isFilled ? "bg-[#27AE60]" : "bg-[#BDBDBD]"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Campos del tab activo — layout 2 columnas en sm+ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Columna izquierda: metadatos */}
                <div className="space-y-4">
                  {/* Título */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-medium text-[#333333]">
                      {t("library.create.titleLabel")}
                      {activeTab === "es" && <span className="text-[#EB5757] ml-0.5">*</span>}
                    </Label>
                    <Input
                      value={titles[activeTab]}
                      onChange={(e) => setTitles((prev) => ({ ...prev, [activeTab]: e.target.value }))}
                      maxLength={120}
                      className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
                      disabled={isPending}
                    />
                  </div>

                  {/* Descripción */}
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-medium text-[#333333]">
                      {t("library.create.descriptionLabel")}
                    </Label>
                    <Textarea
                      value={descriptions[activeTab]}
                      onChange={(e) => setDescriptions((prev) => ({ ...prev, [activeTab]: e.target.value }))}
                      rows={5}
                      maxLength={500}
                      className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0 resize-none"
                      disabled={isPending}
                    />
                  </div>
                </div>

                {/* Columna derecha: PDF */}
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-medium text-[#333333]">
                    {existingFile ? t("library.edit.currentFile") : t("library.create.fileLabel")}
                    {activeTab === "es" && <span className="text-[#EB5757] ml-0.5">*</span>}
                  </Label>

                  {existingFile && !newFiles[activeTab] && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-xl border border-[#E0E0E0] bg-[#FAFAFA] px-3 py-3 sm:px-4">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <FileText className="size-6 shrink-0 text-[#828282]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] text-[#1C2F3C]">{existingFile.file_name}</p>
                          <p className="text-[11px] text-[#828282]">{formatBytes(existingFile.file_size_bytes)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewFiles((prev) => ({ ...prev, [activeTab]: null }))}
                        className="shrink-0 self-stretch sm:self-auto rounded-lg px-3 py-1.5 text-[12px] text-[#828282] border border-[#E0E0E0] hover:border-[#8CD1B2] transition-colors"
                        disabled={isPending}
                      >
                        {t("library.edit.replacePdf")}
                      </button>
                    </div>
                  )}

                  {(!existingFile || newFiles[activeTab] !== undefined) && (
                    <PdfDropzone
                      value={newFiles[activeTab]}
                      onChange={(file) => setNewFiles((prev) => ({ ...prev, [activeTab]: file }))}
                      labelText={t("library.create.dropzoneText")}
                      hintText={t("library.create.dropzoneHint")}
                      disabled={isPending}
                    />
                  )}
                </div>
              </div>

              {/* Botones del tab */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E0E0E0]">
                {/* Eliminar idioma (solo para ca/eu/en si tienen contenido) */}
                {activeTab !== "es" && currentLocaleHasContent ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteLocale(activeTab)}
                    disabled={isPending}
                    className="text-[13px] font-medium text-[#EB5757] hover:underline disabled:opacity-50"
                  >
                    {t("library.edit.deleteLocaleButton")}
                  </button>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  onClick={() => handleSaveTab(activeTab)}
                  disabled={isPending}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#BDE5D3] disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
                >
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  {isPending ? t("library.edit.tabSaving") : t("library.edit.tabSaveButton")}
                </button>
              </div>

              {/* Eliminar documento completo (solo visible en tab ES) */}
              {activeTab === "es" && (
                <div className="mt-2 pt-3 border-t border-[#F0F0F0]">
                  <button
                    type="button"
                    onClick={() => setDeleteDocConfirm(true)}
                    disabled={isPending}
                    className="text-[13px] font-medium text-[#EB5757] hover:underline disabled:opacity-50"
                  >
                    {t("library.edit.deleteDocumentButton")}
                  </button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm eliminar idioma */}
      <AlertDialog
        open={!!deleteLocaleConfirm}
        onOpenChange={(open) => { if (!open) setDeleteLocaleConfirm(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("library.edit.deleteLocaleConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("library.edit.deleteLocaleConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("library.edit.deleteLocaleConfirmCancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteLocale}
              className="bg-[#EB5757]/10 text-[#EB5757] hover:bg-[#EB5757]/20 border-[#EB5757]/20"
            >
              {t("library.edit.deleteLocaleConfirmConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm eliminar documento */}
      <AlertDialog
        open={deleteDocConfirm}
        onOpenChange={(open) => { if (!open) setDeleteDocConfirm(false); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("library.delete.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("library.delete.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("library.delete.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteDocument}
              className="bg-[#EB5757]/10 text-[#EB5757] hover:bg-[#EB5757]/20 border-[#EB5757]/20"
            >
              {t("library.delete.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
