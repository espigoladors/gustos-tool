import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getExportDataFiltered } from "@/app/actions/export";
import {
  generateGlobalWorkbook,
  type GlobalSchoolEntry,
} from "@/lib/export/csv-generator";
import { listAllIngredientsForDropdowns } from "@/app/actions/ingredients";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function loadMessages(locale: string) {
  const candidates = [locale, "es"];
  for (const l of candidates) {
    try {
      const mod = await import(`@/messages/${l}.json`);
      return mod.default;
    } catch {
      // try next
    }
  }
  return {};
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const schoolYear = searchParams.get("schoolYear");
  const locale = searchParams.get("locale") || "es";

  if (!schoolYear) {
    return NextResponse.json({ error: "Missing schoolYear" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  // Export global: SOLO superadmin (cruza todas las escuelas).
  if (!profile || profile.role !== "superadmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Catálogo de ingredientes y messages se cargan UNA sola vez.
  const [schoolsRes, ingredientsResult, messages] = await Promise.all([
    supabase
      .from("schools")
      .select("id, name, autonomous_community, language")
      .order("name", { ascending: true }),
    listAllIngredientsForDropdowns(),
    loadMessages(locale),
  ]);

  const schools = schoolsRes.data ?? [];
  const ingredientsCatalog = ingredientsResult.success ? ingredientsResult.data : [];

  // Datos por escuela en paralelo (cada getExportDataFiltered respeta RLS;
  // el superadmin puede leer todas). Las escuelas sin datos quedan con totales 0.
  const perSchool: GlobalSchoolEntry[] = (
    await Promise.all(
      schools.map(async (s) => {
        const data = await getExportDataFiltered(s.id, schoolYear);
        return data ? { data, language: s.language ?? null } : null;
      })
    )
  ).filter((e): e is GlobalSchoolEntry => e !== null);

  const xlsxBuffer = await generateGlobalWorkbook({
    schoolYear,
    perSchool,
    locale,
    messages,
    ingredientsCatalog,
  });

  const baseName = `GUSTOS_export_global_${schoolYear}`;
  return new NextResponse(new Uint8Array(xlsxBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
    },
  });
}
