import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { QuantificationWizard } from "@/components/forms/QuantificationWizard";
import { listAllIngredientsForDropdowns } from "@/app/actions/ingredients";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata() {
  const t = await getTranslations("quantification");
  return { title: t("new_title") };
}

export default async function NewQuantificationPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations("quantification");
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect({ href: "/login", locale });
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("school_id")
    .eq("id", user.id)
    .single();

  if (!profile?.school_id) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">
          {t("new_title")}
        </h1>
        <p className="text-sm text-[#EB5757]">{t("no_school_assigned")}</p>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  // Active period: today between start_date and end_date
  const { data: activePeriod } = await supabase
    .from("quantification_periods")
    .select("id")
    .eq("school_id", profile.school_id)
    .lte("start_date", today)
    .gte("end_date", today)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Fallback: most recent period for the school (out-of-window registration)
  let periodId = activePeriod?.id as string | undefined;
  if (!periodId) {
    const { data: latest } = await supabase
      .from("quantification_periods")
      .select("id")
      .eq("school_id", profile.school_id)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    periodId = latest?.id;
  }

  if (!periodId) {
    return (
      <div className="space-y-6">
        <h1 className="page-title">
          {t("new_title")}
        </h1>
        <p className="text-sm text-[#EB5757]">{t("no_active_period")}</p>
      </div>
    );
  }

  const ingredientsResult = await listAllIngredientsForDropdowns();
  const ingredientsData = ingredientsResult.success ? ingredientsResult.data : [];

  return (
    <div className="space-y-6">
      <h1 className="page-title">
        {t("new_title")}
      </h1>
      <QuantificationWizard
        schoolId={profile.school_id}
        periodId={periodId}
        ingredientsData={ingredientsData}
      />
    </div>
  );
}
