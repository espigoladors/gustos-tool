"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { EmailConfigForm } from "@/components/admin/EmailConfigForm";
import { GeneralConfigForm } from "@/components/admin/GeneralConfigForm";
import { AdminsTab, type AdminUser, type PendingAdminInvitation } from "./admins-tab";
import type { EmailConfigData } from "@/app/actions/email-config";
import type { AppConfigData } from "@/app/actions/app-config";

interface SettingsTabsProps {
  emailConfig: EmailConfigData | null;
  appConfig: AppConfigData | null;
  envFallback: string;
  admins: AdminUser[];
  pendingAdmins?: PendingAdminInvitation[];
}

export function SettingsTabs({
  emailConfig,
  appConfig,
  envFallback,
  admins,
  pendingAdmins = [],
}: SettingsTabsProps) {
  const t = useTranslations("admin");

  const TABS = [
    { id: "general", label: t("settings_tab_general") },
    { id: "emails", label: t("settings_tab_emails") },
    { id: "admins", label: t("settings_tab_admins") },
  ] as const;

  type TabId = (typeof TABS)[number]["id"];
  const [active, setActive] = useState<TabId>("general");

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E0E0E0]">
        <nav className="-mb-px flex gap-6" aria-label="Pestañas de configuración">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActive(tab.id)}
              className={cn(
                "pb-3 text-[13px] font-medium border-b-2 transition-colors duration-150 whitespace-nowrap",
                active === tab.id
                  ? "border-[#8CD1B2] text-[#1C2F3C]"
                  : "border-transparent text-[#828282] hover:text-[#1C2F3C] hover:border-[#E0E0E0]"
              )}
              aria-selected={active === tab.id}
              role="tab"
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div role="tabpanel">
        {active === "general" && (
          <GeneralConfigForm initialData={appConfig} envFallback={envFallback} />
        )}
        {active === "emails" && (
          <div className="max-w-2xl">
            <EmailConfigForm initialData={emailConfig} />
          </div>
        )}
        {active === "admins" && <AdminsTab admins={admins} pending={pendingAdmins} />}
      </div>
    </div>
  );
}
