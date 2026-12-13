"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, CheckCheck } from "lucide-react";
import {
  upsertPeriodTemplate,
  deletePeriodTemplate,
  applyTemplatesToAllSchools,
} from "@/app/actions/period-templates";
import { PERIOD_TYPES } from "@/constants/periods";
import type { PeriodTemplate, PeriodType } from "@/types";

const YEAR_RE = /^\d{4}-\d{4}$/;

export function PeriodTemplatesPanel({
  templates,
  schoolCount,
}: {
  templates: PeriodTemplate[];
  schoolCount: number;
}) {
  const t = useTranslations("admin");
  const td = useTranslations("dashboard");

  const byYear = new Map<string, PeriodTemplate[]>();
  for (const tpl of templates) {
    const arr = byYear.get(tpl.school_year) ?? [];
    arr.push(tpl);
    byYear.set(tpl.school_year, arr);
  }
  const years = Array.from(byYear.keys()).sort().reverse();

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <PeriodTemplateDialog />
      </div>

      {years.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4">
          {t("period_templates.empty")}
        </p>
      ) : (
        years.map((year) => (
          <section key={year} className="rounded-lg border">
            <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-3">
              <h2 className="font-semibold">
                {t("period_templates.course")} {year}
              </h2>
              <ApplyToAllButton schoolYear={year} schoolCount={schoolCount} />
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("periods.type")}</TableHead>
                  <TableHead>{t("periods.start_date")}</TableHead>
                  <TableHead>{t("periods.end_date")}</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {byYear.get(year)!.map((tpl) => (
                  <TableRow key={tpl.id}>
                    <TableCell>
                      <Badge variant="secondary">
                        {td(`period_${tpl.period_type}`)}
                      </Badge>
                    </TableCell>
                    <TableCell>{tpl.start_date}</TableCell>
                    <TableCell>{tpl.end_date}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <PeriodTemplateDialog template={tpl} />
                        <DeleteTemplateButton id={tpl.id} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        ))
      )}
    </div>
  );
}

/* ---------- Create/edit template dialog ---------- */

function PeriodTemplateDialog({ template }: { template?: PeriodTemplate }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const td = useTranslations("dashboard");
  const router = useRouter();
  const isEdit = Boolean(template);
  const [open, setOpen] = useState(false);
  const [schoolYear, setSchoolYear] = useState(template?.school_year ?? "");
  const [periodType, setPeriodType] = useState<PeriodType>(
    template?.period_type ?? "before"
  );
  const [startDate, setStartDate] = useState(template?.start_date ?? "");
  const [endDate, setEndDate] = useState(template?.end_date ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function resetForm() {
    setSchoolYear(template?.school_year ?? "");
    setPeriodType(template?.period_type ?? "before");
    setStartDate(template?.start_date ?? "");
    setEndDate(template?.end_date ?? "");
  }

  async function handleSave() {
    if (!YEAR_RE.test(schoolYear)) {
      toast.error(t("period_templates.year_invalid"));
      return;
    }
    if (!startDate || !endDate) {
      toast.error(tv("required"));
      return;
    }
    if (endDate < startDate) {
      toast.error(tv("period_end_before_start"));
      return;
    }
    setIsSubmitting(true);
    const result = await upsertPeriodTemplate({
      schoolYear,
      periodType,
      startDate,
      endDate,
    });
    setIsSubmitting(false);

    if (result.success) {
      toast.success(t("period_templates.created"));
      setOpen(false);
      router.refresh();
    } else {
      toast.error(result.error);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) resetForm();
      }}
    >
      <DialogTrigger
        render={
          isEdit ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("period_templates.edit")}
            />
          ) : (
            <Button size="sm" />
          )
        }
      >
        {isEdit ? (
          <Pencil className="size-4" />
        ) : (
          <>
            <Plus className="size-4 mr-1.5" />
            {t("period_templates.add")}
          </>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t("period_templates.edit") : t("period_templates.add")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="tpl_year">{t("period_templates.school_year")}</Label>
              <Input
                id="tpl_year"
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
                placeholder={t("period_templates.school_year_placeholder")}
                disabled={isEdit}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("periods.type")}</Label>
              <Select
                value={periodType}
                onValueChange={(val) => setPeriodType(val as PeriodType)}
                disabled={isEdit}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value) => (value ? td(`period_${value as PeriodType}`) : null)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PERIOD_TYPES.map((pt) => (
                    <SelectItem key={pt.id} value={pt.id}>
                      {td(`period_${pt.id}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="tpl_start">{t("periods.start_date")}</Label>
              <Input
                id="tpl_start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tpl_end">{t("periods.end_date")}</Label>
              <Input
                id="tpl_end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {tc("cancel")}
          </DialogClose>
          <Button
            onClick={handleSave}
            disabled={isSubmitting || !schoolYear || !startDate || !endDate}
          >
            {isSubmitting ? tc("loading") : tc("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Apply-to-all button ---------- */

function ApplyToAllButton({
  schoolYear,
  schoolCount,
}: {
  schoolYear: string;
  schoolCount: number;
}) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  async function handleApply() {
    setIsApplying(true);
    const result = await applyTemplatesToAllSchools(schoolYear);
    setIsApplying(false);
    setOpen(false);

    if (result.success) {
      toast.success(
        t("period_templates.applied_count", {
          created: result.data.created,
          schools: result.data.schools,
        })
      );
      router.refresh();
    } else {
      toast.error(result.error);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="outline" size="sm" />}>
        <CheckCheck className="size-4 mr-1.5" />
        {t("period_templates.apply_to_all")}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("period_templates.apply_to_all")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("period_templates.apply_confirm", { count: schoolCount })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={handleApply} disabled={isApplying}>
            {isApplying ? tc("loading") : t("period_templates.apply_to_all")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ---------- Delete template ---------- */

function DeleteTemplateButton({ id }: { id: string }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    const result = await deletePeriodTemplate(id);
    setIsDeleting(false);
    setOpen(false);

    if (result.success) {
      toast.success(t("period_templates.deleted"));
      router.refresh();
    } else {
      toast.error(result.error);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("period_templates.delete_title")}
          />
        }
      >
        <Trash2 className="size-4 text-destructive" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("period_templates.delete_title")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("period_templates.delete_confirm")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? tc("loading") : tc("delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
