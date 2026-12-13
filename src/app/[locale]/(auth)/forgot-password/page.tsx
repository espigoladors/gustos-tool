"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LoginLayout } from "@/components/auth/LoginLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { requestPasswordReset } from "@/app/actions/password-reset";

export default function ForgotPasswordPage() {
  const t = useTranslations("password_reset");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    await requestPasswordReset({ email, locale });
    setLoading(false);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <LoginLayout
        formTitle={t("request_success_title")}
        formSubtitle={t("request_success_body")}
      >
        <Link
          href="/login"
          className="inline-block text-[13px] text-[#8CD1B2] hover:underline"
        >
          {t("back_to_login")}
        </Link>
      </LoginLayout>
    );
  }

  return (
    <LoginLayout
      formTitle={t("request_title")}
      formSubtitle={t("request_subtitle")}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-[13px] font-medium text-[#333333]"
          >
            {t("email_label")}
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            className="border-[0.5px] border-[#E0E0E0] rounded-lg px-[14px] py-[10px] text-sm focus-visible:border-[1.5px] focus-visible:border-[#8CD1B2] focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>

        <Button type="submit" disabled={loading} className="w-full" size="lg">{loading ? t("request_sending") : t("request_cta")}</Button>

        <div className="border-t border-[#E0E0E0]" />

        <p className="text-center">
          <Link
            href="/login"
            className="text-[13px] text-[#8CD1B2] hover:underline"
          >
            {t("back_to_login")}
          </Link>
        </p>

        <p className="text-center text-[12px] text-[#828282]">
          {tAuth("login_form_title")}
        </p>
      </form>
    </LoginLayout>
  );
}
