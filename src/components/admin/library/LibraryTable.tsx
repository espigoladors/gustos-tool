"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Eye, Pencil, Trash2, Library, Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { LocaleBadge } from "./LocaleBadge";
import { EditDocumentModal } from "./EditDocumentModal";
import { PdfViewerModal } from "./PdfViewerModal";
import { deleteLibraryDocument } from "@/app/actions/library";
import { getTranslationForLocale } from "@/lib/library/locale-fallback";
import type { LibraryDocument, LibraryLocale } from "@/types";

const ALL_LOCALES: LibraryLocale[] = ["es", "ca", "eu", "en"];

interface LibraryTableProps {
  documents: LibraryDocument[];
  adminLocale: string;
  onCreateClick: () => void;
}

function formatDate(dateStr: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }).format(new Date(dateStr));
  } catch {
    return dateStr.slice(0, 10);
  }
}

export function LibraryTable({ documents, adminLocale, onCreateClick }: LibraryTableProps) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [, startTransition] = useTransition();

  const preferredLocale = (["es", "ca", "eu", "en"].includes(adminLocale)
    ? adminLocale
    : "es") as LibraryLocale;

  const [editDocId, setEditDocId] = useState<string | null>(null);
  const [viewDocId, setViewDocId] = useState<string | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<LibraryDocument | null>(null);

  function handleDelete() {
    if (!deleteDoc) return;
    const id = deleteDoc.id;
    setDeleteDoc(null);
    startTransition(async () => {
      const result = await deleteLibraryDocument(id);
      if (result.success) {
        toast.success(t("library.delete.successToast"));
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E0E0] bg-[#FAFAFA] py-16 px-8 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-[#BDE5D3]">
          <Library className="size-7 text-[#1C2F3C]" />
        </div>
        <h3 className="text-[16px] font-semibold text-[#1C2F3C]">
          {t("library.empty.title")}
        </h3>
        <p className="mt-1 text-[13px] text-[#828282]">{t("library.empty.subtitle")}</p>
        <button
          onClick={onCreateClick}
          className="mt-6 flex items-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#BDE5D3]"
        >
          <Plus className="size-4" />
          {t("library.empty.cta")}
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block rounded-xl border border-[#E0E0E0] bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#F8F9FA] hover:bg-[#F8F9FA] border-b-[1.5px] border-[#E0E0E0]">
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-[22%]">
                {t("library.table.title")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-[25%] hidden lg:table-cell">
                {t("library.table.description")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-[16%]">
                {t("library.table.translations")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-[16%]">
                {t("library.table.files")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-[12%] hidden lg:table-cell">
                {t("library.table.updatedAt")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-center w-[9%]">
                {t("library.table.actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => {
              const translation = getTranslationForLocale(doc, preferredLocale);
              const translationLocales = doc.translations.map((tr) => tr.locale);
              const fileLocales = doc.files.map((f) => f.locale);
              return (
                <TableRow
                  key={doc.id}
                  className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] transition-colors duration-150"
                >
                  <TableCell className="py-[14px] px-4">
                    <button
                      onClick={() => setViewDocId(doc.id)}
                      className="text-[13px] font-medium text-[#1C2F3C] hover:text-[#8CD1B2] transition-colors duration-150 text-left"
                    >
                      {translation.title}
                    </button>
                  </TableCell>
                  <TableCell className="py-[14px] px-4 hidden lg:table-cell">
                    {translation.description ? (
                      <span className="text-[13px] text-[#828282] line-clamp-2">
                        {translation.description}
                      </span>
                    ) : (
                      <span className="text-[13px] text-[#BDBDBD]">—</span>
                    )}
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <div className="flex flex-wrap gap-1">
                      {ALL_LOCALES.map((loc) => (
                        <LocaleBadge
                          key={loc}
                          locale={loc}
                          variant={translationLocales.includes(loc) ? "filled" : "outline"}
                        />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <div className="flex flex-wrap gap-1">
                      {ALL_LOCALES.map((loc) => (
                        <LocaleBadge
                          key={loc}
                          locale={loc}
                          variant={fileLocales.includes(loc) ? "filled" : "outline"}
                        />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="py-[14px] px-4 hidden lg:table-cell">
                    <span className="text-[12px] text-[#828282]">
                      {formatDate(doc.updated_at, adminLocale)}
                    </span>
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => setViewDocId(doc.id)}
                        title={t("library.viewer.downloadButton")}
                        className="rounded-lg p-1.5 text-[#BDBDBD] hover:bg-[#F0F0F0] hover:text-[#1C2F3C] transition-colors duration-150"
                      >
                        <Eye className="size-4" />
                      </button>
                      <button
                        onClick={() => setEditDocId(doc.id)}
                        title={t("library.edit.modalTitle")}
                        className="rounded-lg p-1.5 text-[#BDBDBD] hover:bg-[#F0F0F0] hover:text-[#1C2F3C] transition-colors duration-150"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        onClick={() => setDeleteDoc(doc)}
                        title={t("library.delete.title")}
                        className="rounded-lg p-1.5 text-[#BDBDBD] hover:bg-[#FFF0F0] hover:text-[#EB5757] transition-colors duration-150"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {documents.map((doc) => {
          const translation = getTranslationForLocale(doc, preferredLocale);
          const translationLocales = doc.translations.map((tr) => tr.locale);
          const fileLocales = doc.files.map((f) => f.locale);
          return (
            <div
              key={doc.id}
              className="rounded-xl border border-[#E0E0E0] bg-white p-4 space-y-3"
            >
              <button
                onClick={() => setViewDocId(doc.id)}
                className="text-[14px] font-semibold text-[#1C2F3C] hover:text-[#8CD1B2] transition-colors duration-150 text-left w-full"
              >
                {translation.title}
              </button>
              {translation.description && (
                <p className="text-[13px] text-[#828282] line-clamp-2">
                  {translation.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-[#828282]">
                <span className="font-medium">{t("library.table.translations")}:</span>
                <div className="flex gap-1">
                  {ALL_LOCALES.map((loc) => (
                    <LocaleBadge
                      key={loc}
                      locale={loc}
                      variant={translationLocales.includes(loc) ? "filled" : "outline"}
                    />
                  ))}
                </div>
                <span className="text-[#E0E0E0]">·</span>
                <span className="font-medium">PDF:</span>
                <div className="flex gap-1">
                  {ALL_LOCALES.map((loc) => (
                    <LocaleBadge
                      key={loc}
                      locale={loc}
                      variant={fileLocales.includes(loc) ? "filled" : "outline"}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[#F0F0F0]">
                <span className="text-[11px] text-[#BDBDBD]">
                  {formatDate(doc.updated_at, adminLocale)}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => setViewDocId(doc.id)}
                    className="rounded-lg p-1.5 text-[#BDBDBD] hover:text-[#1C2F3C] transition-colors"
                  >
                    <Eye className="size-4" />
                  </button>
                  <button
                    onClick={() => setEditDocId(doc.id)}
                    className="rounded-lg p-1.5 text-[#BDBDBD] hover:text-[#1C2F3C] transition-colors"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    onClick={() => setDeleteDoc(doc)}
                    className="rounded-lg p-1.5 text-[#BDBDBD] hover:text-[#EB5757] transition-colors"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modales */}
      {editDocId && (
        <EditDocumentModal
          documentId={editDocId}
          open={!!editDocId}
          onOpenChange={(open) => { if (!open) setEditDocId(null); }}
          onSuccess={() => router.refresh()}
        />
      )}

      {viewDocId && (
        <PdfViewerModal
          documentId={viewDocId}
          adminLocale={preferredLocale}
          open={!!viewDocId}
          onOpenChange={(open) => { if (!open) setViewDocId(null); }}
        />
      )}

      {/* Confirmación de eliminación */}
      <AlertDialog
        open={!!deleteDoc}
        onOpenChange={(open) => { if (!open) setDeleteDoc(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("library.delete.title")}</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">{t("library.delete.description")}</span>
              {deleteDoc && deleteDoc.files.length > 0 && (
                <div className="mt-3">
                  <span className="text-xs font-medium text-[#1C2F3C] block mb-1.5">
                    {t("library.delete.affectedLocales")}:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {deleteDoc.files.map((f) => (
                      <LocaleBadge key={f.locale} locale={f.locale} variant="filled" />
                    ))}
                  </div>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("library.delete.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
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
