import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { LoginLayout } from "@/components/auth/LoginLayout";
import { AdminLoginForm } from "./AdminLoginForm";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function AdminLoginPage({ params }: Props) {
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

  const leftBadge = (
    <div className="w-full py-2.5 text-center text-xs font-medium tracking-wide bg-[rgba(235,87,87,0.15)] text-[#EB5757]">
      {t("restricted_access")}
    </div>
  );

  return (
    <LoginLayout
      leftBadge={leftBadge}
      formTitle={t("admin_form_title")}
      formSubtitle={t("admin_form_subtitle")}
    >
      <div className="flex justify-center mb-6">
        <span className="inline-flex items-center gap-2 bg-[#FFF5D6] border border-[0.5px] border-[#F5E3AE] text-[#1C2F3C] text-xs font-medium rounded-[20px] px-[14px] py-[6px]">
          <ShieldCheck className="size-3.5 shrink-0" />
          {t("admin_login_subtitle")}
        </span>
      </div>

      <AdminLoginForm />
    </LoginLayout>
  );
}
