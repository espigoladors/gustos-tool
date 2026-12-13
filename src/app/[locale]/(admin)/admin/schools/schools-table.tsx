"use client";

import { useState, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, Pencil, UserPlus, Trash2 } from "lucide-react";
import type { School } from "@/types";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteSchool } from "@/app/actions/schools";
import { SchoolInterventionsDetailModal } from "@/components/admin/schools/SchoolInterventionsDetailModal";

interface SchoolsTableProps {
  schools: School[];
  interventionCounts?: Record<string, { total: number; active: number }>;
}

export function SchoolsTable({ schools, interventionCounts = {} }: SchoolsTableProps) {
  const t = useTranslations("admin");
  const tSchools = useTranslations("admin.schools");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [detailSchool, setDetailSchool] = useState<{ id: string; name: string } | null>(null);

  return (
    <>
    <div className="rounded-xl border border-[#E0E0E0] bg-white overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="bg-[#F8F9FA] hover:bg-[#F8F9FA] border-b-[1.5px] border-[#E0E0E0]">
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">
              {t("school_name")}
            </TableHead>
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 hidden sm:table-cell">
              {t("school_location")}
            </TableHead>
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 hidden md:table-cell">
              {t("school_kitchen_type")}
            </TableHead>
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-right hidden sm:table-cell">
              {tc("total")} comensales
            </TableHead>
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-right hidden md:table-cell">
              {tc("date")}
            </TableHead>
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-right hidden lg:table-cell">
              {tSchools("table.interventionsColumn")}
            </TableHead>
            <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-center">
              {tc("actions")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {schools.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={6}
                className="text-center text-[13px] text-[#828282] py-10"
              >
                {tc("no_results")}
              </TableCell>
            </TableRow>
          ) : (
            schools.map((school) => (
              <TableRow
                key={school.id}
                className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] transition-colors duration-150"
              >
                <TableCell className="text-[13px] font-medium text-[#1C2F3C] px-4 py-[14px]">
                  {school.name}
                </TableCell>
                <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] hidden sm:table-cell">
                  {school.location ?? "—"}
                </TableCell>
                <TableCell className="px-4 py-[14px] hidden md:table-cell">
                  {school.kitchen_type && (
                    <StatusBadge variant="tag">{school.kitchen_type === "in_situ"
                        ? t("kitchen_in_situ")
                        : t("kitchen_transported")}</StatusBadge>
                  )}
                </TableCell>
                <TableCell className="text-[13px] text-[#1C2F3C] px-4 py-[14px] text-right hidden sm:table-cell">
                  {school.default_student_diners + school.default_adult_diners}
                </TableCell>
                <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] text-right hidden md:table-cell">
                  {new Date(school.created_at).toLocaleDateString(locale)}
                </TableCell>
                <TableCell className="px-4 py-[14px] text-right hidden lg:table-cell">
                  {(() => {
                    const counts = interventionCounts[school.id];
                    const total = counts?.total ?? 0;
                    const active = counts?.active ?? 0;
                    return (
                      <div className="flex flex-col items-end gap-0.5">
                        <button
                          type="button"
                          disabled={total === 0}
                          onClick={() => total > 0 && setDetailSchool({ id: school.id, name: school.name })}
                          className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[12px] font-semibold transition-colors ${
                            total > 0
                              ? "bg-[#BDE5D3] text-[#1C2F3C] hover:bg-[#8CD1B2] cursor-pointer"
                              : "bg-[#E5E7EB] text-[#828282] cursor-default"
                          }`}
                        >
                          {total}
                        </button>
                        {total > 0 && (
                          <span className="text-[11px] text-[#828282]">
                            {tSchools("table.interventionsActiveSubtitle", { count: active })}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </TableCell>
                <TableCell className="px-2 py-[14px]">
                  <div className="flex items-center justify-center gap-0">
                    <Link
                      href={`/admin/schools/${school.id}`}
                      className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-[12px] font-medium text-[#4F4F4F] hover:bg-[#F0F0F0] hover:text-[#1C2F3C] transition-colors duration-150"
                      title={tc("view")}
                    >
                      <Eye className="size-4 shrink-0" />
                      <span className="hidden sm:inline">{tc("view")}</span>
                    </Link>
                    <Link
                      href={`/admin/schools/${school.id}`}
                      className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-[12px] font-medium text-[#4F4F4F] hover:bg-[#F0F0F0] hover:text-[#1C2F3C] transition-colors duration-150"
                      title={tc("edit")}
                    >
                      <Pencil className="size-4 shrink-0" />
                      <span className="hidden sm:inline">{tc("edit")}</span>
                    </Link>
                    <Link
                      href={`/admin/schools/${school.id}#invite`}
                      className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-[12px] font-medium text-[#365B73] hover:bg-[#EEF4F7] hover:text-[#1C2F3C] transition-colors duration-150"
                      title={t("invite_user")}
                    >
                      <UserPlus className="size-4 shrink-0" />
                      <span className="hidden md:inline">{t("invite_user")}</span>
                    </Link>
                    <DeleteSchoolDialog schoolId={school.id} schoolName={school.name} />
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>

    {detailSchool && (
      <SchoolInterventionsDetailModal
        schoolId={detailSchool.id}
        schoolName={detailSchool.name}
        open={!!detailSchool}
        onOpenChange={(o) => !o && setDetailSchool(null)}
      />
    )}
  </>
  );
}

// Borrado irreversible de una escuela con DOBLE confirmación:
//  · Pantalla 1: aviso + escribir el nombre exacto de la escuela.
//  · Pantalla 2: aviso final + escribir la palabra de confirmación ("Borrar").
// Solo entonces se llama a deleteSchool, que arrastra en cascada todos los datos
// + usuarios + Storage.
function DeleteSchoolDialog({
  schoolId,
  schoolName,
}: {
  schoolId: string;
  schoolName: string;
}) {
  const t = useTranslations("admin.schools.delete");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [dialogStep, setDialogStep] = useState<1 | 2>(1);
  const [confirmName, setConfirmName] = useState("");
  const [confirmWord, setConfirmWord] = useState("");
  const [isPending, startTransition] = useTransition();

  const requiredWord = t("confirmWord");
  const nameMatches = confirmName.trim() === schoolName.trim();
  const wordMatches =
    confirmWord.trim().toLowerCase() === requiredWord.trim().toLowerCase();

  function reset() {
    setDialogStep(1);
    setConfirmName("");
    setConfirmWord("");
  }

  function handleOpenChange(next: boolean) {
    if (isPending) return;
    setOpen(next);
    if (!next) reset();
  }

  function handleDelete() {
    if (!nameMatches || !wordMatches) return;
    startTransition(async () => {
      const res = await deleteSchool(schoolId);
      if (res.success) {
        toast.success(t("success"));
        setOpen(false);
        reset();
        router.refresh();
      } else {
        toast.error(res.error || t("error"));
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger
        render={
          <button
            type="button"
            title={t("action")}
            className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-[12px] font-medium text-gustos-error hover:bg-[#FDECEC] transition-colors duration-150"
          >
            <Trash2 className="size-4 shrink-0" />
            <span className="hidden md:inline">{t("action")}</span>
          </button>
        }
      />
      <AlertDialogContent className="sm:max-w-md">
        {dialogStep === 1 ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("title")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("warning", { name: schoolName })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-1.5 text-left">
              <label
                htmlFor={`confirm-delete-name-${schoolId}`}
                className="text-sm font-medium text-gustos-primary"
              >
                {t("confirmNameLabel")}
              </label>
              <Input
                id={`confirm-delete-name-${schoolId}`}
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={schoolName}
                autoComplete="off"
                disabled={isPending}
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>
                {tc("cancel")}
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={!nameMatches || isPending}
                onClick={() => setDialogStep(2)}
              >
                {t("continueButton")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("title")}</AlertDialogTitle>
              <AlertDialogDescription>{t("step2Warning")}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-1.5 text-left">
              <label
                htmlFor={`confirm-delete-word-${schoolId}`}
                className="text-sm font-medium text-gustos-primary"
              >
                {t("confirmWordLabel", { word: requiredWord })}
              </label>
              <Input
                id={`confirm-delete-word-${schoolId}`}
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder={requiredWord}
                autoComplete="off"
                disabled={isPending}
              />
            </div>
            <AlertDialogFooter>
              <Button
                variant="outline"
                disabled={isPending}
                onClick={() => setDialogStep(1)}
              >
                {t("back")}
              </Button>
              <AlertDialogAction
                variant="destructive"
                disabled={!nameMatches || !wordMatches || isPending}
                onClick={handleDelete}
              >
                {t("confirmButton")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
