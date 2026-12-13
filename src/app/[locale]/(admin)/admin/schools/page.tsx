import { createClient } from "@/lib/supabase/server";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Plus } from "lucide-react";
import { SchoolsTable } from "./schools-table";
import { GlobalExportBar } from "@/components/admin/schools/GlobalExportBar";
import { getInterventionsCountBySchool } from "@/app/actions/interventions";
import { getAllSchoolYears } from "@/app/actions/export";
import { getSchoolYearFromDate } from "@/lib/utils/school-year";

export default async function SchoolsPage() {
  const t = await getTranslations("admin");
  const supabase = await createClient();

  const [{ data: schools }, interventionCountsResult, schoolYears] = await Promise.all([
    supabase.from("schools").select("*").order("created_at", { ascending: false }),
    getInterventionsCountBySchool(),
    getAllSchoolYears(),
  ]);

  const interventionCounts = interventionCountsResult.success
    ? interventionCountsResult.data
    : {};

  const currentYear = getSchoolYearFromDate(new Date());
  const availableYears = schoolYears.length > 0 ? schoolYears : [currentYear];
  const defaultYear = availableYears.includes(currentYear)
    ? currentYear
    : availableYears[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">
          {t("schools_title")}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <GlobalExportBar availableYears={availableYears} defaultYear={defaultYear} />
          <Link href="/admin/schools/new">
            <button className="flex items-center gap-1.5 bg-[#8CD1B2] hover:bg-[#BDE5D3] text-[#1C2F3C] rounded-lg px-[18px] py-[9px] text-[13px] font-semibold transition-colors duration-150">
              <Plus className="size-4" />
              {t("new_school")}
            </button>
          </Link>
        </div>
      </div>

      <SchoolsTable schools={schools ?? []} interventionCounts={interventionCounts} />
    </div>
  );
}
