import { getTranslations } from "next-intl/server";
import { getEmailConfig } from "@/app/actions/email-config";
import { getAppConfig } from "@/app/actions/app-config";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Settings } from "lucide-react";
import { SettingsTabs } from "./settings-tabs";
import type { AdminUser } from "./admins-tab";

export default async function SettingsPage() {
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const [emailConfig, appConfig, profilesResult, authResult] = await Promise.all([
    getEmailConfig(),
    getAppConfig(),
    supabase
      .from("profiles")
      .select("id, full_name, created_at")
      .eq("role", "superadmin")
      .order("created_at", { ascending: true }),
    adminClient.auth.admin.listUsers({ perPage: 1000 }),
  ]);

  const envFallback =
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000";

  const emailMap = new Map(
    authResult.data?.users.map((u) => [u.id, u.email ?? ""])
  );

  const admins: AdminUser[] = (profilesResult.data ?? []).map((p) => ({
    id: p.id,
    full_name: p.full_name,
    email: emailMap.get(p.id) ?? "",
    created_at: p.created_at,
  }));

  const { data: pendingRaw } = await adminClient
    .from("invitation_tokens")
    .select("id, email, full_name, expires_at, created_at")
    .eq("role", "superadmin")
    .is("accepted_at", null)
    .order("created_at", { ascending: false });

  const pendingAdmins = (pendingRaw ?? []).map((p) => ({
    id: p.id as string,
    email: p.email as string,
    full_name: p.full_name as string,
    expires_at: p.expires_at as string,
    created_at: p.created_at as string,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="size-5 text-[#1C2F3C]" />
        <h1 className="page-title">
          {t("settings_title")}
        </h1>
      </div>

      <SettingsTabs
        emailConfig={emailConfig}
        appConfig={appConfig}
        envFallback={envFallback}
        admins={admins}
        pendingAdmins={pendingAdmins}
      />
    </div>
  );
}
