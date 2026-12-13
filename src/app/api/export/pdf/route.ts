import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getExportDataFiltered } from "@/app/actions/export";
import { listAllIngredientsForDropdowns } from "@/app/actions/ingredients";
import { buildReportData } from "@/lib/reports/build-report-data";
import { generateReportPdf } from "@/lib/reports/pdf-generator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const schoolId   = searchParams.get("schoolId");
    const schoolYear = searchParams.get("schoolYear");
    const trimester  = searchParams.get("trimester") || undefined;
    const locale     = searchParams.get("locale") || "es";

    if (!schoolId || !schoolYear) {
      return NextResponse.json({ error: "Missing schoolId or schoolYear" }, { status: 400 });
    }

    // Auth
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, school_id")
      .eq("id", user.id)
      .single();

    if (!profile || (profile.role !== "superadmin" && profile.school_id !== schoolId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Cargar datos en paralelo
    const [exportData, ingredientsResult, messages] = await Promise.all([
      getExportDataFiltered(schoolId, schoolYear, trimester),
      listAllIngredientsForDropdowns(),
      loadMessages(locale),
    ]);

    if (!exportData) {
      return NextResponse.json({ error: "No data found" }, { status: 404 });
    }

    const catalog    = ingredientsResult.success ? ingredientsResult.data : [];
    const reportData = buildReportData(exportData, locale, messages, catalog);

    // Generar PDF con Puppeteer (renderToStaticMarkup + setContent — sin navegación)
    const pdfBuffer = await generateReportPdf(reportData);

    const safeName   = exportData.schoolName.replace(/\s+/g, "_");
    const safePeriod = schoolYear + (trimester
      ? `_T${trimester === "first" ? "1" : trimester === "second" ? "2" : "3"}`
      : "");
    const filename   = `GUSTOS_${safeName}_${safePeriod}_${exportData.startDate}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("[/api/export/pdf] error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: "PDF generation failed", message }, { status: 500 });
  }
}
