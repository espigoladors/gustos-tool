"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  quantificationSchema,
  type QuantificationFormData,
} from "@/lib/schemas/quantification";
import {
  getSchoolYearFromDate,
  getTrimesterFromDate,
} from "@/lib/utils/school-year";
import type { ActionResult } from "@/types";
import type { SupabaseClient } from "@supabase/supabase-js";

// ---- Validación de reglas de ingredientes por course_type ----
// Estas reglas se validan también en el schema Zod del cliente, pero las
// replicamos aquí para protección server-side antes de que el trigger SQL actúe.

function validateMenuIngredientRules(data: QuantificationFormData): string | null {
  if (data.moduleScope === "kitchen") return null; // sin menú

  const { garnish, dessert, bread } = data;

  // Primer y segundo plato: secundario OPCIONAL. La coherencia main↔secondary
  // (si se elige uno) la garantiza el trigger SQL check_menu_item_ingredient_coherence.

  // Guarnición, postre, pan: secundario debe ser null
  for (const course of [garnish, dessert, bread] as const) {
    if (course.secondaryIngredientId) {
      return "validation.secondary_not_allowed_static_course";
    }
  }

  return null;
}

// ---- Helpers compartidos save/update ----

function buildChildRows(recordId: string, data: QuantificationFormData) {
  type MenuRow = {
    daily_record_id: string;
    course_type: string;
    main_ingredient_id: string | null;
    portion_grams: number | null;
    secondary_ingredient_id: string | null;
  };

  const menuItems: MenuRow[] = [];
  const courses = [
    { key: "firstCourse" as const, type: "first_course" },
    { key: "secondCourse" as const, type: "second_course" },
    { key: "garnish" as const, type: "garnish" },
    { key: "dessert" as const, type: "dessert" },
    { key: "bread" as const, type: "bread" },
  ];
  for (const { key, type } of courses) {
    if (data.isSingleCourse && (key === "secondCourse" || key === "garnish")) {
      continue;
    }
    const course = data[key];
    if (course.mainIngredient || course.foodName || course.portionGrams > 0) {
      menuItems.push({
        daily_record_id: recordId,
        course_type: type,
        main_ingredient_id: course.mainIngredientId ?? null,
        portion_grams: course.portionGrams || null,
        secondary_ingredient_id: course.secondaryIngredientId ?? null,
      });
    }
  }

  const diningWasteRows = [
    {
      course_type: "first_course",
      waste_kg: data.plateFirst.kg,
      repetitions_count: data.plateFirst.repetitionsCount,
      repetitions_kg: data.plateFirst.repetitionsKg,
    },
    {
      course_type: "second_course_garnish",
      waste_kg: data.plateSecond.kg,
      repetitions_count: data.plateSecond.repetitionsCount,
      repetitions_kg: data.plateSecond.repetitionsKg,
    },
    {
      course_type: "dessert",
      waste_kg: data.plateDessert.kg,
      repetitions_count: data.plateDessert.repetitionsCount,
      repetitions_kg: data.plateDessert.repetitionsKg,
    },
    {
      course_type: "bread",
      waste_kg: data.plateBread.kg,
      repetitions_count: data.plateBread.repetitionsCount,
      repetitions_kg: data.plateBread.repetitionsKg,
    },
  ].map((row) => ({ daily_record_id: recordId, ...row }));

  // La donación pasa a vivir en daily_records por módulo (DARPA-08, migración 044);
  // ya no se escribe en kitchen_waste (sus columnas se conservan para histórico).
  const kitchenWasteRow = {
    daily_record_id: recordId,
    spoiled_food_kg: data.spoiledFoodKg,
    service_surplus_kg: data.serviceSurplusKg,
    spoiled_causes: data.spoiledCauses,
    spoiled_causes_other: data.spoiledCausesOther || null,
    surplus_causes: data.surplusCauses,
    surplus_causes_other: data.surplusCausesOther || null,
  };

  const diningCausesRow = {
    daily_record_id: recordId,
    causes: data.diningCauses,
    student_testimonials: data.studentTestimonials || null,
  };

  return { menuItems, diningWasteRows, kitchenWasteRow, diningCausesRow };
}

// Reemplaza TODOS los hijos del registro de forma ATÓMICA mediante una RPC de
// Postgres (replace_quantification_children, migración 036): borra y reinserta
// en una sola transacción. Sustituye al antiguo patrón borrar+reinsertar desde
// el cliente, que no era atómico y, combinado con la falta de DELETE en RLS para
// escuelas, generaba filas duplicadas. Junto a las UNIQUE constraints, la
// duplicación es ahora estructuralmente imposible.
async function replaceChildren(
  supabase: SupabaseClient,
  recordId: string,
  data: QuantificationFormData,
  userLocale = "es"
): Promise<{
  error: { message: string; code?: string; details?: string; hint?: string } | null;
}> {
  const { menuItems, diningWasteRows, kitchenWasteRow, diningCausesRow } =
    buildChildRows(recordId, data);

  const courseToFoodName: Record<string, string> = {
    first_course: data.firstCourse.foodName || "",
    second_course: data.secondCourse.foodName || "",
    garnish: data.garnish.foodName || "",
    dessert: data.dessert.foodName || "",
    bread: data.bread.foodName || "",
  };
  const menuTranslations = menuItems
    .map((m) => ({
      course_type: m.course_type,
      locale: userLocale,
      food_name: (courseToFoodName[m.course_type] ?? "").trim(),
    }))
    .filter((t) => t.food_name);

  const { error } = await supabase.rpc("replace_quantification_children", {
    p_record_id: recordId,
    p_menu_items: menuItems,
    p_kitchen: kitchenWasteRow,
    p_dining_waste: diningWasteRows,
    p_dining_causes: diningCausesRow,
    p_menu_translations: menuTranslations,
  });

  return {
    error: error
      ? {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        }
      : null,
  };
}

// Columnas de destino/donación del registro (BUG 01/DARPA-08 v2): valores
// únicos por registro capturados en el paso Cocina. Un registro solo-comedor
// (module_scope = "dining") no captura destino ni donación, así que se fuerzan
// a vacío aunque el usuario los rellenara antes de cambiar el ámbito.
function buildDestinationColumns(data: QuantificationFormData) {
  const isDiningOnly = data.moduleScope === "dining";
  return {
    kitchen_destination: isDiningOnly ? null : data.kitchenDestination || null,
    kitchen_donation_kg: isDiningOnly ? 0 : data.kitchenDonationKg,
    kitchen_donation_temperature: isDiningOnly
      ? null
      : data.kitchenDonationTemperature || null,
  };
}

// Resuelve el periodo de cuantificación por la FECHA DEL REGISTRO (no la de hoy).
// El periodId que llega del cliente se elige al cargar la página según la fecha
// actual (con fallback al periodo más reciente), así que si el usuario registra
// con otra fecha —o los periodos de la escuela se crearon después— el registro
// quedaría vinculado al periodo equivocado y la comparativa before/during/after
// del dashboard saldría mal (BUG 02 revisión socios).
async function resolvePeriodIdByDate(
  supabase: SupabaseClient,
  schoolId: string,
  recordDate: string,
  requestedPeriodId: string
): Promise<string> {
  const { data } = await supabase
    .from("quantification_periods")
    .select("id")
    .eq("school_id", schoolId)
    .lte("start_date", recordDate)
    .gte("end_date", recordDate)
    .order("start_date", { ascending: false });

  // Fecha fuera de todo rango → mantener el periodo recibido (fallback).
  if (!data?.length) return requestedPeriodId;
  // Si el periodo recibido ya contiene la fecha, respetarlo.
  if (data.some((p) => p.id === requestedPeriodId)) return requestedPeriodId;
  // Desempate determinista en solapes: el contenedor con start_date más reciente.
  return data[0].id;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Devuelve el `storage_path` de la escuela (carpeta base en el bucket "schools").
 * Si la columna está vacía, computa el fallback `schools/{slug}_{id}` (misma
 * convención que `createStorageFolders`) y la backfillea. Valida pertenencia.
 *
 * Lo consume el wizard para subir las fotos DIRECTAMENTE desde el navegador a
 * Supabase Storage (los `File` ya no pasan por el Server Action: el body de las
 * funciones de Vercel/Next no admite ficheros grandes).
 */
export async function getSchoolStoragePath(
  schoolId: string
): Promise<ActionResult<{ storagePath: string }>> {
  if (!z.string().uuid().safeParse(schoolId).success) {
    return { success: false, error: "invalid_id" };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "not_authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();
  if (!profile || (profile.role !== "superadmin" && profile.school_id !== schoolId)) {
    return { success: false, error: "forbidden" };
  }

  const { data: school } = await supabase
    .from("schools")
    .select("name, storage_path")
    .eq("id", schoolId)
    .single();
  if (!school) return { success: false, error: "record_not_found" };

  if (school.storage_path) {
    return { success: true, data: { storagePath: school.storage_path } };
  }

  const storagePath = `schools/${slugify(school.name)}_${schoolId}`;
  await supabase.from("schools").update({ storage_path: storagePath }).eq("id", schoolId);
  return { success: true, data: { storagePath } };
}

const recordPhotoMetaSchema = z.object({
  storage_path: z.string().min(1),
  file_name: z.string().min(1),
  file_size: z.number().int().nonnegative(),
  mime_type: z.string().min(1),
});

/**
 * Inserta en `record_photos` las filas de las fotos YA subidas (client-side) al
 * Storage. Payload pequeño (JSON). La RLS `photos_insert` exige que el registro
 * pertenezca a la escuela del usuario; lo validamos también explícitamente.
 */
export async function attachRecordPhotos(
  recordId: string,
  photos: { storage_path: string; file_name: string; file_size: number; mime_type: string }[]
): Promise<ActionResult<{ inserted: number }>> {
  if (!z.string().uuid().safeParse(recordId).success) {
    return { success: false, error: "invalid_id" };
  }
  const parsed = z.array(recordPhotoMetaSchema).safeParse(photos);
  if (!parsed.success) return { success: false, error: "Invalid form data" };
  if (parsed.data.length === 0) return { success: true, data: { inserted: 0 } };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "not_authenticated" };

  const { data: record } = await supabase
    .from("daily_records")
    .select("id, school_id")
    .eq("id", recordId)
    .single();
  if (!record) return { success: false, error: "record_not_found" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();
  if (!profile || (profile.role !== "superadmin" && profile.school_id !== record.school_id)) {
    return { success: false, error: "forbidden" };
  }

  const { error } = await supabase.from("record_photos").insert(
    parsed.data.map((p) => ({
      daily_record_id: recordId,
      storage_path: p.storage_path,
      file_name: p.file_name,
      file_size: p.file_size,
      mime_type: p.mime_type,
      module: "general" as const,
    }))
  );
  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/quantification/[id]", "page");
  return { success: true, data: { inserted: parsed.data.length } };
}

// ---- Crear cuantificación ----

export async function saveQuantification(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const schoolId = formData.get("schoolId") as string;
  const periodId = formData.get("periodId") as string;
  const rawData = formData.get("data") as string;
  const userLocale = (formData.get("locale") as string) || "es";

  if (!schoolId || !periodId || !rawData) {
    return { success: false, error: "Missing required fields" };
  }

  let data: QuantificationFormData;
  try {
    data = quantificationSchema.parse(JSON.parse(rawData));
  } catch {
    return { success: false, error: "Invalid form data" };
  }

  const menuRuleError = validateMenuIngredientRules(data);
  if (menuRuleError) {
    return { success: false, error: menuRuleError };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  // El periodo se resuelve por record_date (el del cliente es solo sugerencia inicial).
  const resolvedPeriodId = await resolvePeriodIdByDate(
    supabase,
    schoolId,
    data.date,
    periodId
  );

  const { data: record, error: recordError } = await supabase
    .from("daily_records")
    .insert({
      school_id: schoolId,
      period_id: resolvedPeriodId,
      record_date: data.date,
      shift_name: data.shift,
      module_scope: data.moduleScope,
      menu_description: data.menuDescription || null,
      is_single_course: data.isSingleCourse,
      kitchen_comments: data.kitchenComments || null,
      dining_comments: data.diningComments || null,
      // Destino/donación: valores ÚNICOS por registro, capturados en el paso
      // Cocina (BUG 01/DARPA-08 v2). Un registro solo-comedor no captura destino.
      // Las columnas dining_* y kitchen_destination_kg quedan como histórico y
      // ya no se escriben (sus DEFAULT en BD dejan los registros nuevos limpios).
      ...buildDestinationColumns(data),
      school_year: getSchoolYearFromDate(data.date),
      trimester: getTrimesterFromDate(data.date),
      total_diners: data.totalDiners,
      observations: data.observations || null,
      waste_destination_detail: data.wasteDestinationDetail || null,
      status: "completed",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (recordError) {
    console.error("[saveQuantification] daily_records INSERT failed", {
      schoolId,
      periodId,
      recordDate: data.date,
      code: recordError.code,
      message: recordError.message,
      details: recordError.details,
      hint: recordError.hint,
    });
    return { success: false, error: recordError.message };
  }

  const recordId = record.id;

  const { error: childError } = await replaceChildren(supabase, recordId, data, userLocale);

  if (childError) {
    console.error("[saveQuantification] replace_quantification_children failed (record rolled back)", {
      recordId,
      schoolId,
      code: childError.code,
      message: childError.message,
      details: childError.details,
      hint: childError.hint,
    });
    await supabase.from("daily_records").delete().eq("id", recordId);
    return {
      success: false,
      error: `Insert failed, record rolled back: ${childError.message}`,
    };
  }

  // Las fotos se suben aparte, directamente desde el navegador a Storage, y se
  // registran vía attachRecordPhotos (los File no caben en el body del Server Action).
  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/quantification/history", "page");
  return { success: true, data: { id: recordId } };
}

// ---- Editar cuantificación completa ----

export async function updateQuantification(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const recordId = (formData.get("recordId") as string | null)?.trim() ?? "";
  const schoolId = (formData.get("schoolId") as string | null)?.trim() ?? "";
  const periodId = (formData.get("periodId") as string | null)?.trim() ?? "";
  const rawData = formData.get("data") as string;
  const rawPhotosToRemove = formData.get("photosToRemove") as string | null;
  const userLocaleUpdate = (formData.get("locale") as string) || "es";

  if (!recordId || !schoolId || !periodId || !rawData) {
    console.error("[updateQuantification] Missing fields:", {
      recordId: !!recordId,
      schoolId: !!schoolId,
      periodId: !!periodId,
      rawData: !!rawData,
    });
    return { success: false, error: "Missing required fields" };
  }

  if (!z.string().uuid().safeParse(recordId).success) {
    console.error("[updateQuantification] invalid recordId:", JSON.stringify(recordId));
    return { success: false, error: "invalid_id" };
  }

  let data: QuantificationFormData;
  try {
    data = quantificationSchema.parse(JSON.parse(rawData));
  } catch {
    return { success: false, error: "Invalid form data" };
  }

  const menuRuleErrorUpdate = validateMenuIngredientRules(data);
  if (menuRuleErrorUpdate) {
    return { success: false, error: menuRuleErrorUpdate };
  }

  let photosToRemove: string[] = [];
  if (rawPhotosToRemove) {
    try {
      const parsed = JSON.parse(rawPhotosToRemove);
      if (Array.isArray(parsed)) {
        photosToRemove = parsed.filter((p): p is string => typeof p === "string");
      }
    } catch {
      photosToRemove = [];
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "not_authenticated" };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("daily_records")
    .select("id, school_id")
    .eq("id", recordId)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "record_not_found" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    (profile.role !== "superadmin" && profile.school_id !== existing.school_id)
  ) {
    return { success: false, error: "forbidden" };
  }

  // El periodo se re-resuelve por record_date: editar la fecha re-encaja el
  // registro en su periodo correcto (antes el UPDATE ni siquiera escribía period_id).
  const resolvedPeriodId = await resolvePeriodIdByDate(
    supabase,
    existing.school_id,
    data.date,
    periodId
  );

  // 1. Update parent
  const { error: updateError } = await supabase
    .from("daily_records")
    .update({
      period_id: resolvedPeriodId,
      record_date: data.date,
      shift_name: data.shift,
      module_scope: data.moduleScope,
      menu_description: data.menuDescription || null,
      is_single_course: data.isSingleCourse,
      kitchen_comments: data.kitchenComments || null,
      dining_comments: data.diningComments || null,
      // Destino/donación únicos por registro (ver saveQuantification). Las
      // columnas dining_* NO están en el payload: los valores históricos
      // sobreviven a cualquier edición (protección estructural).
      ...buildDestinationColumns(data),
      school_year: getSchoolYearFromDate(data.date),
      trimester: getTrimesterFromDate(data.date),
      total_diners: data.totalDiners,
      observations: data.observations || null,
      waste_destination_detail: data.wasteDestinationDetail || null,
    })
    .eq("id", recordId);

  if (updateError) {
    console.error("[updateQuantification] daily_records UPDATE failed", {
      recordId,
      code: updateError.code,
      message: updateError.message,
      details: updateError.details,
      hint: updateError.hint,
    });
    return { success: false, error: updateError.message };
  }

  // 2. Reemplazar hijos de forma atómica (borra + reinserta en una transacción)
  const { error: childError } = await replaceChildren(supabase, recordId, data, userLocaleUpdate);
  if (childError) {
    console.error("[updateQuantification] replace_quantification_children failed", {
      recordId,
      code: childError.code,
      message: childError.message,
      details: childError.details,
      hint: childError.hint,
    });
    return {
      success: false,
      error: `Update failed reinserting children: ${childError.message}`,
    };
  }

  // 3. Borrar fotos marcadas
  if (photosToRemove.length > 0) {
    await supabase.storage.from("schools").remove(photosToRemove);
    await supabase
      .from("record_photos")
      .delete()
      .eq("daily_record_id", recordId)
      .in("storage_path", photosToRemove);
  }

  // 4. Las fotos nuevas se suben aparte (client-side → Storage) y se registran
  //    vía attachRecordPhotos. El borrado de fotos marcadas se hace arriba (payload pequeño).
  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/quantification/history", "page");
  revalidatePath("/[locale]/quantification/[id]", "page");
  return { success: true, data: { id: recordId } };
}

// ---- Eliminar cuantificación ----

export async function deleteDailyRecord(
  recordId: string
): Promise<ActionResult<{ id: string }>> {
  const cleanId = recordId?.trim() ?? "";
  if (!z.string().uuid().safeParse(cleanId).success) {
    console.error("[deleteDailyRecord] invalid recordId:", JSON.stringify(recordId));
    return { success: false, error: "invalid_id" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "not_authenticated" };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("daily_records")
    .select("id, school_id")
    .eq("id", cleanId)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "record_not_found" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, school_id")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    (profile.role !== "superadmin" && profile.school_id !== existing.school_id)
  ) {
    return { success: false, error: "forbidden" };
  }

  // Borrar fotos del Storage antes del delete en BD
  const { data: photos } = await supabase
    .from("record_photos")
    .select("storage_path")
    .eq("daily_record_id", cleanId);

  if (photos && photos.length > 0) {
    const paths = photos.map((p) => p.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from("schools").remove(paths);
    }
  }

  // Cascade delete se encarga de menu_items, kitchen_waste, dining_waste,
  // dining_causes y record_photos.
  const { error: deleteError } = await supabase
    .from("daily_records")
    .delete()
    .eq("id", cleanId);

  if (deleteError) {
    return { success: false, error: deleteError.message };
  }

  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/quantification/history", "page");
  return { success: true, data: { id: recordId } };
}
