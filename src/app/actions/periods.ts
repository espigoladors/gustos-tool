"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  createPeriodSchema,
  updatePeriodSchema,
  type CreatePeriodInput,
  type UpdatePeriodInput,
} from "@/lib/schemas/school";
import {
  getSchoolYearFromDate,
  getTrimesterFromDate,
} from "@/lib/utils/school-year";
import type { ActionResult, QuantificationPeriod } from "@/types";

/**
 * Crea un periodo de cuantificación para una escuela.
 * Solo superadmin (forzado por RLS `periods_insert WITH CHECK (is_superadmin())`).
 * `school_year` y `trimester` se derivan de la fecha de inicio.
 */
export async function createSchoolPeriod(
  input: CreatePeriodInput
): Promise<ActionResult<QuantificationPeriod>> {
  const parsed = createPeriodSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { schoolId, periodType, startDate, endDate } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("quantification_periods")
    .insert({
      school_id: schoolId,
      period_type: periodType,
      start_date: startDate,
      end_date: endDate,
      school_year: getSchoolYearFromDate(startDate),
      trimester: getTrimesterFromDate(startDate),
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Re-encajar registros existentes cuya fecha caiga en el nuevo periodo
  // (migración 047). No bloquea la operación si falla.
  const { error: reconcileError } = await supabase.rpc(
    "reconcile_record_periods",
    { p_school_id: schoolId }
  );
  if (reconcileError) {
    console.error("[createSchoolPeriod] reconcile_record_periods failed", reconcileError);
  }

  revalidatePath(`/admin/schools/${schoolId}`);
  return { success: true, data };
}

/**
 * Actualiza un periodo existente. Re-deriva `school_year` y `trimester` si cambian las fechas.
 */
export async function updateSchoolPeriod(
  input: UpdatePeriodInput
): Promise<ActionResult<QuantificationPeriod>> {
  const parsed = updatePeriodSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { id, schoolId, periodType, startDate, endDate } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("quantification_periods")
    .update({
      period_type: periodType,
      start_date: startDate,
      end_date: endDate,
      school_year: getSchoolYearFromDate(startDate),
      trimester: getTrimesterFromDate(startDate),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Al cambiar las fechas del periodo, re-encajar los registros de la escuela
  // (migración 047). No bloquea la operación si falla.
  const { error: reconcileError } = await supabase.rpc(
    "reconcile_record_periods",
    { p_school_id: schoolId }
  );
  if (reconcileError) {
    console.error("[updateSchoolPeriod] reconcile_record_periods failed", reconcileError);
  }

  revalidatePath(`/admin/schools/${schoolId}`);
  return { success: true, data };
}

/**
 * Elimina un periodo. IMPORTANTE: `daily_records.period_id` es `ON DELETE CASCADE`,
 * así que borrar un periodo con cuantificaciones las eliminaría en cascada. Por eso
 * bloqueamos el borrado si existen registros asociados (código de error "has_records").
 */
export async function deleteSchoolPeriod(
  id: string,
  schoolId: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { count, error: countError } = await supabase
    .from("daily_records")
    .select("id", { count: "exact", head: true })
    .eq("period_id", id);

  if (countError) {
    return { success: false, error: countError.message };
  }

  if ((count ?? 0) > 0) {
    return { success: false, error: "has_records" };
  }

  const { error } = await supabase
    .from("quantification_periods")
    .delete()
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/admin/schools/${schoolId}`);
  return { success: true, data: undefined };
}
