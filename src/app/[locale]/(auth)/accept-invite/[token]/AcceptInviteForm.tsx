"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { acceptInvitation } from "@/app/actions/invitations";
import { isPasswordStrong } from "@/lib/validation/password";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PasswordFields } from "@/components/auth/PasswordFields";

interface AcceptInviteFormProps {
  token: string;
  email: string;
  fullName: string;
}

export function AcceptInviteForm({
  token,
  email,
  fullName,
}: AcceptInviteFormProps) {
  const t = useTranslations("onboarding");
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const canSubmit =
    isPasswordStrong(password) &&
    password === confirm &&
    acceptPrivacy &&
    acceptTerms &&
    !loading;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;
    setLoading(true);

    const result = await acceptInvitation({
      token,
      password,
      password_confirm: confirm,
      accept_privacy: true,
      accept_terms: true,
      marketing_opt_in: marketing,
    });

    if (!result.success) {
      setError(result.error || t("generic_error"));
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
      // Fallback: redirigir al login
      router.push("/login");
      return;
    }

    router.push(result.data.redirectTo);
  }

  const inputClass =
    "border-[0.5px] border-[#E0E0E0] rounded-lg px-[14px] py-[10px] text-sm bg-[#F8F9FA] text-[#828282]";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="text-[14px] text-[#333333]">
        {t("greeting_with_name", { name: fullName })}
      </p>

      <div className="space-y-1.5">
        <label className="block text-[13px] font-medium text-[#333333]">
          {t("name_label")}
        </label>
        <Input value={fullName} readOnly className={inputClass} />
      </div>

      <div className="space-y-1.5">
        <label className="block text-[13px] font-medium text-[#333333]">
          {t("email_label")}
        </label>
        <Input value={email} readOnly className={inputClass} />
      </div>

      <PasswordFields
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
        disabled={loading}
      />

      <div className="space-y-2.5 pt-2">
        <label className="flex items-start gap-2 text-[13px] text-[#333333] leading-relaxed cursor-pointer">
          <input
            type="checkbox"
            checked={acceptPrivacy}
            onChange={(e) => setAcceptPrivacy(e.target.checked)}
            disabled={loading}
            className="mt-0.5 size-4 rounded border-[#E0E0E0] accent-[#8CD1B2]"
          />
          <span>
            {t.rich("accept_privacy", {
              privacy: (chunks) => (
                <a
                  href="/privacy-policy"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#8CD1B2] hover:underline"
                >
                  {chunks}
                </a>
              ),
            })}
          </span>
        </label>

        <label className="flex items-start gap-2 text-[13px] text-[#333333] leading-relaxed cursor-pointer">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            disabled={loading}
            className="mt-0.5 size-4 rounded border-[#E0E0E0] accent-[#8CD1B2]"
          />
          <span>
            {t.rich("accept_terms", {
              terms: (chunks) => (
                <a
                  href="/terms"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#8CD1B2] hover:underline"
                >
                  {chunks}
                </a>
              ),
            })}
          </span>
        </label>

        <label className="flex items-start gap-2 text-[13px] text-[#333333] leading-relaxed cursor-pointer">
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            disabled={loading}
            className="mt-0.5 size-4 rounded border-[#E0E0E0] accent-[#8CD1B2]"
          />
          <span>{t("accept_marketing")}</span>
        </label>
      </div>

      <p className="text-[12px] text-[#828282] leading-relaxed">
        {t("rgpd_notice")}
      </p>

      {error && (
        <p className="text-sm text-[#EB5757]" role="alert">
          {error}
        </p>
      )}

      <Button type="submit" disabled={loading} className="w-full" size="lg">{loading ? t("submitting") : t("submit")}</Button>
    </form>
  );
}
