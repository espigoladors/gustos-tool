"use client";

import { useFormContext } from "react-hook-form";
import { useTranslations, useLocale } from "next-intl";
import {
  Leaf,
  Droplets,
  TreePine,
  HandHeart,
  Euro,
  Scale,
  TrendingDown,
  UserCheck,
  UtensilsCrossed,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  calculateImpacts,
  calculateWasteIndex,
  calculateWastePerDiner,
  gramsToKg,
} from "@/lib/calculations/impacts";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import { getIngredientName } from "@/lib/ingredients/locale-fallback";
import type { QuantificationFormData } from "@/lib/schemas/quantification";
import type { IngredientMainWithChildren, IngredientsLocale } from "@/types";

function KpiCard({
  label,
  value,
  unit,
  icon,
  highlight = false,
}: {
  label: string;
  value: string;
  unit: string;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-lg border p-3 ${
        highlight
          ? "border-gustos-secondary/40 bg-gustos-green-light/20"
          : "border-gustos-gray-200 bg-white"
      }`}
    >
      <div className="shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="meta-text truncate leading-snug">{label}</p>
        <p className={`font-bold leading-tight ${highlight ? "text-xl text-gustos-primary" : "text-base text-gustos-gray-700"}`}>
          {value}{" "}
          <span className="text-xs font-normal text-gustos-gray-500">{unit}</span>
        </p>
      </div>
    </div>
  );
}

export function SummaryStep({ ingredientsData = [] }: { ingredientsData?: IngredientMainWithChildren[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const preferredLocale = (["es", "ca", "eu", "en"].includes(locale) ? locale : "es") as IngredientsLocale;
  const { watch } = useFormContext<QuantificationFormData>();

  function getMainName(slug: string | undefined, mainIngredientId: string | null | undefined): string {
    if (!slug && !mainIngredientId) return "—";
    const byId = mainIngredientId ? ingredientsData.find((m) => m.id === mainIngredientId) : null;
    const bySlug = slug ? ingredientsData.find((m) => m.slug === slug) : null;
    const main = byId ?? bySlug;
    if (main) return getIngredientName(main, preferredLocale);
    // Fallback: try i18n
    if (slug) {
      try { return t(`ingredient_groups.main.${slug}` as Parameters<typeof t>[0]); } catch { return slug; }
    }
    return "—";
  }

  function getSecondaryName(secondaryId: string | null | undefined, mainIngredientId: string | null | undefined): string {
    if (!secondaryId) return "";
    const main = mainIngredientId ? ingredientsData.find((m) => m.id === mainIngredientId) : null;
    if (main) {
      const sec = main.secondaries.find((s) => s.id === secondaryId);
      if (sec) return getIngredientName(sec, preferredLocale);
    }
    return secondaryId;
  }

  const values = watch();

  const kitchenWasteKg =
    (values.spoiledFoodKg || 0) + (values.serviceSurplusKg || 0);
  const diningWasteKg =
    (values.plateFirst?.kg || 0) +
    (values.plateSecond?.kg || 0) +
    (values.plateDessert?.kg || 0) +
    (values.plateBread?.kg || 0);
  const totalWasteKg = kitchenWasteKg + diningWasteKg;

  const totalDiners = values.totalDiners || 0;
  const portionsKg =
    gramsToKg(values.firstCourse?.portionGrams || 0) +
    gramsToKg(values.secondCourse?.portionGrams || 0) +
    gramsToKg(values.garnish?.portionGrams || 0) +
    gramsToKg(values.dessert?.portionGrams || 0) +
    gramsToKg(values.bread?.portionGrams || 0);
  // Servido = raciones × comensales + kg de repeticiones (revisión socios 20/07):
  // las repeticiones son «servido», por eso entran en el denominador del índice.
  const repetitionsKg =
    (values.plateFirst?.repetitionsKg || 0) +
    (values.plateSecond?.repetitionsKg || 0) +
    (values.plateDessert?.repetitionsKg || 0) +
    (values.plateBread?.repetitionsKg || 0);
  const totalServedKg = portionsKg * totalDiners + repetitionsKg;

  const wasteIndex = calculateWasteIndex(diningWasteKg, totalServedKg);
  // MA mitjà per comensal (menjador): solo dining, no cocina.
  const wastePerDiner = calculateWastePerDiner(diningWasteKg, totalDiners);
  const impacts = calculateImpacts(totalWasteKg);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("quantification.summary")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {/* DA total: highlighted as primary metric */}
            <div className="sm:col-span-2">
              <KpiCard
                label={t("quantification.summary_total_waste")}
                value={formatNumberEu(totalWasteKg, 3)}
                unit={t("quantification.kg")}
                icon={<Scale className="size-5 text-gustos-secondary" />}
                highlight
              />
            </div>
            <KpiCard
              label={t("quantification.summary_kitchen_waste")}
              value={formatNumberEu(kitchenWasteKg, 3)}
              unit={t("quantification.kg")}
              icon={<Scale className="size-4 text-gustos-warning" />}
            />
            <KpiCard
              label={t("quantification.summary_dining_waste")}
              value={formatNumberEu(diningWasteKg, 3)}
              unit={t("quantification.kg")}
              icon={<Scale className="size-4 text-gustos-info" />}
            />
            <KpiCard
              label={t("quantification.summary_waste_index")}
              value={formatNumberEu(wasteIndex, 1)}
              unit="%"
              icon={<TrendingDown className="size-4 text-gustos-primary" />}
            />
            <KpiCard
              label={t("quantification.summary_waste_per_diner")}
              value={formatNumberEu(wastePerDiner * 1000, 0)}
              unit="g"
              icon={<UserCheck className="size-4 text-gustos-blue-light" />}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("quantification.summary_impacts")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <KpiCard
              label={t("impacts.co2")}
              value={formatNumberEu(impacts.co2, 1)}
              unit={t("impacts.co2_unit")}
              icon={<Leaf className="size-4 text-gustos-success" />}
            />
            <KpiCard
              label={t("impacts.water")}
              value={formatNumberEu(impacts.water, 1)}
              unit={t("impacts.water_unit")}
              icon={<Droplets className="size-4 text-gustos-info" />}
            />
            <KpiCard
              label={t("impacts.land")}
              value={formatNumberEu(impacts.land, 0)}
              unit={t("impacts.land_unit")}
              icon={<TreePine className="size-4 text-gustos-success" />}
            />
            <KpiCard
              label={t("impacts.meals")}
              value={formatNumberEu(impacts.meals, 0)}
              unit={t("impacts.meals_unit")}
              icon={<HandHeart className="size-4 text-gustos-secondary" />}
            />
            <KpiCard
              label={t("impacts.economic")}
              value={formatNumberEu(impacts.economic, 2)}
              unit={t("impacts.economic_unit")}
              icon={<Euro className="size-4 text-gustos-warning" />}
            />
          </div>
        </CardContent>
      </Card>

      {/* Resumen del menú */}
      {(values.firstCourse?.mainIngredient || values.firstCourse?.mainIngredientId) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UtensilsCrossed className="size-4 text-gustos-secondary" />
              {t("quantification.step2_title")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[
                { label: t("quantification.first_course"), course: values.firstCourse },
                ...(values.isSingleCourse ? [] : [
                  { label: t("quantification.second_course"), course: values.secondCourse },
                ]),
                { label: t("quantification.dessert"), course: values.dessert },
                { label: t("quantification.bread"), course: values.bread },
              ].map(({ label, course }) => {
                if (!course) return null;
                const mainName = getMainName(course.mainIngredient, course.mainIngredientId);
                const secName = getSecondaryName(course.secondaryIngredientId, course.mainIngredientId);
                const portion = course.portionGrams ? `${course.portionGrams}g` : null;
                const foodName = course.foodName?.trim() || null;
                return (
                  <div key={label} className="flex items-baseline gap-2 text-sm">
                    <span className="w-28 shrink-0 text-muted-foreground">{label}:</span>
                    <span className="font-medium text-gustos-primary">
                      {mainName !== "—" ? (
                        <>
                          {mainName}
                          {secName && <span className="text-muted-foreground"> · {secName}</span>}
                          {foodName && <span className="ml-1 text-xs italic text-muted-foreground">“{foodName}”</span>}
                          {portion && <span className="ml-2 text-xs text-muted-foreground">({portion})</span>}
                        </>
                      ) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
