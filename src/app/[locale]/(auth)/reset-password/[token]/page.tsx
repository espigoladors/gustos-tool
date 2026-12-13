import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LoginLayout } from "@/components/auth/LoginLayout";
import { getResetTokenInfo } from "@/app/actions/password-reset";
import { ResetPasswordForm } from "./ResetPasswordForm";

type Props = {
  params: Promise<{ locale: string; token: string }>;
};

export default async function ResetPasswordPage({ params }: Props) {
  const { token } = await params;
  const t = await getTranslations("password_reset");

  const result = await getResetTokenInfo(token);

  if (!result.valid) {
    return (
      <LoginLayout
        formTitle={t("invalid_token_title")}
        formSubtitle={t("invalid_token_body")}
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
      formTitle={t("set_title")}
      formSubtitle={t("set_subtitle")}
    >
      <ResetPasswordForm
        token={token}
        fullName={result.info.full_name}
        email={result.info.email}
      />
    </LoginLayout>
  );
}
