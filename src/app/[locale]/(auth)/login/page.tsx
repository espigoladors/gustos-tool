import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { LoginLayout } from "@/components/auth/LoginLayout";
import { LoginForm } from "./LoginForm";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function LoginPage({ params }: Props) {
  const { locale } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role === "superadmin") {
      redirect({ href: "/admin", locale });
    } else {
      redirect({ href: "/dashboard", locale });
    }
  }

  const t = await getTranslations({ locale, namespace: "auth" });

  return (
    <LoginLayout
      bullets={[t("bullet_time"), t("bullet_impact"), t("bullet_compare")]}
      formTitle={t("login_form_title")}
      formSubtitle={t("school_login_subtitle")}
    >
      <LoginForm />
    </LoginLayout>
  );
}
