"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PdfDropzone } from "./PdfDropzone";
import {
  createLibraryDocumentShell,
  deleteLibraryDocument,
  upsertLibraryDocumentTranslation,
  upsertLibraryDocumentFile,
} from "@/app/actions/library";
import { uploadLibraryPdf } from "@/lib/storage/library-upload";
import type { LibraryLocale } from "@/types";

interface CreateDocumentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

type LocaleTab = { locale: LibraryLocale; label: string; required: boolean };

const TABS: LocaleTab[] = [
  { locale: "es", label: "Español", required: true },
  { locale: "ca", label: "Català", required: false },
  { locale: "eu", label: "Euskara", required: false },
  { locale: "en", label: "English", required: false },
];

type LocaleFormState = {
  title: string;
  description: string;
  file: File | null;
};

type LocaleFormErrors = {
  title?: string;
  file?: string;
};

const EMPTY_LOCALE_STATE: LocaleFormState = { title: "", description: "", file: null };

function hasContent(state: LocaleFormState): boolean {
  return !!state.title.trim() || !!state.file;
}

export function CreateDocumentModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateDocumentModalProps) {
  const t = useTranslations("admin");
  const [isPending, startTransition] = useTransition();
  const [savingLocale, setSavingLocale] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<LibraryLocale>("es");
  const [formData, setFormData] = useState<Record<LibraryLocale, LocaleFormState>>({
    es: { ...EMPTY_LOCALE_STATE },
    ca: { ...EMPTY_LOCALE_STATE },
    eu: { ...EMPTY_LOCALE_STATE },
    en: { ...EMPTY_LOCALE_STATE },
  });
  const [errors, setErrors] = useState<Record<LibraryLocale, LocaleFormErrors>>({
    es: {},
    ca: {},
    eu: {},
    en: {},
  });

  function updateLocale(locale: LibraryLocale, patch: Partial<LocaleFormState>) {
    setFormData((prev) => ({ ...prev, [locale]: { ...prev[locale], ...patch } }));
    setErrors((prev) => ({ ...prev, [locale]: {} }));
  }

  function validate(): boolean {
    const newErrors: Record<LibraryLocale, LocaleFormErrors> = {
      es: {},
      ca: {},
      eu: {},
      en: {},
    };
    let valid = true;

    // ES obligatorio
    if (!formData.es.title.trim()) {
      newErrors.es.title = t("library.create.errors.titleRequired");
      valid = false;
    } else if (formData.es.title.length > 120) {
      newErrors.es.title = t("library.create.errors.titleTooLong");
      valid = false;
    }
    if (!formData.es.file) {
      newErrors.es.file = t("library.create.errors.fileRequired");
      valid = false;
    }

    // Opcionales: si hay archivo, se requiere título
    for (const loc of ["ca", "eu", "en"] as LibraryLocale[]) {
      const d = formData[loc];
      if (d.file && !d.title.trim()) {
        newErrors[loc].title = t("library.create.errors.titleRequiredIfFile");
        valid = false;
      }
    }

    setErrors(newErrors);
    if (!valid) {
      // Activar el primer tab con error
      const errorTab = TABS.find((tab) => Object.keys(newErrors[tab.locale]).length > 0);
      if (errorTab) setActiveTab(errorTab.locale);
    }
    return valid;
  }

  function handleClose() {
    if (isPending) return;
    onOpenChange(false);
    // Reset
    setTimeout(() => {
      setActiveTab("es");
      setFormData({ es: { ...EMPTY_LOCALE_STATE }, ca: { ...EMPTY_LOCALE_STATE }, eu: { ...EMPTY_LOCALE_STATE }, en: { ...EMPTY_LOCALE_STATE } });
      setErrors({ es: {}, ca: {}, eu: {}, en: {} });
      setSavingLocale(null);
    }, 200);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    startTransition(async () => {
      // 1. Crear el "shell" (documento madre + traducción ES), sin fichero.
      const createResult = await createLibraryDocumentShell({
        titleEs: formData.es.title.trim(),
        descriptionEs: formData.es.description.trim() || null,
      });
      if (!createResult.success) {
        toast.error(createResult.error);
        return;
      }
      const documentId = createResult.data.id;

      // 2. Subir el PDF ES directo a Storage; el ES es obligatorio → rollback si falla.
      const esFile = formData.es.file!;
      setSavingLocale("ES");
      const esUpload = await uploadLibraryPdf(documentId, "es", esFile);
      if (esUpload.error) {
        await deleteLibraryDocument(documentId);
        setSavingLocale(null);
        toast.error(t("library.create.uploadError"));
        return;
      }
      const esAttach = await upsertLibraryDocumentFile(documentId, "es", {
        fileName: esFile.name,
        fileSizeBytes: esFile.size,
      });
      if (!esAttach.success) {
        await deleteLibraryDocument(documentId);
        setSavingLocale(null);
        toast.error(esAttach.error);
        return;
      }

      const extraLocales: LibraryLocale[] = ["ca", "eu", "en"];
      const partialFailures: string[] = [];

      // 3. Guardar idiomas adicionales secuencialmente
      for (const loc of extraLocales) {
        const d = formData[loc];
        if (!d.title.trim() && !d.file) continue;

        setSavingLocale(loc.toUpperCase());

        if (d.title.trim()) {
          const tResult = await upsertLibraryDocumentTranslation(documentId, loc, {
            title: d.title.trim(),
            description: d.description.trim() || null,
          });
          if (!tResult.success) {
            partialFailures.push(loc);
            continue;
          }
        }

        if (d.file) {
          const up = await uploadLibraryPdf(documentId, loc, d.file);
          if (up.error) {
            partialFailures.push(loc);
            continue;
          }
          const at = await upsertLibraryDocumentFile(documentId, loc, {
            fileName: d.file.name,
            fileSizeBytes: d.file.size,
          });
          if (!at.success) {
            partialFailures.push(loc);
          }
        }
      }

      setSavingLocale(null);

      if (partialFailures.length > 0) {
        partialFailures.forEach((loc) => {
          toast.warning(t("library.create.partialWarning", { locale: loc.toUpperCase() }));
        });
      } else {
        toast.success(t("library.create.successToast"));
      }

      onSuccess();
    });
  }

  const currentData = formData[activeTab];
  const currentErrors = errors[activeTab];

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
      <DialogContent
        className="!w-[calc(100vw-1rem)] !max-w-[calc(100vw-1rem)] sm:!w-auto sm:!max-w-xl md:!max-w-2xl lg:!max-w-3xl xl:!max-w-[880px] max-h-[90vh] overflow-y-auto overflow-x-hidden p-3 sm:p-4"
      >
        <DialogHeader>
          <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
            {t("library.create.modalTitle")}
          </DialogTitle>
          <p className="text-[13px] text-[#828282]">{t("library.create.modalSubtitle")}</p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="min-w-0 space-y-5 pt-1" noValidate>
          {/* Selector de idioma — dropdown en móvil, tabs en sm+ */}
          <div>
            {/* Móvil: dropdown nativo */}
            <select
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as LibraryLocale)}
              className="sm:hidden w-full h-11 rounded-lg border border-[#E0E0E0] bg-white px-3 text-[13px] font-medium text-[#1C2F3C] focus:border-[#8CD1B2] outline-none"
            >
              {TABS.map((tab) => {
                const data = formData[tab.locale];
                const hasErr = Object.keys(errors[tab.locale]).length > 0;
                const filled = hasContent(data);
                const status = hasErr ? "⚠" : filled ? "●" : "○";
                return (
                  <option key={tab.locale} value={tab.locale}>
                    {tab.label}{tab.required ? " *" : ""}  {status}
                  </option>
                );
              })}
            </select>

            {/* Desktop: tabs horizontales */}
            <div className="hidden sm:flex gap-0 border-b border-[#E0E0E0] -mx-4 px-4 pb-0">
              {TABS.map((tab) => {
                const data = formData[tab.locale];
                const hasErr = Object.keys(errors[tab.locale]).length > 0;
                const filled = hasContent(data);
                const isActive = activeTab === tab.locale;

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
                    {tab.required && (
                      <span className="text-[#EB5757] text-[10px] font-bold leading-none">*</span>
                    )}
                    <span
                      className={`size-1.5 rounded-full ml-0.5 ${
                        hasErr
                          ? "bg-[#EB5757]"
                          : filled
                            ? "bg-[#27AE60]"
                            : "bg-[#BDBDBD]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Campos del tab activo — layout 2 columnas en pantallas medianas+ */}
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
                  value={currentData.title}
                  onChange={(e) => updateLocale(activeTab, { title: e.target.value })}
                  placeholder={t("library.create.titleLabel")}
                  maxLength={120}
                  className={`text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0 ${
                    currentErrors.title ? "border-[#EB5757]" : ""
                  }`}
                  disabled={isPending}
                />
                {currentErrors.title && (
                  <p className="text-[11px] text-[#EB5757]">{currentErrors.title}</p>
                )}
              </div>

              {/* Descripción */}
              <div className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#333333]">
                  {t("library.create.descriptionLabel")}
                </Label>
                <Textarea
                  value={currentData.description}
                  onChange={(e) => updateLocale(activeTab, { description: e.target.value })}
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
                {t("library.create.fileLabel")}
                {activeTab === "es" && <span className="text-[#EB5757] ml-0.5">*</span>}
              </Label>
              <PdfDropzone
                value={currentData.file}
                onChange={(file) => updateLocale(activeTab, { file })}
                labelText={t("library.create.dropzoneText")}
                hintText={t("library.create.dropzoneHint")}
                error={currentErrors.file}
                disabled={isPending}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="-mx-3 -mb-3 sm:-mx-4 sm:-mb-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#E0E0E0] bg-[#F8F9FA] px-3 sm:px-4 py-3 rounded-b-xl">
            {savingLocale && (
              <span className="w-full sm:w-auto sm:mr-auto flex items-center gap-1.5 text-[12px] text-[#828282]">
                <Loader2 className="size-3.5 animate-spin" />
                {t("library.create.savingExtra", { locale: savingLocale })}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              disabled={isPending}
              className="text-[13px] text-[#828282]"
            >
              {t("library.create.cancel")}
            </Button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#BDE5D3] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending && <Loader2 className="size-3.5 animate-spin" />}
              {isPending ? t("library.create.submitting") : t("library.create.submit")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
