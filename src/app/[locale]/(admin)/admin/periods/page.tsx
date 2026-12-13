import { getTranslations } from "next-intl/server";
import { CalendarRange } from "lucide-react";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { listPeriodTemplates } from "@/app/actions/period-templates";
import { PeriodTemplatesPanel } from "@/components/admin/periods/PeriodTemplatesPanel";

export default async function PeriodsAdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect({ href: "/admin-login", locale: "es" });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user!.id)
    .single();

  if (profile?.role !== "superadmin") redirect({ href: "/dashboard", locale: "es" });

  const t = await getTranslations("admin.period_templates");

  const [templates, schoolsCount] = await Promise.all([
    listPeriodTemplates(),
    supabase.from("schools").select("id", { count: "exact", head: true }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <CalendarRange className="size-5 text-[#1C2F3C]" />
        <div>
          <h1 className="text-[22px] font-semibold text-[#1C2F3C] leading-tight">
            {t("title")}
          </h1>
          <p className="mt-1 text-[13px] text-[#828282]">{t("subtitle")}</p>
        </div>
      </div>

      <PeriodTemplatesPanel
        templates={templates}
        schoolCount={schoolsCount.count ?? 0}
      />
    </div>
  );
}
