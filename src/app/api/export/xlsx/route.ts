import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getExportDataFiltered } from "@/app/actions/export";
import { generateXLSX, generateCSV } from "@/lib/export/csv-generator";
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
  const schoolId = searchParams.get("schoolId");
  const schoolYear = searchParams.get("schoolYear");
  const trimester = searchParams.get("trimester") || undefined;
  const format = searchParams.get("format") || "xlsx";
  const locale = searchParams.get("locale") || "es";

  if (!schoolId || !schoolYear) {
    return NextResponse.json(
      { error: "Missing schoolId or schoolYear" },
      { status: 400 }
    );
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
    .select("role, school_id")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    (profile.role !== "superadmin" && profile.school_id !== schoolId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [data, ingredientsResult, messages] = await Promise.all([
    getExportDataFiltered(schoolId, schoolYear, trimester),
    listAllIngredientsForDropdowns(),
    loadMessages(locale),
  ]);
  if (!data) {
    return NextResponse.json({ error: "No data found" }, { status: 404 });
  }

  const ingredientsCatalog = ingredientsResult.success ? ingredientsResult.data : [];

  const safeName = data.schoolName.replace(/\s+/g, "_");
  const safePeriod =
    schoolYear +
    (trimester
      ? `_T${trimester === "first" ? "1" : trimester === "second" ? "2" : "3"}`
      : "");
  const baseName = `GUSTOS_${safeName}_${safePeriod}_${data.startDate}`;

  if (format === "csv") {
    const csvBuffer = generateCSV(data, locale, messages);
    return new NextResponse(new Uint8Array(csvBuffer), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}.csv"`,
      },
    });
  }

  const xlsxBuffer = await generateXLSX(data, locale, messages, ingredientsCatalog);
  return new NextResponse(new Uint8Array(xlsxBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
    },
  });
}
