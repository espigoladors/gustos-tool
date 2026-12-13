"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  periodTemplateSchema,
  type PeriodTemplateInput,
} from "@/lib/schemas/school";
import {
  getSchoolYearFromDate,
  getTrimesterFromDate,
} from "@/lib/utils/school-year";
import type { ActionResult, PeriodTemplate } from "@/types";

/** Lista todas las plantillas de periodos (curso → before/during/after). */
export async function listPeriodTemplates(): Promise<PeriodTemplate[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("period_templates")
    .select("*")
    .order("school_year", { ascending: false })
    .order("start_date", { ascending: true });
  return data ?? [];
}

/**
 * Crea o actualiza una plantilla (única por curso + tipo).
 * Solo superadmin (forzado por RLS `period_templates_insert/update`).
 */
export async function upsertPeriodTemplate(
  input: PeriodTemplateInput
): Promise<ActionResult<PeriodTemplate>> {
  const parsed = periodTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { schoolYear, periodType, startDate, endDate } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("period_templates")
    .upsert(
      {
        school_year: schoolYear,
        period_type: periodType,
        start_date: startDate,
        end_date: endDate,
      },
      { onConflict: "school_year,period_type" }
    )
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/periods");
  return { success: true, data };
}

/** Elimina una plantilla. No afecta a los periodos ya materializados en escuelas. */
export async function deletePeriodTemplate(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("period_templates")
    .delete()
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/periods");
  return { success: true, data: undefined };
}

/**
 * Materializa las plantillas en `quantification_periods` para una escuela.
 * Crea SOLO los periodos que faltan (no sobrescribe los existentes), para no
 * pisar las fechas reales históricas. El curso se deriva de `start_date` (no de
 * la columna `school_year`, que está inconsistente en datos importados) para
 * que la deduplicación sea fiable. Devuelve cuántos periodos se crearon.
 *
 * @param schoolYear si se indica, solo materializa ese curso; si no, todos.
 */
export async function materializeTemplatesForSchool(
  schoolId: string,
  schoolYear?: string
): Promise<number> {
  const supabase = await createClient();

  let tplQuery = supabase.from("period_templates").select("*");
  if (schoolYear) tplQuery = tplQuery.eq("school_year", schoolYear);
  const { data: templates } = await tplQuery;
  if (!templates || templates.length === 0) return 0;

  const { data: existing } = await supabase
    .from("quantification_periods")
    .select("start_date, period_type")
    .eq("school_id", schoolId);

  const existingKeys = new Set(
    (existing ?? []).map(
      (p) => `${getSchoolYearFromDate(p.start_date)}|${p.period_type}`
    )
  );

  const toInsert = templates
    .filter(
      (tpl) =>
        !existingKeys.has(
          `${getSchoolYearFromDate(tpl.start_date)}|${tpl.period_type}`
        )
    )
    .map((tpl) => ({
      school_id: schoolId,
      period_type: tpl.period_type,
      start_date: tpl.start_date,
      end_date: tpl.end_date,
      school_year: getSchoolYearFromDate(tpl.start_date),
      trimester: getTrimesterFromDate(tpl.start_date),
    }));

  if (toInsert.length === 0) return 0;

  const { error } = await supabase
    .from("quantification_periods")
    .insert(toInsert);
  if (error) {
    throw new Error(error.message);
  }

  // Los periodos pueden crearse DESPUÉS de que existan registros (caso BUG 02):
  // re-encajar los registros de la escuela en sus periodos correctos
  // (migración 047). No bloquea la materialización si falla.
  const { error: reconcileError } = await supabase.rpc(
    "reconcile_record_periods",
    { p_school_id: schoolId }
  );
  if (reconcileError) {
    console.error(
      "[materializeTemplatesForSchool] reconcile_record_periods failed",
      reconcileError
    );
  }

  return toInsert.length;
}

/**
 * Aplica las plantillas (de un curso, o de todos) a TODAS las escuelas,
 * creando los periodos que falten en cada una. Devuelve el total creado y
 * cuántas escuelas se vieron afectadas.
 */
export async function applyTemplatesToAllSchools(
  schoolYear?: string
): Promise<ActionResult<{ created: number; schools: number }>> {
  const supabase = await createClient();
  const { data: schools, error } = await supabase
    .from("schools")
    .select("id");
  if (error) {
    return { success: false, error: error.message };
  }

  let created = 0;
  let affected = 0;
  for (const s of schools ?? []) {
    try {
      const n = await materializeTemplatesForSchool(s.id, schoolYear);
      created += n;
      if (n > 0) affected++;
    } catch (e) {
      console.error("[applyTemplatesToAllSchools] error for school", s.id, e);
    }
  }

  revalidatePath("/admin/periods");
  return { success: true, data: { created, schools: affected } };
}
