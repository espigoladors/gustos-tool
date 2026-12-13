import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const supabase = await createClient();
  const tNav = await getTranslations("nav");
  const locale = await getLocale();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, language")
    .eq("id", user.id)
    .single();

  const currentLocale = (profile?.language ?? locale ?? "es") as
    | "es"
    | "ca"
    | "eu"
    | "en";

  return (
    <div className="space-y-6">
      <h1 className="page-title">{tNav("settings")}</h1>
      <SettingsClient
        initialName={profile?.full_name ?? ""}
        email={user.email ?? ""}
        role={profile?.role ?? "school"}
        currentLocale={currentLocale}
      />
    </div>
  );
}
