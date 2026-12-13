import { getTranslations } from "next-intl/server";
import { Lightbulb } from "lucide-react";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  listInterventionTypes,
  getInterventionTypeUsageStats,
} from "@/app/actions/intervention-types";
import { InterventionTypesPanel } from "@/components/admin/intervention-types/InterventionTypesPanel";

export default async function InterventionTypesPage() {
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

  const t = await getTranslations("admin.interventionTypes");

  const [typesResult, statsResult] = await Promise.all([
    listInterventionTypes({ onlyActive: false }),
    getInterventionTypeUsageStats(),
  ]);

  const types = typesResult.success ? typesResult.data : [];

  const usageStats = new Map<string, number>();
  if (statsResult.success) {
    for (const stat of statsResult.data) {
      usageStats.set(stat.intervention_type_id, stat.intervention_count);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Lightbulb className="size-5 text-[#1C2F3C]" />
        <div>
          <h1 className="text-[22px] font-semibold text-[#1C2F3C] leading-tight">
            {t("title")}
          </h1>
          <p className="mt-1 text-[13px] text-[#828282]">{t("subtitle")}</p>
        </div>
      </div>

      <InterventionTypesPanel types={types} usageStats={usageStats} />
    </div>
  );
}
