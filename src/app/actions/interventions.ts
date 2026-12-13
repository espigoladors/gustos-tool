"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { filterAutoAssignableInterventions } from "@/lib/interventions/auto-assign";
import type {
  ActionResult,
  Intervention,
  InterventionWithType,
  InterventionType,
  InterventionTypeTranslation,
} from "@/types";

// -------------------------------------------------------
// Helper: ensamblar InterventionWithType desde filas
// -------------------------------------------------------
async function assembleInterventionsWithType(
  interventionRows: Intervention[],
  supabase: ReturnType<typeof createServiceClient>
): Promise<InterventionWithType[]> {
  if (!interventionRows.length) return [];

  const typeIds = [...new Set(interventionRows.map((r) => r.intervention_type_id))];
  const [{ data: types }, { data: translations }] = await Promise.all([
    supabase
      .from("intervention_types")
      .select("id, slug, color, is_active, display_order, created_at, updated_at")
      .in("id", typeIds),
    supabase
      .from("intervention_types_translations")
      .select("*")
      .in("intervention_type_id", typeIds),
  ]);

  const typeMap = new Map<string, InterventionType>(
    (types ?? []).map((t) => [
      t.id,
      {
        ...(t as InterventionType),
        translations: (translations ?? []).filter(
          (tr) => tr.intervention_type_id === t.id
        ) as InterventionTypeTranslation[],
      },
    ])
  );

  return interventionRows.map((inv) => ({
    ...inv,
    type: typeMap.get(inv.intervention_type_id)!,
  }));
}

// -------------------------------------------------------
// LECTURA
// -------------------------------------------------------

export async function listInterventionsForSchool(
  schoolId: string,
  opts: { onlyActive?: boolean } = {}
): Promise<ActionResult<InterventionWithType[]>> {
  const supabase = await createClient();
  let q = supabase
    .from("interventions")
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .eq("school_id", schoolId)
    .order("start_date", { ascending: false });
  if (opts.onlyActive) q = q.eq("is_active", true);

  const { data: rows, error } = await q;
  if (error) return { success: false, error: error.message };

  const service = createServiceClient();
  const data = await assembleInterventionsWithType((rows ?? []) as Intervention[], service);
  return { success: true, data };
}

export async function getInterventionById(
  id: string
): Promise<ActionResult<InterventionWithType>> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("interventions")
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .eq("id", id)
    .single();

  if (error || !row) return { success: false, error: error?.message ?? "No encontrado" };

  const service = createServiceClient();
  const [withType] = await assembleInterventionsWithType([row as Intervention], service);
  return { success: true, data: withType };
}

export async function listAllInterventionsCoveringDate(
  schoolId: string,
  date: string
): Promise<ActionResult<InterventionWithType[]>> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("interventions")
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .eq("school_id", schoolId)
    .lte("start_date", date)
    .gte("end_date", date);

  if (error) return { success: false, error: error.message };

  const service = createServiceClient();
  const data = await assembleInterventionsWithType((rows ?? []) as Intervention[], service);
  return { success: true, data };
}

// -------------------------------------------------------
// MUTACIONES
// -------------------------------------------------------

export async function createIntervention(input: {
  intervention_type_id: string;
  name: string;
  description?: string | null;
  start_date: string;
  end_date: string;
  is_active?: boolean;
}): Promise<ActionResult<InterventionWithType> & { warning?: { type: "overlap"; overlapping: Intervention[] } }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autenticado" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();

  const schoolId = profile?.school_id;
  if (!schoolId && profile?.role !== "superadmin")
    return { success: false, error: "Sin escuela asignada" };

  if (!input.name.trim()) return { success: false, error: "El nombre es obligatorio" };
  if (input.end_date < input.start_date) return { success: false, error: "La fecha fin debe ser ≥ fecha inicio" };

  const service = createServiceClient();
  const { data: row, error } = await service
    .from("interventions")
    .insert({
      school_id: schoolId,
      intervention_type_id: input.intervention_type_id,
      name: input.name.trim(),
      description: input.description ?? null,
      start_date: input.start_date,
      end_date: input.end_date,
      is_active: input.is_active ?? true,
      created_by: user.id,
    })
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .single();

  if (error || !row) return { success: false, error: error?.message ?? "Error al crear" };

  // BUG-11: vincular retroactivamente las cuantificaciones ya registradas en el rango.
  // No abortar la intervención ya creada si falla; es idempotente y reconciliable después.
  const recon = await reconcileInterventionLinks(row.id);
  if (!recon.success) {
    console.error("[createIntervention] reconcileInterventionLinks:", recon.error);
  }

  // Comprobar solapamientos con otras intervenciones del mismo tipo en la misma escuela
  const { data: overlapping } = await service
    .from("interventions")
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .eq("school_id", schoolId)
    .eq("intervention_type_id", input.intervention_type_id)
    .neq("id", row.id)
    .lte("start_date", input.end_date)
    .gte("end_date", input.start_date);

  const [withType] = await assembleInterventionsWithType([row as Intervention], service);

  revalidatePath("/[locale]/dashboard/interventions", "page");
  revalidatePath("/[locale]/admin/intervention-types", "page");

  if (overlapping && overlapping.length > 0) {
    return {
      success: true,
      data: withType,
      warning: { type: "overlap", overlapping: overlapping as Intervention[] },
    };
  }

  return { success: true, data: withType };
}

export async function updateIntervention(
  id: string,
  input: {
    name?: string;
    description?: string | null;
    start_date?: string;
    end_date?: string;
    is_active?: boolean;
    intervention_type_id?: string;
  }
): Promise<ActionResult<void> & { warning?: { type: "orphaned_links"; count: number } }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "No autenticado" };

  if (input.end_date && input.start_date && input.end_date < input.start_date)
    return { success: false, error: "La fecha fin debe ser ≥ fecha inicio" };

  const service = createServiceClient();

  const { error } = await service
    .from("interventions")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/dashboard/interventions", "page");

  // Si cambian las fechas, reconciliar links retroactivamente (BUG-11): añade los
  // registros recién cubiertos, poda los auto_added que quedan fuera del nuevo rango
  // y avisa de los vínculos MANUALES que quedaron fuera (sin borrarlos).
  if (input.start_date !== undefined || input.end_date !== undefined) {
    const recon = await reconcileInterventionLinks(id);
    if (!recon.success) {
      console.error("[updateIntervention] reconcileInterventionLinks:", recon.error);
    } else if (recon.data.manualOutOfRange.length > 0) {
      return {
        success: true,
        data: undefined,
        warning: { type: "orphaned_links", count: recon.data.manualOutOfRange.length },
      };
    }
  }

  return { success: true, data: undefined };
}

// -------------------------------------------------------
// Reconciliación retroactiva de links por intervención (BUG-11)
// -------------------------------------------------------

/**
 * Vincula retroactivamente las cuantificaciones ya registradas que caen dentro del
 * rango [start_date, end_date] de una intervención (auto_added=true), y reconcilia:
 * - añade los registros del rango que aún no tengan link;
 * - poda los links auto_added que hayan quedado FUERA del rango;
 * - NO toca los links manuales (auto_added=false); solo los reporta si quedan fuera.
 * Idempotente (apoyado en UNIQUE(intervention_id, quantification_id)); el trigger
 * check_intervention_link_coherence garantiza la coherencia escuela+fecha.
 */
export async function reconcileInterventionLinks(
  interventionId: string
): Promise<
  ActionResult<{
    linked: number;
    unlinked: number;
    manualOutOfRange: { quantification_id: string; record_date: string }[];
  }>
> {
  const service = createServiceClient();

  // 1. Cargar la intervención (escuela + rango)
  const { data: inv, error: invErr } = await service
    .from("interventions")
    .select("id, school_id, start_date, end_date")
    .eq("id", interventionId)
    .single();
  if (invErr || !inv)
    return { success: false, error: invErr?.message ?? "Intervención no encontrada" };

  // 2. Cuantificaciones de la escuela dentro del rango (inclusive, igual que el trigger)
  const { data: candidates, error: candErr } = await service
    .from("daily_records")
    .select("id, record_date")
    .eq("school_id", inv.school_id)
    .gte("record_date", inv.start_date)
    .lte("record_date", inv.end_date);
  if (candErr) return { success: false, error: candErr.message };
  const candidateIds = new Set((candidates ?? []).map((d) => d.id));

  // 3. Links existentes de esta intervención
  const { data: existing, error: exErr } = await service
    .from("intervention_quantification_links")
    .select("quantification_id, auto_added")
    .eq("intervention_id", interventionId);
  if (exErr) return { success: false, error: exErr.message };
  const existingIds = new Set((existing ?? []).map((l) => l.quantification_id));

  // 4. Añadir los del rango que falten (auto_added=true). Solo el diff: no pisa
  //    manuales ni duplica.
  const toInsert = [...candidateIds].filter((id) => !existingIds.has(id));
  if (toInsert.length > 0) {
    const { error: insErr } = await service
      .from("intervention_quantification_links")
      .insert(
        toInsert.map((quantification_id) => ({
          intervention_id: interventionId,
          quantification_id,
          auto_added: true,
        }))
      );
    if (insErr) return { success: false, error: insErr.message };
  }

  // 5. Podar los auto_added que quedaron fuera del rango
  const autoOutOfRange = (existing ?? [])
    .filter((l) => l.auto_added && !candidateIds.has(l.quantification_id))
    .map((l) => l.quantification_id);
  if (autoOutOfRange.length > 0) {
    const { error: delErr } = await service
      .from("intervention_quantification_links")
      .delete()
      .eq("intervention_id", interventionId)
      .eq("auto_added", true)
      .in("quantification_id", autoOutOfRange);
    if (delErr) return { success: false, error: delErr.message };
  }

  // 6. Manuales fuera de rango: NO se borran, solo se reportan (con su fecha)
  const manualOutIds = (existing ?? [])
    .filter((l) => !l.auto_added && !candidateIds.has(l.quantification_id))
    .map((l) => l.quantification_id);
  let manualOutOfRange: { quantification_id: string; record_date: string }[] = [];
  if (manualOutIds.length > 0) {
    const { data: manualRecords } = await service
      .from("daily_records")
      .select("id, record_date")
      .in("id", manualOutIds);
    manualOutOfRange = (manualRecords ?? []).map((r) => ({
      quantification_id: r.id,
      record_date: r.record_date,
    }));
  }

  revalidatePath("/[locale]/dashboard/interventions", "page");
  revalidatePath("/[locale]/quantification/[id]", "page");
  revalidatePath("/[locale]/quantification/history", "page");

  return {
    success: true,
    data: { linked: toInsert.length, unlinked: autoOutOfRange.length, manualOutOfRange },
  };
}

/**
 * Reconciliación de links desde el lado CUANTIFICACIÓN (espejo de
 * reconcileInterventionLinks). Pensada para ejecutarse al guardar una cuantificación
 * cuya fecha pudo cambiar: si el registro ENTRA en una intervención activa se vincula
 * (auto_added=true); si SALE del rango de una intervención su vínculo se quita —los
 * auto en silencio, los manuales se borran y se reportan para avisar al usuario—.
 * Incremental e idempotente; el trigger check_intervention_link_coherence respalda
 * la coherencia escuela+fecha.
 */
export async function reconcileInterventionLinksForQuantification(
  quantificationId: string
): Promise<
  ActionResult<{
    linked: number;
    unlinked: number;
    removedManual: { intervention_id: string; name: string }[];
  }>
> {
  const service = createServiceClient();

  // 1. Cargar la cuantificación (escuela + fecha)
  const { data: record, error: recErr } = await service
    .from("daily_records")
    .select("id, school_id, record_date")
    .eq("id", quantificationId)
    .single();
  if (recErr || !record)
    return { success: false, error: recErr?.message ?? "Cuantificación no encontrada" };

  // 2. Intervenciones de la escuela que cubren la fecha (inclusive, igual que el
  //    trigger), TODAS —incl. inactivas— para decidir qué links se mantienen.
  const { data: coveringRows, error: covErr } = await service
    .from("interventions")
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .eq("school_id", record.school_id)
    .lte("start_date", record.record_date)
    .gte("end_date", record.record_date);
  if (covErr) return { success: false, error: covErr.message };
  const coveringIds = new Set((coveringRows ?? []).map((r) => r.id));

  // 3. De las que cubren, las auto-asignables (activas + tipo activo)
  const withTypes = await assembleInterventionsWithType(
    (coveringRows ?? []) as Intervention[],
    service
  );
  const availableIds = new Set(
    filterAutoAssignableInterventions(withTypes, record.record_date).map((i) => i.id)
  );

  // 4. Links existentes de esta cuantificación
  const { data: existing, error: exErr } = await service
    .from("intervention_quantification_links")
    .select("intervention_id, auto_added")
    .eq("quantification_id", quantificationId);
  if (exErr) return { success: false, error: exErr.message };
  const existingIds = new Set((existing ?? []).map((l) => l.intervention_id));

  // 5. Añadir las auto-asignables que aún no estén vinculadas (auto_added=true).
  const toInsert = [...availableIds].filter((id) => !existingIds.has(id));
  if (toInsert.length > 0) {
    const { error: insErr } = await service
      .from("intervention_quantification_links")
      .insert(
        toInsert.map((intervention_id) => ({
          quantification_id: quantificationId,
          intervention_id,
          auto_added: true,
        }))
      );
    if (insErr) return { success: false, error: insErr.message };
  }

  // 6. Quitar los auto_added cuya intervención ya NO cubre la fecha (salieron del rango).
  const autoOutOfRange = (existing ?? [])
    .filter((l) => l.auto_added && !coveringIds.has(l.intervention_id))
    .map((l) => l.intervention_id);
  if (autoOutOfRange.length > 0) {
    const { error: delErr } = await service
      .from("intervention_quantification_links")
      .delete()
      .eq("quantification_id", quantificationId)
      .eq("auto_added", true)
      .in("intervention_id", autoOutOfRange);
    if (delErr) return { success: false, error: delErr.message };
  }

  // 7. Quitar los manuales fuera de rango (el registro abandonó la ventana) y
  //    reportar sus nombres para avisar al usuario.
  const manualOutIds = (existing ?? [])
    .filter((l) => !l.auto_added && !coveringIds.has(l.intervention_id))
    .map((l) => l.intervention_id);
  let removedManual: { intervention_id: string; name: string }[] = [];
  if (manualOutIds.length > 0) {
    const { error: delManErr } = await service
      .from("intervention_quantification_links")
      .delete()
      .eq("quantification_id", quantificationId)
      .eq("auto_added", false)
      .in("intervention_id", manualOutIds);
    if (delManErr) return { success: false, error: delManErr.message };

    const { data: manualRows } = await service
      .from("interventions")
      .select("id, name")
      .in("id", manualOutIds);
    removedManual = (manualRows ?? []).map((r) => ({
      intervention_id: r.id,
      name: r.name,
    }));
  }

  revalidatePath("/[locale]/dashboard/interventions", "page");
  revalidatePath("/[locale]/quantification/[id]", "page");
  revalidatePath("/[locale]/quantification/history", "page");

  return {
    success: true,
    data: { linked: toInsert.length, unlinked: autoOutOfRange.length, removedManual },
  };
}

// -------------------------------------------------------
// Asociaciones intervención ↔ cuantificación
// -------------------------------------------------------

export async function getInterventionsForQuantification(
  quantificationId: string
): Promise<ActionResult<(InterventionWithType & { auto_added: boolean; link_id: string })[]>> {
  const supabase = await createClient();
  const { data: links, error } = await supabase
    .from("intervention_quantification_links")
    .select("id, intervention_id, auto_added")
    .eq("quantification_id", quantificationId);

  if (error) return { success: false, error: error.message };
  if (!links?.length) return { success: true, data: [] };

  const interventionIds = links.map((l) => l.intervention_id);
  const { data: rows } = await supabase
    .from("interventions")
    .select("id, school_id, intervention_type_id, name, description, start_date, end_date, is_active, created_by, created_at, updated_at")
    .in("id", interventionIds);

  const service = createServiceClient();
  const withTypes = await assembleInterventionsWithType((rows ?? []) as Intervention[], service);

  const linkMap = new Map(links.map((l) => [l.intervention_id, { auto_added: l.auto_added, id: l.id }]));

  return {
    success: true,
    data: withTypes.map((wt) => ({
      ...wt,
      auto_added: linkMap.get(wt.id)?.auto_added ?? false,
      link_id: linkMap.get(wt.id)?.id ?? "",
    })),
  };
}

export async function setInterventionsForQuantification(
  quantificationId: string,
  interventions: { intervention_id: string; auto_added: boolean }[]
): Promise<ActionResult<void>> {
  const service = createServiceClient();

  // DELETE all existing links for this quantification
  const { error: delError } = await service
    .from("intervention_quantification_links")
    .delete()
    .eq("quantification_id", quantificationId);

  if (delError) return { success: false, error: delError.message };

  if (interventions.length > 0) {
    const { error: insError } = await service
      .from("intervention_quantification_links")
      .insert(
        interventions.map((i) => ({
          quantification_id: quantificationId,
          intervention_id: i.intervention_id,
          auto_added: i.auto_added,
        }))
      );
    if (insError) return { success: false, error: insError.message };
  }

  revalidatePath("/[locale]/quantification/[id]", "page");
  return { success: true, data: undefined };
}

// -------------------------------------------------------
// Stats por escuela (para superadmin)
// -------------------------------------------------------

export async function getInterventionTypesByQuantifications(
  quantificationIds: string[]
): Promise<ActionResult<Record<string, { color: InterventionType["color"]; name_es: string; type_active: boolean; intervention_active: boolean }[]>>> {
  if (!quantificationIds.length) return { success: true, data: {} };
  const supabase = await createClient();

  const { data: links, error } = await supabase
    .from("intervention_quantification_links")
    .select("quantification_id, intervention_id")
    .in("quantification_id", quantificationIds);

  if (error) return { success: false, error: error.message };
  if (!links?.length) return { success: true, data: {} };

  const interventionIds = [...new Set(links.map((l) => l.intervention_id))];
  const { data: rows } = await supabase
    .from("interventions")
    .select("id, intervention_type_id, is_active")
    .in("id", interventionIds);

  const service = createServiceClient();
  const withTypes = await assembleInterventionsWithType(
    (rows ?? []).map((r) => ({
      id: r.id,
      school_id: "",
      intervention_type_id: r.intervention_type_id,
      name: "",
      description: null,
      start_date: "",
      end_date: "",
      is_active: r.is_active,
      created_by: null,
      created_at: "",
      updated_at: "",
    })) as Intervention[],
    service
  );

  const invMap = new Map(withTypes.map((w) => [w.id, w]));
  const result: Record<string, { color: InterventionType["color"]; name_es: string; type_active: boolean; intervention_active: boolean }[]> = {};

  for (const link of links) {
    const inv = invMap.get(link.intervention_id);
    if (!inv) continue;
    const nameEs = inv.type.translations.find((t) => t.locale === "es")?.name
      ?? inv.type.translations[0]?.name
      ?? "";
    if (!result[link.quantification_id]) result[link.quantification_id] = [];
    result[link.quantification_id].push({
      color: inv.type.color,
      name_es: nameEs,
      type_active: inv.type.is_active,
      intervention_active: inv.is_active,
    });
  }
  return { success: true, data: result };
}

export async function getInterventionsCountBySchool(): Promise<
  ActionResult<Record<string, { total: number; active: number }>>
> {
  const service = createServiceClient();
  const { data, error } = await service
    .from("interventions")
    .select("school_id, is_active");

  if (error) return { success: false, error: error.message };

  const result: Record<string, { total: number; active: number }> = {};
  for (const row of data ?? []) {
    const prev = result[row.school_id] ?? { total: 0, active: 0 };
    result[row.school_id] = {
      total: prev.total + 1,
      active: prev.active + (row.is_active ? 1 : 0),
    };
  }
  return { success: true, data: result };
}
