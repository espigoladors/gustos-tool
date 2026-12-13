"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type {
  ActionResult,
  InterventionType,
  InterventionTypeTranslation,
  InterventionTypeUsageStats,
  InterventionsLocale,
} from "@/types";

// -------------------------------------------------------
// Helper: verificar superadmin
// -------------------------------------------------------
async function requireSuperadmin(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "superadmin") return { ok: false, error: "Acceso denegado" };
  return { ok: true, userId: user.id };
}

// -------------------------------------------------------
// Helper: ensamblar InterventionType
// -------------------------------------------------------
function assembleTypes(
  rows: { id: string; slug: string | null; color: string; is_active: boolean; display_order: number; created_at: string; updated_at: string }[],
  translations: InterventionTypeTranslation[]
): InterventionType[] {
  return rows.map((r) => ({
    ...(r as InterventionType),
    translations: translations.filter((t) => t.intervention_type_id === r.id),
  }));
}

// -------------------------------------------------------
// LECTURA
// -------------------------------------------------------

export async function listInterventionTypes(
  opts: { onlyActive?: boolean } = {}
): Promise<ActionResult<InterventionType[]>> {
  const supabase = await createClient();
  let q = supabase
    .from("intervention_types")
    .select("id, slug, color, is_active, display_order, created_at, updated_at")
    .order("display_order", { ascending: true });
  if (opts.onlyActive) q = q.eq("is_active", true);

  const { data: rows, error } = await q;
  if (error) return { success: false, error: error.message };
  if (!rows?.length) return { success: true, data: [] };

  const ids = rows.map((r) => r.id);
  const { data: translations, error: tError } = await supabase
    .from("intervention_types_translations")
    .select("*")
    .in("intervention_type_id", ids);
  if (tError) return { success: false, error: tError.message };

  return {
    success: true,
    data: assembleTypes(rows, (translations ?? []) as InterventionTypeTranslation[]),
  };
}

export async function getInterventionTypeById(
  id: string
): Promise<ActionResult<InterventionType>> {
  const supabase = await createClient();
  const [rowRes, tRes] = await Promise.all([
    supabase
      .from("intervention_types")
      .select("id, slug, color, is_active, display_order, created_at, updated_at")
      .eq("id", id)
      .single(),
    supabase
      .from("intervention_types_translations")
      .select("*")
      .eq("intervention_type_id", id),
  ]);
  if (rowRes.error || !rowRes.data)
    return { success: false, error: rowRes.error?.message ?? "No encontrado" };
  return {
    success: true,
    data: {
      ...(rowRes.data as InterventionType),
      translations: (tRes.data ?? []) as InterventionTypeTranslation[],
    },
  };
}

export async function getInterventionTypeUsageStats(): Promise<
  ActionResult<InterventionTypeUsageStats[]>
> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();

  // Query stats via RPC or manual join
  const { data: stats, error: statsError } = await service
    .from("intervention_types")
    .select(`
      id, slug, color, is_active, display_order, created_at, updated_at,
      interventions (
        id,
        intervention_quantification_links (quantification_id)
      )
    `)
    .order("display_order", { ascending: true });

  if (statsError) return { success: false, error: statsError.message };

  const ids = (stats ?? []).map((r) => r.id);
  const { data: translations, error: tError } = await service
    .from("intervention_types_translations")
    .select("*")
    .in("intervention_type_id", ids);
  if (tError) return { success: false, error: tError.message };

  const result: InterventionTypeUsageStats[] = (stats ?? []).map((row) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const interventionsArr: any[] = (row as any).interventions ?? [];
    const interventionCount = interventionsArr.length;
    const qLinkSet = new Set<string>();
    for (const inv of interventionsArr) {
      for (const link of inv.intervention_quantification_links ?? []) {
        qLinkSet.add(link.quantification_id);
      }
    }
    const type: InterventionType = {
      id: row.id,
      slug: row.slug,
      color: row.color as InterventionType["color"],
      is_active: row.is_active,
      display_order: row.display_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
      translations: (translations ?? []).filter(
        (t) => t.intervention_type_id === row.id
      ) as InterventionTypeTranslation[],
    };
    return {
      intervention_type_id: row.id,
      type,
      intervention_count: interventionCount,
      quantification_link_count: qLinkSet.size,
    };
  });

  return { success: true, data: result };
}

export async function getSchoolInterventionStats(
  schoolId: string
): Promise<ActionResult<{
  school_id: string;
  total_interventions: number;
  active_interventions: number;
  by_type: { type: InterventionType; count: number }[];
}>> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autenticado" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "superadmin" && profile?.school_id !== schoolId) {
    return { success: false, error: "Acceso denegado" };
  }

  const { data: interventions, error } = await supabase
    .from("interventions")
    .select("id, is_active, intervention_type_id")
    .eq("school_id", schoolId);

  if (error) return { success: false, error: error.message };

  const typesResult = await listInterventionTypes();
  if (!typesResult.success) return { success: false, error: typesResult.error };

  const countByType = new Map<string, number>();

  for (const inv of interventions ?? []) {
    countByType.set(inv.intervention_type_id, (countByType.get(inv.intervention_type_id) ?? 0) + 1);
  }

  const byType = typesResult.data
    .filter((t) => countByType.has(t.id))
    .map((t) => ({ type: t, count: countByType.get(t.id) ?? 0 }));

  return {
    success: true,
    data: {
      school_id: schoolId,
      total_interventions: (interventions ?? []).length,
      active_interventions: (interventions ?? []).filter((i) => i.is_active).length,
      by_type: byType,
    },
  };
}

// -------------------------------------------------------
// MUTACIONES
// -------------------------------------------------------

export async function createInterventionType(input: {
  slug?: string | null;
  color?: InterventionType["color"];
  display_order?: number;
  is_active?: boolean;
  translation_es: string;
  description_es?: string | null;
  translation_ca?: string;
  description_ca?: string | null;
  translation_eu?: string;
  translation_en?: string;
}): Promise<ActionResult<InterventionType>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!input.translation_es.trim())
    return { success: false, error: "La traducción en español es obligatoria" };

  const service = createServiceClient();

  const { data: row, error: rowError } = await service
    .from("intervention_types")
    .insert({
      slug: input.slug?.trim() || null,
      color: input.color ?? "green",
      display_order: input.display_order ?? 0,
      is_active: input.is_active ?? true,
    })
    .select("id, slug, color, is_active, display_order, created_at, updated_at")
    .single();

  if (rowError || !row)
    return { success: false, error: rowError?.message ?? "Error al crear el tipo" };

  const translations = [
    { intervention_type_id: row.id, locale: "es" as InterventionsLocale, name: input.translation_es.trim(), description: input.description_es ?? null },
    ...(input.translation_ca?.trim() ? [{ intervention_type_id: row.id, locale: "ca" as InterventionsLocale, name: input.translation_ca.trim(), description: input.description_ca ?? null }] : []),
    ...(input.translation_eu?.trim() ? [{ intervention_type_id: row.id, locale: "eu" as InterventionsLocale, name: input.translation_eu.trim(), description: null }] : []),
    ...(input.translation_en?.trim() ? [{ intervention_type_id: row.id, locale: "en" as InterventionsLocale, name: input.translation_en.trim(), description: null }] : []),
  ];

  const { data: tRows, error: tError } = await service
    .from("intervention_types_translations")
    .insert(translations)
    .select();

  if (tError) {
    await service.from("intervention_types").delete().eq("id", row.id);
    return { success: false, error: tError.message };
  }

  revalidatePath("/[locale]/admin/intervention-types", "page");
  return {
    success: true,
    data: { ...(row as InterventionType), translations: (tRows ?? []) as InterventionTypeTranslation[] },
  };
}

export async function updateInterventionType(
  id: string,
  input: { slug?: string | null; color?: InterventionType["color"]; display_order?: number; is_active?: boolean }
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { error } = await service
    .from("intervention_types")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/intervention-types", "page");
  return { success: true, data: undefined };
}

export async function upsertInterventionTypeTranslation(
  id: string,
  locale: InterventionsLocale,
  input: { name: string; description?: string | null }
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es" && !input.name.trim())
    return { success: false, error: "El nombre en español no puede estar vacío" };

  const service = createServiceClient();
  const { error } = await service
    .from("intervention_types_translations")
    .upsert(
      { intervention_type_id: id, locale, name: input.name.trim(), description: input.description ?? null },
      { onConflict: "intervention_type_id,locale" }
    );

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/intervention-types", "page");
  return { success: true, data: undefined };
}

export async function deleteInterventionTypeTranslation(
  id: string,
  locale: InterventionsLocale
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es")
    return { success: false, error: "No se puede eliminar la traducción en español. Elimine el tipo completo." };

  const service = createServiceClient();
  const { error } = await service
    .from("intervention_types_translations")
    .delete()
    .eq("intervention_type_id", id)
    .eq("locale", locale);

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/intervention-types", "page");
  return { success: true, data: undefined };
}

export async function deleteInterventionType(
  id: string
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { count } = await supabase
    .from("interventions")
    .select("id", { count: "exact", head: true })
    .eq("intervention_type_id", id);

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: `No se puede eliminar: ${count} intervención(es) de escuelas hacen referencia a este tipo. Considera desactivarlo en su lugar.`,
    };
  }

  const service = createServiceClient();
  const { error } = await service.from("intervention_types").delete().eq("id", id);
  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/admin/intervention-types", "page");
  return { success: true, data: undefined };
}
