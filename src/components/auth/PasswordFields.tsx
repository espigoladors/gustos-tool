"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PasswordStrength } from "./PasswordStrength";

interface PasswordFieldsProps {
  password: string;
  confirm: string;
  onPasswordChange: (v: string) => void;
  onConfirmChange: (v: string) => void;
  disabled?: boolean;
  showMismatch?: boolean;
}

export function PasswordFields({
  password,
  confirm,
  onPasswordChange,
  onConfirmChange,
  disabled,
  showMismatch = true,
}: PasswordFieldsProps) {
  const t = useTranslations("onboarding");
  const tAuth = useTranslations("auth");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const mismatch =
    showMismatch && confirm.length > 0 && password !== confirm;

  const inputClass =
    "pr-10 border-[0.5px] border-[#E0E0E0] rounded-lg px-[14px] py-[10px] text-sm focus-visible:border-[1.5px] focus-visible:border-[#8CD1B2] focus-visible:ring-0 focus-visible:ring-offset-0";

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-[13px] font-medium text-[#333333]"
        >
          {t("password_label")}
        </label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            disabled={disabled}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#BDBDBD] hover:text-[#828282] transition-colors duration-150"
            tabIndex={-1}
            aria-label={
              showPassword ? tAuth("hide_password") : tAuth("show_password")
            }
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        <PasswordStrength value={password} />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password_confirm"
          className="block text-[13px] font-medium text-[#333333]"
        >
          {t("password_confirm_label")}
        </label>
        <div className="relative">
          <Input
            id="password_confirm"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => onConfirmChange(e.target.value)}
            disabled={disabled}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#BDBDBD] hover:text-[#828282] transition-colors duration-150"
            tabIndex={-1}
            aria-label={
              showConfirm ? tAuth("hide_password") : tAuth("show_password")
            }
          >
            {showConfirm ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        {mismatch && (
          <p className="text-[12px] text-[#EB5757]" role="alert">
            {t("passwords_mismatch")}
          </p>
        )}
      </div>
    </div>
  );
}
