"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Mail, Pencil, Trash2, UserPlus } from "lucide-react";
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
import { deleteUser } from "@/app/actions/users";
import { resendInvitation } from "@/app/actions/invitations";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { UserDialog, type UserDialogMode } from "./user-dialog";
import type { School } from "@/types";

export type UserWithEmail = {
  id: string;
  full_name: string | null;
  email: string;
  school_id: string | null;
  school_name: string | null;
  created_at: string;
};

export type PendingInvitation = {
  id: string;
  email: string;
  full_name: string;
  school_id: string | null;
  school_name: string | null;
  expires_at: string;
  created_at: string;
};

interface UsersTableProps {
  users: UserWithEmail[];
  schools: School[];
  pending?: PendingInvitation[];
}

export function UsersTable({ users, schools, pending = [] }: UsersTableProps) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<UserDialogMode>({ type: "create" });

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserWithEmail | null>(null);

  function openCreate() {
    setDialogMode({ type: "create" });
    setDialogOpen(true);
  }

  function openEdit(user: UserWithEmail) {
    setDialogMode({
      type: "edit",
      userId: user.id,
      fullName: user.full_name ?? "",
      schoolId: user.school_id ?? "",
      email: user.email,
    });
    setDialogOpen(true);
  }

  function confirmDelete(user: UserWithEmail) {
    setUserToDelete(user);
    setDeleteDialogOpen(true);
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
    if (!userToDelete) return;
    startTransition(async () => {
      const result = await deleteUser(userToDelete.id);
      if (result.success) {
        toast.success(t("user_deleted"));
      } else {
        toast.error(result.error);
      }
      setDeleteDialogOpen(false);
      setUserToDelete(null);
    });
  }

  return (
    <>
      {/* Botón nuevo usuario */}
      <div className="flex justify-end">
        <Button variant="secondary" onClick={openCreate}>
          <UserPlus className="size-4" />
          {t("new_user")}
        </Button>
      </div>

      {/* Tabla */}
      <div className="rounded-xl border border-[#E0E0E0] bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#F8F9FA] hover:bg-[#F8F9FA] border-b-[1.5px] border-[#E0E0E0]">
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">
                {tc("name")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 hidden sm:table-cell">
                {t("user_email")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 hidden sm:table-cell">
                {t("school_name")}
              </TableHead>
              <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-right hidden md:table-cell">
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
                <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] hidden sm:table-cell">
                  {p.email}
                </TableCell>
                <TableCell className="px-4 py-[14px] hidden sm:table-cell">
                  {p.school_name ? (
                    <StatusBadge variant="tag">{p.school_name}</StatusBadge>
                  ) : (
                    <span className="text-[#BDBDBD]">—</span>
                  )}
                </TableCell>
                <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] text-right hidden md:table-cell">
                  {new Date(p.created_at).toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell className="px-4 py-[14px]">
                  <div className="flex items-center justify-end">
                    <button
                      onClick={() => handleResend(p.id)}
                      disabled={isPending}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] font-medium text-[#365B73] hover:bg-[#EEF4F7] hover:text-[#1C2F3C] transition-colors duration-150 disabled:opacity-50"
                      title={t("resend_invitation")}
                    >
                      <Mail className="size-4 shrink-0" />
                      <span className="hidden sm:inline">{t("resend_invitation")}</span>
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {users.length === 0 && pending.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-[13px] text-[#828282] py-10"
                >
                  {tc("no_results")}
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => {
                const createdAt = new Date(user.created_at).toLocaleDateString("es-ES", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                });

                return (
                  <TableRow
                    key={user.id}
                    className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] transition-colors duration-150"
                  >
                    <TableCell className="text-[13px] font-medium text-[#1C2F3C] px-4 py-[14px]">
                      {user.full_name ?? (
                        <span className="text-[#BDBDBD] italic">Sin nombre</span>
                      )}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] hidden sm:table-cell">
                      {user.email}
                    </TableCell>
                    <TableCell className="px-4 py-[14px] hidden sm:table-cell">
                      {user.school_name ? (
                        <StatusBadge variant="tag">{user.school_name}</StatusBadge>
                      ) : (
                        <span className="text-[#BDBDBD]">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#828282] px-4 py-[14px] text-right hidden md:table-cell">
                      {createdAt}
                    </TableCell>
                    <TableCell className="px-4 py-[14px]">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(user)}
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] font-medium text-[#4F4F4F] hover:bg-[#F0F0F0] hover:text-[#1C2F3C] transition-colors duration-150"
                          title={tc("edit")}
                        >
                          <Pencil className="size-4 shrink-0" />
                          <span className="hidden sm:inline">{tc("edit")}</span>
                        </button>
                        <button
                          onClick={() => confirmDelete(user)}
                          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[12px] font-medium text-[#EB5757] hover:bg-[#FEF2F2] transition-colors duration-150"
                          title={tc("delete")}
                        >
                          <Trash2 className="size-4 shrink-0" />
                          <span className="hidden sm:inline">{tc("delete")}</span>
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog crear/editar */}
      <UserDialog
        open={dialogOpen}
        mode={dialogMode}
        schools={schools}
        onClose={() => setDialogOpen(false)}
      />

      {/* AlertDialog eliminar */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
              {tc("delete")} {userToDelete?.full_name ?? userToDelete?.email}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-[#828282]">
              {t("delete_user_confirm")}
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
    </>
  );
}
