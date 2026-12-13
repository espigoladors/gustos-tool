"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { resetPassword } from "@/app/actions/password-reset";
import { isPasswordStrong } from "@/lib/validation/password";
import { PasswordFields } from "@/components/auth/PasswordFields";
import { Button } from "@/components/ui/button";

interface ResetPasswordFormProps {
  token: string;
  fullName: string;
  email: string;
}

export function ResetPasswordForm({
  token,
  fullName,
  email,
}: ResetPasswordFormProps) {
  const t = useTranslations("password_reset");
  const tOn = useTranslations("onboarding");
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const canSubmit =
    isPasswordStrong(password) && password === confirm && !loading;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;
    setLoading(true);

    const result = await resetPassword({
      token,
      password,
      password_confirm: confirm,
    });

    if (!result.success) {
      setError(result.error || tOn("generic_error"));
      setLoading(false);
      return;
    }

    // Autologin
    const supabase = createClient();
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: result.data.email,
      password: result.data.password,
    });

    if (signInErr) {
      router.push("/login");
      return;
    }

    // Determinar destino consultando el rol
    const { data: session } = await supabase.auth.getUser();
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user?.id ?? "")
      .single();

    router.push(profile?.role === "superadmin" ? "/admin" : "/dashboard");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {fullName && (
        <p className="text-[14px] text-[#333333] leading-relaxed">
          {t("greeting_with_name", { name: fullName })}
        </p>
      )}

      {email && (
        <p className="text-[12px] text-[#828282]">{email}</p>
      )}

      <PasswordFields
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
        disabled={loading}
      />

      {error && (
        <p className="text-sm text-[#EB5757]" role="alert">
          {error}
        </p>
      )}

      <Button type="submit" disabled={loading} className="w-full" size="lg">{loading ? t("submitting") : t("submit")}</Button>
    </form>
  );
}
