"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
  DialogDescription,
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
import {
  UserPlus,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { SchoolForm } from "../school-form";
import { inviteSchoolUser } from "@/app/actions/schools";
import {
  createSchoolPeriod,
  updateSchoolPeriod,
  deleteSchoolPeriod,
} from "@/app/actions/periods";
import { PERIOD_TYPES } from "@/constants/periods";
import type { School, Profile, QuantificationPeriod, PeriodType } from "@/types";

interface SchoolDetailClientProps {
  school: School;
  users: Profile[];
  periods: QuantificationPeriod[];
}

export function SchoolDetailClient({
  school,
  users,
  periods,
}: SchoolDetailClientProps) {
  const t = useTranslations("admin");

  return (
    <div className="space-y-8">
      {/* Back button + title */}
      <div className="flex items-center gap-3">
        <Link href="/admin/schools">
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft className="size-4" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-foreground">{school.name}</h1>
      </div>

      {/* School data form */}
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold mb-4">{t("edit_school")}</h2>
        <SchoolForm school={school} />
      </section>

      <Separator />

      {/* Periods section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t("periods.title")}</h2>
          <PeriodFormDialog schoolId={school.id} />
        </div>
        <PeriodsTable periods={periods} schoolId={school.id} />
      </section>

      <Separator />

      {/* Users section */}
      <section className="space-y-4" id="invite">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t("users_title")}</h2>
          <InviteUserDialog schoolId={school.id} />
        </div>
        <UsersTable users={users} />
      </section>
    </div>
  );
}

/* ---------- Invite User Dialog ---------- */

function InviteUserDialog({ schoolId }: { schoolId: string }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleInvite() {
    setIsSubmitting(true);
    const result = await inviteSchoolUser({
      school_id: schoolId,
      email,
      full_name: fullName,
    });
    setIsSubmitting(false);

    if (result.success) {
      toast.success(t("invite_sent"));
      setEmail("");
      setFullName("");
    } else {
      toast.error(result.error);
    }
  }

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button size="sm" />
        }
      >
        <UserPlus className="size-4 mr-1.5" />
        {t("invite_user")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("invite_user")}</DialogTitle>
          <DialogDescription>
            {t("invite_email")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="invite_name">{tc("name")}</Label>
            <Input
              id="invite_name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nombre completo"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite_email">{t("invite_email")}</Label>
            <Input
              id="invite_email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
            />
          </div>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {tc("cancel")}
          </DialogClose>
          <Button
            onClick={handleInvite}
            disabled={isSubmitting || !email || !fullName}
          >
            {isSubmitting ? tc("loading") : tc("send")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Users Table ---------- */

function UsersTable({ users }: { users: Profile[] }) {
  const tc = useTranslations("common");

  if (users.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">{tc("no_results")}</p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc("name")}</TableHead>
            <TableHead>{tc("status")}</TableHead>
            <TableHead>{tc("date")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium">
                {user.full_name ?? "—"}
              </TableCell>
              <TableCell>
                <Badge variant={user.accepted_terms ? "default" : "secondary"}>
                  {user.accepted_terms ? tc("completed") : "Pendiente"}
                </Badge>
              </TableCell>
              <TableCell>
                {new Date(user.created_at).toLocaleDateString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/* ---------- Periods Table ---------- */

function PeriodsTable({
  periods,
  schoolId,
}: {
  periods: QuantificationPeriod[];
  schoolId: string;
}) {
  const t = useTranslations("admin");
  const td = useTranslations("dashboard");

  if (periods.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">{t("periods.empty")}</p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("periods.type")}</TableHead>
            <TableHead>{t("periods.start_date")}</TableHead>
            <TableHead>{t("periods.end_date")}</TableHead>
            <TableHead>{t("periods.course")}</TableHead>
            <TableHead>{t("periods.trimester")}</TableHead>
            <TableHead className="w-[1%]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {periods.map((p) => (
            <TableRow key={p.id}>
              <TableCell>
                <Badge variant="secondary">{td(`period_${p.period_type}`)}</Badge>
              </TableCell>
              <TableCell>{p.start_date}</TableCell>
              <TableCell>{p.end_date}</TableCell>
              <TableCell>{p.school_year ?? "—"}</TableCell>
              <TableCell>
                {p.trimester ? t(`periods.trimester_${p.trimester}`) : "—"}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <PeriodFormDialog schoolId={schoolId} period={p} />
                  <DeletePeriodDialog period={p} schoolId={schoolId} />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/* ---------- Period create/edit dialog ---------- */

function PeriodFormDialog({
  schoolId,
  period,
}: {
  schoolId: string;
  period?: QuantificationPeriod;
}) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const td = useTranslations("dashboard");
  const router = useRouter();
  const isEdit = Boolean(period);
  const [open, setOpen] = useState(false);
  const [periodType, setPeriodType] = useState<PeriodType>(
    period?.period_type ?? "before"
  );
  const [startDate, setStartDate] = useState(period?.start_date ?? "");
  const [endDate, setEndDate] = useState(period?.end_date ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function resetForm() {
    setPeriodType(period?.period_type ?? "before");
    setStartDate(period?.start_date ?? "");
    setEndDate(period?.end_date ?? "");
  }

  async function handleSave() {
    if (!startDate || !endDate) {
      toast.error(tv("required"));
      return;
    }
    if (endDate < startDate) {
      toast.error(tv("period_end_before_start"));
      return;
    }
    setIsSubmitting(true);
    const result =
      isEdit && period
        ? await updateSchoolPeriod({
            id: period.id,
            schoolId,
            periodType,
            startDate,
            endDate,
          })
        : await createSchoolPeriod({
            schoolId,
            periodType,
            startDate,
            endDate,
          });
    setIsSubmitting(false);

    if (result.success) {
      toast.success(isEdit ? t("periods.updated") : t("periods.created"));
      setOpen(false);
      if (!isEdit) resetForm();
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
            <Button variant="ghost" size="icon-sm" aria-label={t("periods.edit")} />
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
            {t("periods.add")}
          </>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t("periods.edit") : t("periods.add")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>{t("periods.type")}</Label>
            <Select
              value={periodType}
              onValueChange={(val) => setPeriodType(val as PeriodType)}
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="period_start">{t("periods.start_date")}</Label>
              <Input
                id="period_start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="period_end">{t("periods.end_date")}</Label>
              <Input
                id="period_end"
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
            disabled={isSubmitting || !startDate || !endDate}
          >
            {isSubmitting ? tc("loading") : tc("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Period delete confirmation ---------- */

function DeletePeriodDialog({
  period,
  schoolId,
}: {
  period: QuantificationPeriod;
  schoolId: string;
}) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    const result = await deleteSchoolPeriod(period.id, schoolId);
    setIsDeleting(false);
    setOpen(false);

    if (result.success) {
      toast.success(t("periods.deleted"));
      router.refresh();
    } else {
      toast.error(
        result.error === "has_records"
          ? t("periods.has_records_error")
          : result.error
      );
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label={t("periods.delete_title")} />
        }
      >
        <Trash2 className="size-4 text-destructive" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("periods.delete_title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("periods.delete_confirm")}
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
