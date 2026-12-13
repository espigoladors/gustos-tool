import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LoginLayout } from "@/components/auth/LoginLayout";
import { getInvitationByToken } from "@/app/actions/invitations";
import { AcceptInviteForm } from "./AcceptInviteForm";

type Props = {
  params: Promise<{ locale: string; token: string }>;
};

export default async function AcceptInvitePage({ params }: Props) {
  const { token } = await params;
  const t = await getTranslations("onboarding");

  const result = await getInvitationByToken(token);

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
          {t("go_to_login")}
        </Link>
      </LoginLayout>
    );
  }

  return (
    <LoginLayout
      formTitle={t("page_title")}
      formSubtitle={t("page_subtitle")}
    >
      <AcceptInviteForm
        token={token}
        email={result.invitation.email}
        fullName={result.invitation.full_name}
      />
    </LoginLayout>
  );
}
