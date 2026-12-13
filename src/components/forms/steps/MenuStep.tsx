"use client";

import { useFormContext, Controller, useWatch } from "react-hook-form";
import { useTranslations, useLocale } from "next-intl";
import { useCallback } from "react";
import { UtensilsCrossed, Salad, IceCream, Wheat } from "lucide-react";
import { toast } from "sonner";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { getIngredientName } from "@/lib/ingredients/locale-fallback";
import type { QuantificationFormData } from "@/lib/schemas/quantification";
import type {
  IngredientCourseType,
  IngredientMainWithChildren,
  IngredientsLocale,
} from "@/types";

type CourseFieldPrefix = "firstCourse" | "secondCourse" | "garnish" | "dessert" | "bread";

// Sentinel para la opción "sin selección" en cursos OPCIONALES (base-ui no
// admite "" como value de item). Al elegirla se limpia el campo.
const NONE_VALUE = "__none__";

// ── Selector encadenado (1º y 2º plato) ─────────────────────────────────────
//
// Reglas:
//   first_course  — secundario OPCIONAL; solo se renderiza si el principal
//                   tiene asociaciones en BD (secondaryRequired=false)
//   second_course — secundario OPCIONAL; solo se renderiza si el principal
//                   tiene asociaciones en BD (secondaryRequired=false)

interface ChainedCourseRowProps {
  icon: React.ReactNode;
  title: string;
  fieldPrefix: "firstCourse" | "secondCourse";
  ingredientsData: IngredientMainWithChildren[];
  locale: string;
  secondaryRequired: boolean;
  showPortion?: boolean;
}

function ChainedCourseRow({
  icon,
  title,
  fieldPrefix,
  ingredientsData,
  locale,
  secondaryRequired,
  showPortion = true,
}: ChainedCourseRowProps) {
  const t = useTranslations();
  const { control, setValue, getValues, formState: { errors } } = useFormContext<QuantificationFormData>();
  const preferredLocale = (["es", "ca", "eu", "en"].includes(locale) ? locale : "es") as IngredientsLocale;

  const mainIngredient = useWatch({ control, name: `${fieldPrefix}.mainIngredient` });

  const selectedMain = ingredientsData.find((m) => m.slug === mainIngredient);
  const secondaries = selectedMain?.secondaries ?? [];

  // Mostrar secundario si: es obligatorio, O si el principal tiene asociaciones
  const showSecondary = secondaryRequired || secondaries.length > 0;

  const mainIngredientError = (errors[fieldPrefix] as { mainIngredient?: { message: string } } | undefined)?.mainIngredient;
  const secondaryError = (errors[fieldPrefix] as { secondaryIngredientId?: { message: string } } | undefined)?.secondaryIngredientId;

  const handleMainChange = useCallback(
    (slug: string | null) => {
      if (!slug) return;
      const main = ingredientsData.find((m) => m.slug === slug);
      const prevSecondary = getValues(`${fieldPrefix}.secondaryIngredientId`);

      setValue(`${fieldPrefix}.mainIngredient`, slug, { shouldValidate: true });
      setValue(`${fieldPrefix}.mainIngredientId`, main?.id ?? null);

      if (prevSecondary) {
        setValue(`${fieldPrefix}.secondaryIngredientId`, null);
        toast.info(t("quantification.step2.secondaryResetToast"));
      }
    },
    [fieldPrefix, ingredientsData, getValues, setValue, t]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-sm font-medium text-gustos-primary">{title}</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Ingrediente principal */}
        <div className="space-y-1">
          <Label className="text-[13px] font-medium text-[#333333]">
            {t("quantification.step2.mainIngredientLabel")}
          </Label>
          <Controller
            name={`${fieldPrefix}.mainIngredient`}
            control={control}
            render={({ field }) => (
              <Select value={field.value ?? ""} onValueChange={handleMainChange}>
                <SelectTrigger className={`w-full ${mainIngredientError ? "border-[#EB5757]" : ""}`}>
                  <SelectValue placeholder={t("quantification.step2.mainIngredientPlaceholder")}>
                    {(value) => {
                      const m = ingredientsData.find((m) => m.slug === value);
                      return m
                        ? getIngredientName(m, preferredLocale)
                        : t("quantification.step2.mainIngredientPlaceholder");
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ingredientsData.map((m) => (
                    <SelectItem key={m.id} value={m.slug}>
                      {getIngredientName(m, preferredLocale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {mainIngredientError && (
            <p className="text-[11px] text-[#EB5757]">{mainIngredientError.message}</p>
          )}
        </div>

        {/* Ingrediente secundario — solo si aplica */}
        {showSecondary && (
          <div className="space-y-1">
            <Label className="text-[13px] font-medium text-[#333333]">
              {t("quantification.step2.secondaryIngredientLabel")}
              {secondaryRequired && <span className="ml-1 text-[#EB5757]">*</span>}
            </Label>
            <Controller
              name={`${fieldPrefix}.secondaryIngredientId`}
              control={control}
              render={({ field }) => {
                const isDisabled = !mainIngredient || secondaries.length === 0;

                return (
                  <div className="space-y-1">
                    <Select
                      value={field.value ?? "null"}
                      onValueChange={(v) => field.onChange(v === "null" ? null : v)}
                      disabled={isDisabled}
                    >
                      <SelectTrigger className={`w-full ${secondaryError ? "border-[#EB5757]" : ""}`}>
                        <SelectValue
                          placeholder={
                            isDisabled
                              ? t("quantification.step2.secondaryIngredientPlaceholder")
                              : t("quantification.step2.secondaryIngredientNoneOption")
                          }
                        >
                          {(value) => {
                            if (!value || value === "null") {
                              return isDisabled
                                ? t("quantification.step2.secondaryIngredientPlaceholder")
                                : t("quantification.step2.secondaryIngredientNoneOption");
                            }
                            const s = secondaries.find((s) => s.id === value);
                            return s ? getIngredientName(s, preferredLocale) : value;
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {!secondaryRequired && (
                          <SelectItem value="null">
                            {t("quantification.step2.secondaryIngredientNoneOption")}
                          </SelectItem>
                        )}
                        {secondaries.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {getIngredientName(s, preferredLocale)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {secondaryError && (
                      <p className="text-[11px] text-[#EB5757]">{secondaryError.message}</p>
                    )}
                  </div>
                );
              }}
            />
          </div>
        )}
      </div>

      {/* Nombre del plato */}
      <div className="space-y-1">
        <Label className="text-[13px] font-medium text-[#333333]">
          {t("quantification.food_name_placeholder")}
        </Label>
        <Controller
          name={`${fieldPrefix}.foodName`}
          control={control}
          render={({ field }) => (
            <Input
              {...field}
              value={field.value ?? ""}
              placeholder={t("quantification.food_name_placeholder")}
              maxLength={200}
              className="w-full"
            />
          )}
        />
      </div>

      {/* Ración */}
      {showPortion && (
        <div className="max-w-[160px] space-y-1">
          <Label className="text-[13px] font-medium text-[#333333]">
            {t("quantification.portion_grams")}
          </Label>
          <Controller
            name={`${fieldPrefix}.portionGrams`}
            control={control}
            render={({ field }) => (
              <NumericInput
                decimals={2}
                min={0}
                placeholder={t("quantification.portion_grams_placeholder")}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>
      )}
    </div>
  );
}

// ── Selector estático (guarnición, postre, pan) ──────────────────────────────
//
// Reglas: solo principal obligatorio. Sin selector de secundario nunca.

function StaticCourseRow({
  icon,
  title,
  fieldPrefix,
  ingredientsData,
  locale,
  labelKey = "quantification.main_ingredient",
  showPortion = true,
  optional = false,
  showFoodName = true,
}: {
  icon: React.ReactNode;
  title: string;
  fieldPrefix: CourseFieldPrefix;
  ingredientsData: IngredientMainWithChildren[];
  locale: string;
  labelKey?: string;
  showPortion?: boolean;
  optional?: boolean;
  showFoodName?: boolean;
}) {
  const t = useTranslations();
  const { control, setValue } = useFormContext<QuantificationFormData>();
  const preferredLocale = (["es", "ca", "eu", "en"].includes(locale) ? locale : "es") as IngredientsLocale;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
      <div className="flex items-center gap-2 pt-1 sm:pt-2.5">
        {icon}
        <span className="text-sm font-medium text-gustos-primary">{title}</span>
      </div>
      <div className={`grid gap-3 ${showPortion ? "grid-cols-2" : "grid-cols-1 max-w-xs"} w-full sm:w-auto`}>
        <div className="space-y-1">
          <Label className="meta-text">{t(labelKey)}</Label>
          <Controller
            name={`${fieldPrefix}.mainIngredient`}
            control={control}
            render={({ field }) => (
              <Select
                value={optional ? field.value || NONE_VALUE : field.value}
                onValueChange={(slug) => {
                  const next = slug === NONE_VALUE ? "" : slug;
                  field.onChange(next);
                  const uuid = next
                    ? ingredientsData.find((ing) => ing.slug === next)?.id ?? null
                    : null;
                  setValue(`${fieldPrefix}.mainIngredientId`, uuid);
                }}
              >
                <SelectTrigger className="w-full min-w-[140px]">
                  <SelectValue placeholder={t("quantification.main_ingredient_placeholder")}>
                    {(value) => {
                      const m = ingredientsData.find((ing) => ing.slug === value);
                      if (m) return getIngredientName(m, preferredLocale);
                      return optional
                        ? t("quantification.no_selection")
                        : t("quantification.main_ingredient_placeholder");
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {optional && (
                    <SelectItem value={NONE_VALUE}>
                      {t("quantification.no_selection")}
                    </SelectItem>
                  )}
                  {ingredientsData.map((m) => (
                    <SelectItem key={m.id} value={m.slug}>
                      {getIngredientName(m, preferredLocale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
        {showPortion && (
          <div className="space-y-1">
            <Label className="meta-text">{t("quantification.portion_grams")}</Label>
            <Controller
              name={`${fieldPrefix}.portionGrams`}
              control={control}
              render={({ field }) => (
                <NumericInput
                  decimals={2}
                  min={0}
                  placeholder={t("quantification.portion_grams_placeholder")}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </div>
        )}
      </div>
      {/* Nombre del plato — no aplica a pan (revisión socios) */}
      {showFoodName && (
        <div className="mt-2 space-y-1 sm:col-span-2">
          <Controller
            name={`${fieldPrefix}.foodName`}
            control={control}
            render={({ field }) => (
              <Input
                {...field}
                value={field.value ?? ""}
                placeholder={t("quantification.food_name_placeholder")}
                maxLength={200}
                className="w-full"
              />
            )}
          />
        </div>
      )}
    </div>
  );
}

// ── Componentes exportados ───────────────────────────────────────────────────

// El textarea de "Descripción del menú" se eliminó a petición de los socios
// (DUDA 02, revisión 25/06/26): duplicaba el menú por platos del paso 2. El
// campo `menuDescription` sigue en el schema/actions para que las descripciones
// históricas se conserven al editar y se muestren en detalle/Excel.
export function MenuDescriptionCard() {
  const t = useTranslations();
  const { control } = useFormContext<QuantificationFormData>();
  return (
    <div className="space-y-4">
      {/* Card con borde (no franja gris sin contraste) — revisión socios */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-gustos-gray-200 bg-white p-4">
        <Label
          htmlFor="isSingleCourse"
          className="cursor-pointer text-sm font-medium text-gustos-gray-900"
        >
          {t("quantification.single_course_note")}
        </Label>
        <Controller
          name="isSingleCourse"
          control={control}
          render={({ field }) => (
            <Switch
              id="isSingleCourse"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>
    </div>
  );
}

export function MenuItemsStep({ ingredientsData = [] }: { ingredientsData?: IngredientMainWithChildren[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const { watch } = useFormContext<QuantificationFormData>();
  const isSingleCourse = watch("isSingleCourse");

  // Slug cargado en cada curso (modo edición). Safeguard: si un registro
  // histórico referencia un ingrediente que NO está en la lista filtrada de su
  // curso (p. ej. pan-blanco guardado como postre), lo añadimos como opción
  // extra para que el <Select> muestre el valor real en vez de quedar vacío
  // y no se altere en silencio al re-guardar.
  const currentSlugs: Record<IngredientCourseType, string> = {
    first_course: watch("firstCourse.mainIngredient"),
    second_course: watch("secondCourse.mainIngredient"),
    garnish: watch("garnish.mainIngredient"),
    dessert: watch("dessert.mainIngredient"),
    bread: watch("bread.mainIngredient"),
  };

  // Listas por curso, data-driven desde ingredients_main.course_types (migración 039)
  const byCourse = (course: IngredientCourseType) => {
    const list = ingredientsData.filter((m) => m.course_types.includes(course));
    const currentSlug = currentSlugs[course];
    if (currentSlug && !list.some((m) => m.slug === currentSlug)) {
      const extra = ingredientsData.find((m) => m.slug === currentSlug);
      if (extra) return [...list, extra];
    }
    return list;
  };
  const firstCourseIngredients = byCourse("first_course");
  const secondCourseIngredients = byCourse("second_course");
  const garnishIngredients = byCourse("garnish");
  const dessertIngredients = byCourse("dessert");
  const breadIngredients = byCourse("bread");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UtensilsCrossed className="size-4 text-gustos-secondary" />
          {t("quantification.step2_title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-0 divide-y divide-gustos-gray-200">

          {/* Primer plato — secundario OPCIONAL */}
          <div className="py-3 first:pt-0">
            <ChainedCourseRow
              icon={<UtensilsCrossed className="size-4 text-gustos-secondary shrink-0" />}
              title={t("quantification.first_course")}
              fieldPrefix="firstCourse"
              ingredientsData={firstCourseIngredients}
              locale={locale}
              secondaryRequired={false}
            />
          </div>

          {/* Segundo plato + guarnición — secundario OPCIONAL */}
          {!isSingleCourse && (
            <div className="py-3 space-y-3">
              <ChainedCourseRow
                icon={<UtensilsCrossed className="size-4 text-gustos-blue-light shrink-0" />}
                title={t("quantification.second_course")}
                fieldPrefix="secondCourse"
                ingredientsData={secondCourseIngredients}
                locale={locale}
                secondaryRequired={false}
              />
              <div className="pl-6 border-l-2 border-gustos-gray-200">
                <StaticCourseRow
                  icon={<Salad className="size-4 text-gustos-success shrink-0" />}
                  title={t("quantification.garnish")}
                  fieldPrefix="garnish"
                  ingredientsData={garnishIngredients}
                  locale={locale}
                  labelKey="quantification.main_ingredient_garnish"
                  showPortion={false}
                  optional
                />
              </div>
            </div>
          )}

          {/* Postre — StaticCourseRow, sin secundario */}
          <div className="py-3">
            <StaticCourseRow
              icon={<IceCream className="size-4 text-gustos-warning shrink-0" />}
              title={t("quantification.dessert")}
              fieldPrefix="dessert"
              ingredientsData={dessertIngredients}
              locale={locale}
              showPortion
            />
          </div>

          {/* Pan — estático, sin secundario. Opcional: puede dejarse vacío. */}
          <div className="py-3 last:pb-0">
            <StaticCourseRow
              icon={<Wheat className="size-4 text-[#C8A96E] shrink-0" />}
              title={t("quantification.bread")}
              fieldPrefix="bread"
              ingredientsData={breadIngredients}
              locale={locale}
              optional
              showFoodName={false}
            />
          </div>

        </div>
      </CardContent>
    </Card>
  );
}

export { MenuItemsStep as MenuStep };
