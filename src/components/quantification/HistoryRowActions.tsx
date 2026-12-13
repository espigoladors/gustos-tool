"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";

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
import { Button } from "@/components/ui/button";
import { deleteDailyRecord } from "@/app/actions/quantification";

export interface HistoryRowRecord {
  id: string;
  record_date: string;
  shift_name: string | null;
  total_diners: number;
  status: "draft" | "completed" | string;
}

interface Props {
  record: HistoryRowRecord;
}

export function HistoryRowActions({ record }: Props) {
  const t = useTranslations("quantification");
  const tc = useTranslations("common");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [deleteOpen, setDeleteOpen] = useState(false);

  function handleDeleteOpenChange(open: boolean) {
    if (isPending) return;
    setDeleteOpen(open);
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteDailyRecord(record.id);
      if (result.success) {
        toast.success(t("delete_success"));
        setDeleteOpen(false);
        router.refresh();
      } else {
        toast.error(result.error ?? tc("close"));
      }
    });
  }

  return (
    <div className="flex items-center justify-center gap-1">
      <Link href={`/quantification/${record.id}`}>
        <Button
          variant="ghost"
          size="sm"
          className="text-gustos-primary hover:text-gustos-blue-light"
          aria-label={t("view_record")}
        >
          <Eye className="size-4" />
        </Button>
      </Link>

      <Link href={`/quantification/${record.id}/edit`}>
        <Button
          variant="ghost"
          size="sm"
          className="text-gustos-primary hover:text-gustos-blue-light"
          aria-label={t("edit_record")}
        >
          <Pencil className="size-4" />
        </Button>
      </Link>

      <Button
        variant="ghost"
        size="sm"
        className="text-gustos-error hover:text-gustos-error/80"
        onClick={() => setDeleteOpen(true)}
        aria-label={t("delete_record")}
      >
        <Trash2 className="size-4" />
      </Button>

      <AlertDialog open={deleteOpen} onOpenChange={handleDeleteOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete_record")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("confirm_delete")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              {tc("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isPending}
              className="bg-gustos-error text-white hover:bg-gustos-error/90"
            >
              {isPending ? tc("loading") : tc("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
