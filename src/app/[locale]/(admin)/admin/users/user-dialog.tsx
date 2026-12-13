"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inviteUser, updateUserProfile } from "@/app/actions/users";
import type { School } from "@/types";

export type UserDialogMode =
  | { type: "create" }
  | { type: "edit"; userId: string; fullName: string; schoolId: string; email: string };

interface UserDialogProps {
  open: boolean;
  mode: UserDialogMode;
  schools: School[];
  onClose: () => void;
}

export function UserDialog({ open, mode, schools, onClose }: UserDialogProps) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();

  const isEdit = mode.type === "edit";

  const [fullName, setFullName] = useState(isEdit ? mode.fullName : "");
  const [email, setEmail] = useState(isEdit ? mode.email : "");
  const [schoolId, setSchoolId] = useState<string>(isEdit ? mode.schoolId : "");

  function handleClose() {
    if (!isPending) onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      if (isEdit) {
        const result = await updateUserProfile({
          id: mode.userId,
          full_name: fullName,
          school_id: schoolId,
        });
        if (result.success) {
          toast.success(t("user_updated"));
          onClose();
        } else {
          toast.error(result.error);
        }
      } else {
        const result = await inviteUser({ email, full_name: fullName, school_id: schoolId });
        if (result.success) {
          toast.success(t("user_invited"));
          onClose();
        } else {
          toast.error(result.error);
        }
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
            {isEdit ? t("edit_user") : t("new_user")}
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
              placeholder="María García"
              required
              className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
            />
          </div>

          {/* Email — solo editable en modo crear */}
          <div className="space-y-1.5">
            <Label className="text-[13px] font-medium text-[#1C2F3C]">
              {t("user_email")}
            </Label>
            {isEdit ? (
              <p className="text-[13px] text-[#828282] px-3 py-2 rounded-lg border border-[#E0E0E0] bg-[#F8F9FA]">
                {mode.email}
              </p>
            ) : (
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@escuela.es"
                required
                className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
              />
            )}
          </div>

          {/* Escuela */}
          <div className="space-y-1.5">
            <Label className="text-[13px] font-medium text-[#1C2F3C]">
              {t("school_name")}
            </Label>
            <Select value={schoolId} onValueChange={(v) => setSchoolId(v ?? "")} required>
              <SelectTrigger className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2]">
                <SelectValue placeholder={t("user_select_school")} />
              </SelectTrigger>
              <SelectContent>
                {schools.map((s) => (
                  <SelectItem key={s.id} value={s.id} className="text-[13px]">
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              disabled={isPending}
            >
              {tc("cancel")}
            </Button>
            <Button
              type="submit"
              variant="secondary"
              disabled={isPending || !fullName || !schoolId || (!isEdit && !email)}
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
  );
}
