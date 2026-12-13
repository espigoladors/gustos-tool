"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { User, Lock, Globe, CheckCircle2, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  updateProfileName,
  updatePassword,
  updateLanguage,
} from "@/app/actions/settings";

const LOCALES = [
  { value: "es", label: "Español" },
  { value: "ca", label: "Català" },
  { value: "eu", label: "Euskara" },
  { value: "en", label: "English" },
] as const;

type Locale = (typeof LOCALES)[number]["value"];

type Props = {
  initialName: string;
  email: string;
  role: string;
  currentLocale: Locale;
};

type Status = "idle" | "saving" | "success" | "error";

function StatusMessage({
  status,
  error,
  successMsg,
}: {
  status: Status;
  error?: string;
  successMsg: string;
}) {
  if (status === "success") {
    return (
      <p className="flex items-center gap-1.5 text-sm text-gustos-success">
        <CheckCircle2 className="size-4" />
        {successMsg}
      </p>
    );
  }
  if (status === "error") {
    return (
      <p className="flex items-center gap-1.5 text-sm text-destructive">
        <AlertCircle className="size-4" />
        {error}
      </p>
    );
  }
  return null;
}

export function SettingsClient({
  initialName,
  email,
  role,
  currentLocale,
}: Props) {
  const t = useTranslations("settings");
  const tNav = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();

  // Profile form
  const [fullName, setFullName] = useState(initialName);
  const [nameStatus, setNameStatus] = useState<Status>("idle");
  const [nameError, setNameError] = useState("");

  // Password form
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwStatus, setPwStatus] = useState<Status>("idle");
  const [pwError, setPwError] = useState("");

  // Language
  const [locale, setLocale] = useState<Locale>(currentLocale);
  const [langStatus, setLangStatus] = useState<Status>("idle");
  const [langError, setLangError] = useState("");

  async function handleSaveName() {
    if (!fullName.trim()) return;
    setNameStatus("saving");
    const result = await updateProfileName(fullName);
    if (result.error) {
      setNameError(result.error);
      setNameStatus("error");
    } else {
      setNameStatus("success");
      setTimeout(() => setNameStatus("idle"), 3000);
    }
  }

  async function handleSavePassword() {
    if (newPassword.length < 8) {
      setPwError(t("password_min"));
      setPwStatus("error");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError(t("password_mismatch"));
      setPwStatus("error");
      return;
    }
    setPwStatus("saving");
    const result = await updatePassword(newPassword);
    if (result.error) {
      setPwError(result.error);
      setPwStatus("error");
    } else {
      setPwStatus("success");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwStatus("idle"), 3000);
    }
  }

  async function handleLanguageChange(value: string | null) {
    if (!value || value === locale) return;
    const newLocale = value as Locale;
    setLocale(newLocale);
    setLangStatus("saving");

    const result = await updateLanguage(newLocale);
    if (result.error) {
      setLangError(result.error);
      setLangStatus("error");
      setLocale(currentLocale); // revert
    } else {
      setLangStatus("success");
      setTimeout(() => setLangStatus("idle"), 2000);
      // Navigate to same page with new locale
      router.replace(pathname, { locale: newLocale });
    }
  }

  const roleLabel = role === "superadmin" ? "Superadmin" : t("role_school");
  const localeName = LOCALES.find((l) => l.value === locale)?.label ?? locale;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
      {/* Columna izquierda: Perfil + Idioma */}
      <div className="space-y-6">
        {/* Profile section */}
        <section className="rounded-xl border border-border bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-border px-5 py-4">
            <User className="size-5 text-gustos-primary" />
            <h2 className="font-semibold text-foreground">{tNav("profile")}</h2>
          </div>
          <div className="px-5 py-5 space-y-5">
            {/* Read-only: email */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t("email")}</Label>
              <p className="text-sm font-medium text-foreground">{email}</p>
            </div>

            {/* Read-only: role */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{t("role")}</Label>
              <p className="text-sm font-medium text-foreground">{roleLabel}</p>
            </div>

            {/* Editable: name */}
            <div className="space-y-2">
              <Label htmlFor="full_name">{t("full_name")}</Label>
              <div className="flex gap-3">
                <Input
                  id="full_name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setNameStatus("idle");
                  }}
                  placeholder={t("full_name_placeholder")}
                  className="flex-1"
                />
                <Button
                  onClick={handleSaveName}
                  disabled={nameStatus === "saving" || !fullName.trim()}
                  className="shrink-0 bg-gustos-secondary text-gustos-primary hover:bg-gustos-secondary/80 font-semibold"
                >
                  {nameStatus === "saving" ? t("saving") : t("save")}
                </Button>
              </div>
              <StatusMessage
                status={nameStatus}
                error={nameError}
                successMsg={t("saved_name")}
              />
            </div>
          </div>
        </section>

        {/* Language section */}
        <section className="rounded-xl border border-border bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-border px-5 py-4">
            <Globe className="size-5 text-gustos-primary" />
            <h2 className="font-semibold text-foreground">{tNav("language")}</h2>
          </div>
          <div className="px-5 py-5 space-y-3">
            <p className="text-sm text-muted-foreground">{t("language_hint")}</p>
            <div className="flex items-center gap-4">
              <Select value={locale} onValueChange={handleLanguageChange}>
                <SelectTrigger className="w-[180px] border-[#E0E0E0]">
                  <span className="flex flex-1 text-left">{localeName}</span>
                </SelectTrigger>
                <SelectContent>
                  {LOCALES.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <StatusMessage
                status={langStatus}
                error={langError}
                successMsg={t("saved_language")}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Columna derecha: Contraseña */}
      <div className="space-y-6">
        {/* Password section */}
        <section className="rounded-xl border border-border bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-border px-5 py-4">
            <Lock className="size-5 text-gustos-primary" />
            <h2 className="font-semibold text-foreground">{t("password_section")}</h2>
          </div>
          <div className="px-5 py-5 space-y-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new_password">{t("new_password")}</Label>
                <Input
                  id="new_password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPwStatus("idle");
                  }}
                  placeholder="••••••••"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm_password">{t("confirm_password")}</Label>
                <Input
                  id="confirm_password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPwStatus("idle");
                  }}
                  placeholder="••••••••"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{t("password_min")}</p>
            <div className="flex items-center gap-4">
              <Button
                onClick={handleSavePassword}
                disabled={pwStatus === "saving" || !newPassword}
                className="bg-gustos-secondary text-gustos-primary hover:bg-gustos-secondary/80 font-semibold"
              >
                {pwStatus === "saving" ? t("saving") : t("change_password")}
              </Button>
              <StatusMessage
                status={pwStatus}
                error={pwError}
                successMsg={t("saved_password")}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
