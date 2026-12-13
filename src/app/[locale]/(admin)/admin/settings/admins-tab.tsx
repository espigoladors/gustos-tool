"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Mail, MoreHorizontal, Pencil, Trash2, UserPlus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { inviteAdmin, updateAdminProfile, deleteAdmin } from "@/app/actions/users";
import { resendInvitation } from "@/app/actions/invitations";

export type AdminUser = {
  id: string;
  full_name: string | null;
  email: string;
  created_at: string;
};

type DialogMode =
  | { type: "create" }
  | { type: "edit"; adminId: string; fullName: string; email: string };

export type PendingAdminInvitation = {
  id: string;
  email: string;
  full_name: string;
  expires_at: string;
  created_at: string;
};

interface AdminsTabProps {
  admins: AdminUser[];
  pending?: PendingAdminInvitation[];
}

export function AdminsTab({ admins, pending = [] }: AdminsTabProps) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<DialogMode>({ type: "create" });
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  // Delete confirm state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState<AdminUser | null>(null);

  const isEdit = dialogMode.type === "edit";

  function openCreate() {
    setFullName("");
    setEmail("");
    setDialogMode({ type: "create" });
    setDialogOpen(true);
  }

  function openEdit(admin: AdminUser) {
    setFullName(admin.full_name ?? "");
    setEmail(admin.email);
    setDialogMode({ type: "edit", adminId: admin.id, fullName: admin.full_name ?? "", email: admin.email });
    setDialogOpen(true);
  }

  function confirmDelete(admin: AdminUser) {
    setAdminToDelete(admin);
    setDeleteOpen(true);
  }

  function handleDialogClose() {
    if (!isPending) setDialogOpen(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      if (isEdit && dialogMode.type === "edit") {
        const result = await updateAdminProfile({ id: dialogMode.adminId, full_name: fullName });
        if (result.success) {
          toast.success(t("admin_updated"));
          setDialogOpen(false);
        } else {
          toast.error(result.error);
        }
      } else {
        const result = await inviteAdmin({ email, full_name: fullName });
        if (result.success) {
          toast.success(t("admin_invited"));
          setDialogOpen(false);
        } else {
          toast.error(result.error);
        }
      }
    });
  }

  function handleResend(invitationId: string) {
    startTransition(async () => {
      const result = await resendInvitation(invitationId);
      if (result.success) {
        toast.success(t("invitation_resent"));
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleDelete() {
    if (!adminToDelete) return;
    startTransition(async () => {
      const result = await deleteAdmin(adminToDelete.id);
      if (result.success) {
        toast.success(t("admin_deleted"));
      } else {
        toast.error(result.error);
      }
      setDeleteOpen(false);
      setAdminToDelete(null);
    });
  }

  return (
    <div className="space-y-5">
      {/* Header con botón */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[13px] text-[#828282]">
            {admins.length === 1
              ? "1 administrador"
              : `${admins.length} administradores`}
          </p>
        </div>
        <Button variant="secondary" onClick={openCreate}>
          <UserPlus className="size-4" />
          {t("new_admin")}
        </Button>
      </div>

      {/* Tabla */}
      <div className="rounded-xl border border-[#E0E0E0] bg-white overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#F8F9FA] hover:bg-[#F8F9FA] border-b-[1.5px] border-[#E0E0E0]">
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">
                {tc("name")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">
                {t("user_email")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-right">
                {tc("date")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-right">
                {tc("actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pending.map((p) => (
              <TableRow
                key={`pending-${p.id}`}
                className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] bg-[#FFF9E6]/40 transition-colors duration-150"
              >
                <TableCell className="text-[13px] font-medium text-[#1C2F3C] px-4 py-[14px]">
                  <div className="flex items-center gap-2">
                    {p.full_name}
                    <StatusBadge variant="pending">{t("pending_invitation")}</StatusBadge>
                  </div>
                </TableCell>
                <TableCell className="text-[13px] text-[#828282] px-4 py-[14px]">
                  {p.email}
                </TableCell>
                <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] text-right">
                  {new Date(p.created_at).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell className="px-4 py-[14px] text-right">
                  <button
                    onClick={() => handleResend(p.id)}
                    disabled={isPending}
                    className="table-text-btn"
                  >
                    <Mail className="size-3.5" />
                    {t("resend_invitation")}
                  </button>
                </TableCell>
              </TableRow>
            ))}
            {admins.length === 0 && pending.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="text-center text-[13px] text-[#828282] py-10"
                >
                  {tc("no_results")}
                </TableCell>
              </TableRow>
            ) : (
              admins.map((admin) => {
                const createdAt = new Date(admin.created_at).toLocaleDateString("es-ES", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                });

                return (
                  <TableRow
                    key={admin.id}
                    className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] transition-colors duration-150"
                  >
                    <TableCell className="text-[13px] font-medium text-[#1C2F3C] px-4 py-[14px]">
                      <div className="flex items-center gap-2.5">
                        {/* Avatar con iniciales */}
                        <span className="size-7 rounded-full bg-[#1C2F3C] flex items-center justify-center text-[#8CD1B2] text-[11px] font-medium shrink-0">
                          {(admin.full_name ?? admin.email)
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()
                            .slice(0, 2)}
                        </span>
                        {admin.full_name ?? (
                          <span className="text-[#BDBDBD] italic">Sin nombre</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px] text-[#828282] px-4 py-[14px]">
                      {admin.email}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] text-right">
                      {createdAt}
                    </TableCell>
                    <TableCell className="px-4 py-[14px] text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<button className="table-icon-btn" />}
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => openEdit(admin)}
                            className="flex items-center gap-2 text-[13px] cursor-pointer"
                          >
                            <Pencil className="size-4" />
                            {tc("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => confirmDelete(admin)}
                            variant="destructive"
                            className="flex items-center gap-2 text-[13px] cursor-pointer"
                          >
                            <Trash2 className="size-4" />
                            {tc("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog crear / editar */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
              {isEdit ? t("edit_admin") : t("new_admin")}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {/* Nombre */}
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#1C2F3C]">
                {tc("name")}
              </Label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Admin GUSTOS"
                required
                className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
              />
            </div>

            {/* Email — solo en crear, read-only en editar */}
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#1C2F3C]">
                {t("user_email")}
              </Label>
              {isEdit ? (
                <p className="text-[13px] text-[#828282] px-3 py-2 rounded-lg border border-[#E0E0E0] bg-[#F8F9FA]">
                  {email}
                </p>
              ) : (
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@organización.es"
                  required
                  className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
                />
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={handleDialogClose}
                disabled={isPending}
              >
                {tc("cancel")}
              </Button>
              <Button
                type="submit"
                variant="secondary"
                disabled={isPending || !fullName || (!isEdit && !email)}
              >
                {isPending
                  ? tc("loading")
                  : isEdit
                    ? tc("save")
                    : t("invite_user")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AlertDialog eliminar */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
              {tc("delete")} {adminToDelete?.full_name ?? adminToDelete?.email}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-[#828282]">
              {t("delete_admin_confirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-[13px]">
              {tc("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isPending}
              className="bg-[#EB5757] hover:bg-[#EB5757]/90 text-white text-[13px] font-semibold"
            >
              {isPending ? tc("loading") : tc("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
