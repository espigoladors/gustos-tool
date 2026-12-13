import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getExportDataFiltered } from "@/app/actions/export";
import { listAllIngredientsForDropdowns } from "@/app/actions/ingredients";
import { buildReportData } from "@/lib/reports/build-report-data";
import { ReportPage1, ReportPage2 } from "@/components/reports/ReportPage1";
import "@/components/reports/report.css";

// Inter se carga aquí para que esté disponible en la preview y en el PDF de Puppeteer
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

async function loadMessages(locale: string) {
  const candidates = [locale, "es"];
  for (const l of candidates) {
    try {
      const mod = await import(`@/messages/${l}.json`);
      return mod.default;
    } catch { /* try next */ }
  }
  return {};
}

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    schoolId?: string;
    schoolYear?: string;
    trimester?: string;
    internal?: string;
  }>;
};

export default async function ReportPreviewPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const { schoolId, schoolYear, trimester } = sp;

  if (!schoolId || !schoolYear) notFound();

  // Solo verificar auth si no es render interno de Puppeteer
  if (!sp.internal) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) notFound();

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, school_id")
      .eq("id", user.id)
      .single();

    if (!profile || (profile.role !== "superadmin" && profile.school_id !== schoolId)) {
      notFound();
    }
  }

  const [exportData, ingredientsResult, messages] = await Promise.all([
    getExportDataFiltered(schoolId, schoolYear, trimester),
    listAllIngredientsForDropdowns(),
    loadMessages(locale),
  ]);

  if (!exportData) notFound();

  const catalog = ingredientsResult.success ? ingredientsResult.data : [];
  const reportData = buildReportData(exportData, locale, messages, catalog);

  const hasPage2 = reportData.topFoods.filter((f) => f.mainName).length > 0;

  return (
    // report-wrapper: usado por el CSS de print para ocultar todo lo demás
    <div className={`report-wrapper ${inter.variable}`}>
      <ReportPage1 data={reportData} logoSrc="/logo-light.png" />
      {hasPage2 && <ReportPage2 data={reportData} logoSrc="/logo-light.png" />}
    </div>
  );
}
