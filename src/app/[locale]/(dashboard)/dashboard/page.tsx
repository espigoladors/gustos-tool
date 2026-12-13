import { getTranslations, getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { TodayStatusBanner } from "@/components/dashboard/TodayStatusBanner";
import { redirect, Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getSchoolInterventionStats } from "@/app/actions/intervention-types";
import { listInterventionsForSchool } from "@/app/actions/interventions";
import { getHelpDocumentFiles, hasSeenHelpGuide } from "@/app/actions/help";
import { HelpGuideBanner } from "@/components/help/HelpGuideBanner";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import type { InterventionOverlayItem } from "@/lib/interventions/overlay";
import type { InterventionsLocale } from "@/types";

export default async function DashboardPage() {
  const supabase = await createClient();
  const t = await getTranslations("dashboard");

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  // Get user profile to find their school
  const { data: profile } = await supabase
    .from("profiles")
    .select("school_id, role")
    .eq("id", user.id)
    .single();

  if (!profile?.school_id) {
    return (
      <div>
        <h1 className="text-[22px] font-semibold text-[#1C2F3C] mb-4">{t("title")}</h1>
        <p className="text-[13px] text-[#828282]">{t("no_data")}</p>
      </div>
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const locale = (await getLocale()) as InterventionsLocale;
  const [
    { data: todayRecord },
    interventionStatsResult,
    interventionsResult,
    helpGuideSeen,
    helpFiles,
  ] = await Promise.all([
    supabase
      .from("daily_records")
      .select("id, status")
      .eq("school_id", profile.school_id)
      .eq("record_date", today)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    getSchoolInterventionStats(profile.school_id),
    listInterventionsForSchool(profile.school_id, { onlyActive: true }),
    hasSeenHelpGuide(),
    getHelpDocumentFiles("gustos-tools"),
  ]);

  const todayStatus = (todayRecord?.status as "completed" | "draft") ?? "none";
  const interventionStats = interventionStatsResult.success
    ? {
        total: interventionStatsResult.data.total_interventions,
        active: interventionStatsResult.data.active_interventions,
      }
    : { total: 0, active: 0 };

  // Forma mínima para el overlay de la evolución diaria: el nombre del tipo se
  // resuelve aquí para no serializar todas las traducciones al cliente.
  const interventionsOverlay: InterventionOverlayItem[] = interventionsResult.success
    ? interventionsResult.data.map((i) => ({
        id: i.id,
        name: i.name,
        typeName: getInterventionTypeName(i.type, locale),
        color: i.type.color,
        start_date: i.start_date,
        end_date: i.end_date,
      }))
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("title")}
        action={
          <Link href="/quantification/new" className="w-full sm:w-auto">
            <Button size="lg" variant="secondary" className="w-full sm:w-auto">
              <PlusCircle className="size-4" />
              {t("new_record")}
            </Button>
          </Link>
        }
      />

      {!helpGuideSeen && Object.keys(helpFiles).length > 0 && (
        <HelpGuideBanner files={helpFiles} uiLocale={locale} />
      )}

      <TodayStatusBanner
        status={todayStatus}
        draftId={todayStatus === "draft" ? todayRecord?.id : undefined}
      />

      <DashboardClient
        schoolId={profile.school_id}
        interventionStats={interventionStats}
        interventions={interventionsOverlay}
      />
    </div>
  );
}
