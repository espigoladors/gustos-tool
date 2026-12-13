"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type {
  ActionResult,
  IngredientCourseType,
  IngredientMain,
  IngredientMainTranslation,
  IngredientMainWithChildren,
  IngredientSecondary,
  IngredientSecondaryTranslation,
  IngredientSecondaryWithParents,
  IngredientsLocale,
} from "@/types";

// -------------------------------------------------------
// Helper: verificar superadmin
// -------------------------------------------------------
async function requireSuperadmin(): Promise<
  { ok: true; userId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "No autenticado" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "superadmin") {
    return { ok: false, error: "Acceso denegado: se requiere rol superadmin" };
  }
  return { ok: true, userId: user.id };
}

// -------------------------------------------------------
// Helpers de ensamblaje
// -------------------------------------------------------
function assembleMain(
  rows: { id: string; slug: string; is_active: boolean; display_order: number; course_types: IngredientCourseType[] | null; created_at: string; updated_at: string }[],
  translations: IngredientMainTranslation[]
): IngredientMain[] {
  return rows.map((r) => ({
    ...r,
    course_types: r.course_types ?? [],
    translations: translations.filter((t) => t.ingredient_main_id === r.id),
  }));
}

function assembleSecondary(
  rows: { id: string; slug: string | null; is_active: boolean; display_order: number; created_at: string; updated_at: string }[],
  translations: IngredientSecondaryTranslation[]
): IngredientSecondary[] {
  return rows.map((r) => ({
    ...r,
    translations: translations.filter((t) => t.ingredient_secondary_id === r.id),
  }));
}

// -------------------------------------------------------
// LECTURA
// -------------------------------------------------------

export async function listMainIngredients(
  opts: { onlyActive?: boolean } = {}
): Promise<ActionResult<IngredientMain[]>> {
  const supabase = await createClient();
  let q = supabase
    .from("ingredients_main")
    .select("id, slug, is_active, display_order, course_types, created_at, updated_at")
    .order("display_order", { ascending: true });
  if (opts.onlyActive) q = q.eq("is_active", true);

  const { data: rows, error } = await q;
  if (error) return { success: false, error: error.message };
  if (!rows || rows.length === 0) return { success: true, data: [] };

  const ids = rows.map((r) => r.id);
  const { data: translations, error: tError } = await supabase
    .from("ingredients_main_translations")
    .select("*")
    .in("ingredient_main_id", ids);
  if (tError) return { success: false, error: tError.message };

  return {
    success: true,
    data: assembleMain(rows, (translations ?? []) as IngredientMainTranslation[]),
  };
}

export async function listSecondaryIngredients(
  opts: { onlyActive?: boolean } = {}
): Promise<ActionResult<IngredientSecondary[]>> {
  const supabase = await createClient();
  let q = supabase
    .from("ingredients_secondary")
    .select("id, slug, is_active, display_order, created_at, updated_at")
    .order("display_order", { ascending: true });
  if (opts.onlyActive) q = q.eq("is_active", true);

  const { data: rows, error } = await q;
  if (error) return { success: false, error: error.message };
  if (!rows || rows.length === 0) return { success: true, data: [] };

  const ids = rows.map((r) => r.id);
  const { data: translations, error: tError } = await supabase
    .from("ingredients_secondary_translations")
    .select("*")
    .in("ingredient_secondary_id", ids);
  if (tError) return { success: false, error: tError.message };

  return {
    success: true,
    data: assembleSecondary(rows, (translations ?? []) as IngredientSecondaryTranslation[]),
  };
}

/**
 * Devuelve todos los principales activos con sus secundarios activos anidados.
 * Query optimizada: dos queries + ensamblaje en JS.
 */
export async function listAllIngredientsForDropdowns(): Promise<
  ActionResult<IngredientMainWithChildren[]>
> {
  const supabase = await createClient();

  const [mainRes, secondaryRes, assocRes, mainTRes, secondaryTRes] =
    await Promise.all([
      supabase
        .from("ingredients_main")
        .select("id, slug, is_active, display_order, course_types, created_at, updated_at")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
      supabase
        .from("ingredients_secondary")
        .select("id, slug, is_active, display_order, created_at, updated_at")
        .eq("is_active", true),
      supabase
        .from("ingredient_main_secondary_associations")
        .select("main_ingredient_id, secondary_ingredient_id, display_order")
        .order("display_order", { ascending: true }),
      supabase
        .from("ingredients_main_translations")
        .select("*"),
      supabase
        .from("ingredients_secondary_translations")
        .select("*"),
    ]);

  if (mainRes.error) return { success: false, error: mainRes.error.message };
  if (secondaryRes.error) return { success: false, error: secondaryRes.error.message };
  if (assocRes.error) return { success: false, error: assocRes.error.message };
  if (mainTRes.error) return { success: false, error: mainTRes.error.message };
  if (secondaryTRes.error) return { success: false, error: secondaryTRes.error.message };

  const mains = assembleMain(
    mainRes.data ?? [],
    (mainTRes.data ?? []) as IngredientMainTranslation[]
  );
  const secondariesMap = new Map(
    assembleSecondary(
      secondaryRes.data ?? [],
      (secondaryTRes.data ?? []) as IngredientSecondaryTranslation[]
    ).map((s) => [s.id, s])
  );

  const result: IngredientMainWithChildren[] = mains.map((main) => {
    const assocs = (assocRes.data ?? []).filter(
      (a) => a.main_ingredient_id === main.id
    );
    const secondaries = assocs
      .map((a) => {
        const s = secondariesMap.get(a.secondary_ingredient_id);
        if (!s) return null;
        return { ...s, association_display_order: a.display_order };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
    return { ...main, secondaries };
  });

  return { success: true, data: result };
}

export async function getMainIngredientById(
  id: string
): Promise<ActionResult<IngredientMain>> {
  const supabase = await createClient();
  const [rowRes, tRes] = await Promise.all([
    supabase
      .from("ingredients_main")
      .select("id, slug, is_active, display_order, course_types, created_at, updated_at")
      .eq("id", id)
      .single(),
    supabase
      .from("ingredients_main_translations")
      .select("*")
      .eq("ingredient_main_id", id),
  ]);
  if (rowRes.error || !rowRes.data)
    return { success: false, error: rowRes.error?.message ?? "No encontrado" };

  return {
    success: true,
    data: {
      ...rowRes.data,
      course_types: (rowRes.data.course_types ?? []) as IngredientCourseType[],
      translations: (tRes.data ?? []) as IngredientMainTranslation[],
    },
  };
}

export async function getSecondaryIngredientById(
  id: string
): Promise<ActionResult<IngredientSecondaryWithParents>> {
  const supabase = await createClient();
  const [rowRes, tRes, assocRes] = await Promise.all([
    supabase
      .from("ingredients_secondary")
      .select("id, slug, is_active, display_order, created_at, updated_at")
      .eq("id", id)
      .single(),
    supabase
      .from("ingredients_secondary_translations")
      .select("*")
      .eq("ingredient_secondary_id", id),
    supabase
      .from("ingredient_main_secondary_associations")
      .select(`
        main_ingredient_id,
        ingredients_main (slug, ingredients_main_translations (locale, name))
      `)
      .eq("secondary_ingredient_id", id),
  ]);
  if (rowRes.error || !rowRes.data)
    return { success: false, error: rowRes.error?.message ?? "No encontrado" };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parents = (assocRes.data ?? []).map((a: any) => ({
    main_ingredient_id: a.main_ingredient_id,
    main_ingredient_slug: a.ingredients_main?.slug ?? null,
    main_ingredient_name_es:
      a.ingredients_main?.ingredients_main_translations?.find(
        (t: { locale: string; name: string }) => t.locale === "es"
      )?.name ?? "",
  }));

  return {
    success: true,
    data: {
      ...rowRes.data,
      translations: (tRes.data ?? []) as IngredientSecondaryTranslation[],
      parents,
    },
  };
}

export async function listAssociationsForSecondary(
  secondaryId: string
): Promise<ActionResult<string[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ingredient_main_secondary_associations")
    .select("main_ingredient_id")
    .eq("secondary_ingredient_id", secondaryId);
  if (error) return { success: false, error: error.message };
  return { success: true, data: (data ?? []).map((r) => r.main_ingredient_id) };
}

export async function listAssociationsForMain(
  mainId: string
): Promise<ActionResult<{ secondary_ingredient_id: string; display_order: number }[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ingredient_main_secondary_associations")
    .select("secondary_ingredient_id, display_order")
    .eq("main_ingredient_id", mainId)
    .order("display_order", { ascending: true });
  if (error) return { success: false, error: error.message };
  return { success: true, data: data ?? [] };
}

// -------------------------------------------------------
// MUTACIONES — PRINCIPALES
// -------------------------------------------------------

function slugifyIngredient(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export async function createMainIngredient(input: {
  slug?: string;
  display_order?: number;
  is_active?: boolean;
  course_types?: IngredientCourseType[];
  translation_es: string;
  translation_ca?: string;
  translation_eu?: string;
  translation_en?: string;
}): Promise<ActionResult<IngredientMain>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!input.translation_es.trim()) {
    return { success: false, error: "La traducción en español es obligatoria" };
  }

  const service = createServiceClient();

  // Auto-generar slug desde la traducción EN si está, sino desde ES
  const baseSlug =
    input.slug?.trim() ||
    slugifyIngredient(input.translation_en?.trim() || input.translation_es.trim());

  const { data: row, error: rowError } = await service
    .from("ingredients_main")
    .insert({
      slug: baseSlug,
      display_order: input.display_order ?? 0,
      is_active: input.is_active ?? true,
      course_types: input.course_types ?? [],
    })
    .select("id, slug, is_active, display_order, course_types, created_at, updated_at")
    .single();

  if (rowError || !row) {
    return { success: false, error: rowError?.message ?? "Error al crear el ingrediente" };
  }

  const translations = [
    { locale: "es" as IngredientsLocale, name: input.translation_es.trim() },
    ...(input.translation_ca?.trim() ? [{ locale: "ca" as IngredientsLocale, name: input.translation_ca.trim() }] : []),
    ...(input.translation_eu?.trim() ? [{ locale: "eu" as IngredientsLocale, name: input.translation_eu.trim() }] : []),
    ...(input.translation_en?.trim() ? [{ locale: "en" as IngredientsLocale, name: input.translation_en.trim() }] : []),
  ];

  const { data: tRows, error: tError } = await service
    .from("ingredients_main_translations")
    .insert(translations.map((t) => ({ ingredient_main_id: row.id, ...t })))
    .select();

  if (tError) {
    await service.from("ingredients_main").delete().eq("id", row.id);
    return { success: false, error: tError.message };
  }

  revalidatePath("/[locale]/admin/ingredients", "page");
  return {
    success: true,
    data: { ...row, translations: (tRows ?? []) as IngredientMainTranslation[] },
  };
}

export async function updateMainIngredient(
  id: string,
  input: { slug?: string; display_order?: number; is_active?: boolean; course_types?: IngredientCourseType[] }
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_main")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function upsertMainIngredientTranslation(
  id: string,
  locale: IngredientsLocale,
  name: string
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es" && !name.trim()) {
    return { success: false, error: "La traducción en español no puede estar vacía" };
  }

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_main_translations")
    .upsert(
      { ingredient_main_id: id, locale, name: name.trim() },
      { onConflict: "ingredient_main_id,locale" }
    );

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function deleteMainIngredientTranslation(
  id: string,
  locale: IngredientsLocale
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es") {
    return {
      success: false,
      error: "No se puede eliminar la traducción en español. Elimine el ingrediente completo.",
    };
  }

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_main_translations")
    .delete()
    .eq("ingredient_main_id", id)
    .eq("locale", locale);

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function deleteMainIngredient(
  id: string
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { count } = await supabase
    .from("menu_items")
    .select("id", { count: "exact", head: true })
    .eq("main_ingredient_id", id);

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: `No se puede eliminar: ${count} plato(s) de registros diarios hacen referencia a este ingrediente. Primero modifica esos registros.`,
    };
  }

  const service = createServiceClient();
  const { error } = await service.from("ingredients_main").delete().eq("id", id);
  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

// -------------------------------------------------------
// MUTACIONES — SECUNDARIOS
// -------------------------------------------------------

export async function createSecondaryIngredient(input: {
  slug?: string | null;
  display_order?: number;
  is_active?: boolean;
  translation_es: string;
  translation_ca?: string;
  translation_eu?: string;
  translation_en?: string;
  associated_main_ids?: string[];
}): Promise<ActionResult<IngredientSecondary>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!input.translation_es.trim()) {
    return { success: false, error: "La traducción en español es obligatoria" };
  }

  const service = createServiceClient();

  const { data: row, error: rowError } = await service
    .from("ingredients_secondary")
    .insert({
      slug: input.slug?.trim() ?? null,
      display_order: input.display_order ?? 0,
      is_active: input.is_active ?? true,
    })
    .select("id, slug, is_active, display_order, created_at, updated_at")
    .single();

  if (rowError || !row) {
    return { success: false, error: rowError?.message ?? "Error al crear el ingrediente" };
  }

  const translations = [
    { locale: "es" as IngredientsLocale, name: input.translation_es.trim() },
    ...(input.translation_ca?.trim() ? [{ locale: "ca" as IngredientsLocale, name: input.translation_ca.trim() }] : []),
    ...(input.translation_eu?.trim() ? [{ locale: "eu" as IngredientsLocale, name: input.translation_eu.trim() }] : []),
    ...(input.translation_en?.trim() ? [{ locale: "en" as IngredientsLocale, name: input.translation_en.trim() }] : []),
  ];

  const { data: tRows, error: tError } = await service
    .from("ingredients_secondary_translations")
    .insert(translations.map((t) => ({ ingredient_secondary_id: row.id, ...t })))
    .select();

  if (tError) {
    await service.from("ingredients_secondary").delete().eq("id", row.id);
    return { success: false, error: tError.message };
  }

  // Crear asociaciones inmediatas si se proporcionaron
  if (input.associated_main_ids && input.associated_main_ids.length > 0) {
    const assocs = input.associated_main_ids.map((mainId, i) => ({
      main_ingredient_id: mainId,
      secondary_ingredient_id: row.id,
      display_order: (i + 1) * 10,
    }));
    await service
      .from("ingredient_main_secondary_associations")
      .insert(assocs)
      .select();
  }

  revalidatePath("/[locale]/admin/ingredients", "page");
  return {
    success: true,
    data: { ...row, translations: (tRows ?? []) as IngredientSecondaryTranslation[] },
  };
}

export async function updateSecondaryIngredient(
  id: string,
  input: { slug?: string | null; display_order?: number; is_active?: boolean }
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_secondary")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function upsertSecondaryIngredientTranslation(
  id: string,
  locale: IngredientsLocale,
  name: string
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es" && !name.trim()) {
    return { success: false, error: "La traducción en español no puede estar vacía" };
  }

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_secondary_translations")
    .upsert(
      { ingredient_secondary_id: id, locale, name: name.trim() },
      { onConflict: "ingredient_secondary_id,locale" }
    );

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function deleteSecondaryIngredientTranslation(
  id: string,
  locale: IngredientsLocale
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  if (locale === "es") {
    return {
      success: false,
      error: "No se puede eliminar la traducción en español. Elimine el ingrediente completo.",
    };
  }

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_secondary_translations")
    .delete()
    .eq("ingredient_secondary_id", id)
    .eq("locale", locale);

  if (error) return { success: false, error: error.message };
  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function deleteSecondaryIngredient(
  id: string
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const supabase = await createClient();
  const { count } = await supabase
    .from("menu_items")
    .select("id", { count: "exact", head: true })
    .eq("secondary_ingredient_id", id);

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: `No se puede eliminar: ${count} plato(s) de registros diarios hacen referencia a este ingrediente.`,
    };
  }

  const service = createServiceClient();
  const { error } = await service
    .from("ingredients_secondary")
    .delete()
    .eq("id", id);
  if (error) return { success: false, error: error.message };

  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

// -------------------------------------------------------
// MUTACIONES — ASOCIACIONES
// -------------------------------------------------------

export async function setAssociationsForMain(
  mainId: string,
  secondaryIdsWithOrder: { secondary_ingredient_id: string; display_order: number }[]
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();

  // DELETE + INSERT dentro de una transacción lógica (no hay rollback explícito en Supabase JS)
  const { error: delError } = await service
    .from("ingredient_main_secondary_associations")
    .delete()
    .eq("main_ingredient_id", mainId);
  if (delError) return { success: false, error: delError.message };

  if (secondaryIdsWithOrder.length > 0) {
    const { error: insError } = await service
      .from("ingredient_main_secondary_associations")
      .insert(
        secondaryIdsWithOrder.map((item) => ({
          main_ingredient_id: mainId,
          secondary_ingredient_id: item.secondary_ingredient_id,
          display_order: item.display_order,
        }))
      );
    if (insError) return { success: false, error: insError.message };
  }

  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}

export async function setAssociationsForSecondary(
  secondaryId: string,
  mainIds: string[]
): Promise<ActionResult<void>> {
  const auth = await requireSuperadmin();
  if (!auth.ok) return { success: false, error: auth.error };

  const service = createServiceClient();

  const { error: delError } = await service
    .from("ingredient_main_secondary_associations")
    .delete()
    .eq("secondary_ingredient_id", secondaryId);
  if (delError) return { success: false, error: delError.message };

  if (mainIds.length > 0) {
    const { error: insError } = await service
      .from("ingredient_main_secondary_associations")
      .insert(
        mainIds.map((mainId, i) => ({
          main_ingredient_id: mainId,
          secondary_ingredient_id: secondaryId,
          display_order: (i + 1) * 10,
        }))
      );
    if (insError) return { success: false, error: insError.message };
  }

  revalidatePath("/[locale]/admin/ingredients", "page");
  return { success: true, data: undefined };
}
