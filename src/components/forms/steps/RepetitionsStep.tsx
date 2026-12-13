"use client";

import { useFormContext, Controller, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { UtensilsCrossed, IceCream, Wheat, Repeat } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NumericInput } from "@/components/ui/numeric-input";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

type PlateField = "plateFirst" | "plateSecond" | "plateDessert" | "plateBread";

// Fila de repeticiones: nº de repeticiones servidas + gramos por repetición. La
// herramienta calcula los kg totales (nº × g ÷ 1000) y los guarda en repetitionsKg,
// que se suma al «servido» del índice de MA. Es «servido», no desperdicio: por eso
// vive en su propio paso previo al comedor (revisión de socios 20/07).
function RepetitionRow({
  label,
  icon,
  fieldPrefix,
}: {
  label: string;
  icon: React.ReactNode;
  fieldPrefix: PlateField;
}) {
  const t = useTranslations();
  const { control, setValue } = useFormContext<QuantificationFormData>();

  const count =
    useWatch({ control, name: `${fieldPrefix}.repetitionsCount` }) || 0;
  const grams =
    useWatch({ control, name: `${fieldPrefix}.repetitionsGrams` }) || 0;
  const totalKg = (count * grams) / 1000;

  // Mantiene repetitionsKg (el valor que consumen resumen, persistencia e índice)
  // sincronizado con nº × gramos. Solo se actualiza al editar, no al montar, para
  // no pisar los kg de registros históricos que no vuelvan a tocarse.
  function syncKg(nextCount: number, nextGrams: number) {
    setValue(`${fieldPrefix}.repetitionsKg`, (nextCount * nextGrams) / 1000, {
      shouldDirty: true,
    });
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
      {/* Label */}
      <div className="flex items-center gap-2 pt-1 sm:pt-3">
        {icon}
        <span className="text-sm font-medium text-gustos-primary">{label}</span>
      </div>

      {/* Fields: nº repeticiones + gramos/repetición + kg calculados */}
      <div className="grid grid-cols-3 gap-3 w-full sm:w-auto">
        <div className="space-y-1">
          <Label className="meta-text">
            {t("quantification.repetitions_count")}
          </Label>
          <Controller
            name={`${fieldPrefix}.repetitionsCount`}
            control={control}
            render={({ field }) => (
              <NumericInput
                decimals={0}
                min={0}
                placeholder="0"
                value={field.value}
                onChange={(v) => {
                  field.onChange(v);
                  syncKg(v || 0, grams);
                }}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        <div className="space-y-1">
          <Label className="meta-text">
            {t("quantification.repetitions_grams")}
          </Label>
          <Controller
            name={`${fieldPrefix}.repetitionsGrams`}
            control={control}
            render={({ field }) => (
              <NumericInput
                decimals={0}
                min={0}
                placeholder="0"
                value={field.value}
                onChange={(v) => {
                  field.onChange(v);
                  syncKg(count, v || 0);
                }}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        <div className="space-y-1">
          <Label className="meta-text">
            {t("quantification.repetitions_total_kg")}
          </Label>
          {/* kg calculados (solo lectura) */}
          <div className="flex h-9 items-center rounded-lg border border-gustos-gray-200 bg-gustos-gray-100 px-3 text-sm font-medium text-gustos-primary tabular-nums">
            {formatNumberEu(totalKg, 3)}
          </div>
        </div>
      </div>
    </div>
  );
}

// Paso "Repeticions": nº de repeticiones servidas por plato + gramos por repetición.
// La herramienta calcula los kg totales, que cuentan como «servido» en el índice de
// malbaratament (no como desperdicio). El desperdicio por plato se registra en el
// paso "Menjador".
export function RepetitionsStep() {
  const t = useTranslations();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Repeat className="size-4 text-gustos-secondary" />
            {t("quantification.repetitions_title")}
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("quantification.repetitions_hint")}
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-0 divide-y divide-gustos-gray-200">
            <div className="py-3 first:pt-0">
              <RepetitionRow
                label={t("quantification.first_course")}
                icon={<UtensilsCrossed className="size-4 text-gustos-secondary shrink-0" />}
                fieldPrefix="plateFirst"
              />
            </div>
            <div className="py-3">
              <RepetitionRow
                label={t("quantification.second_course")}
                icon={<UtensilsCrossed className="size-4 text-gustos-blue-light shrink-0" />}
                fieldPrefix="plateSecond"
              />
            </div>
            <div className="py-3">
              <RepetitionRow
                label={t("quantification.dessert")}
                icon={<IceCream className="size-4 text-gustos-warning shrink-0" />}
                fieldPrefix="plateDessert"
              />
            </div>
            <div className="py-3 last:pb-0">
              <RepetitionRow
                label={t("quantification.bread")}
                icon={<Wheat className="size-4 text-[#C8A96E] shrink-0" />}
                fieldPrefix="plateBread"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
