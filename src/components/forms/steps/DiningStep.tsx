"use client";

import { useFormContext, Controller } from "react-hook-form";
import { useTranslations } from "next-intl";
import { UtensilsCrossed, IceCream, Wheat } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NumericInput } from "@/components/ui/numeric-input";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

type PlateField = "plateFirst" | "plateSecond" | "plateDessert" | "plateBread";

// Fila de plato: kg de desperdicio del comedor. Las repeticiones (servido) se
// capturan en su propio paso previo ("Repeticions"); la causa ya NO es por plato:
// las causas de comedor se eligen en un único multi-select (paso "Causes").
function PlateRow({
  label,
  icon,
  fieldPrefix,
}: {
  label: string;
  icon: React.ReactNode;
  fieldPrefix: PlateField;
}) {
  const t = useTranslations();
  const { control } = useFormContext<QuantificationFormData>();

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
      {/* Label */}
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-sm font-medium text-gustos-primary">{label}</span>
      </div>

      {/* Field: kg de desperdicio */}
      <div className="w-full sm:w-40">
        <div className="space-y-1">
          <Label className="meta-text">{t("quantification.waste_kg_label")}</Label>
          <Controller
            name={`${fieldPrefix}.kg`}
            control={control}
            render={({ field }) => (
              <NumericInput
                decimals={3}
                min={0}
                placeholder="0,000"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>
      </div>
    </div>
  );
}

// Paso "Menjador": kg de desperdicio por plato + repeticiones. Las causas, los
// comentarios y la opinión del alumnado viven en sus propios pasos del wizard.
// El bloque de donación/destino del comedor se eliminó (BUG 01/DARPA-08 v2):
// el destino del MA es único por registro y se captura en el paso Cocina.
export function DiningStep() {
  const t = useTranslations();

  return (
    <div className="space-y-4">
      {/* Platos — tabla compacta */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UtensilsCrossed className="size-4 text-gustos-secondary" />
            {t("quantification.detail_dining")}
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("quantification.dining_waste_hint")}
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-0 divide-y divide-gustos-gray-200">
            <div className="py-3 first:pt-0">
              <PlateRow
                label={t("quantification.first_course")}
                icon={<UtensilsCrossed className="size-4 text-gustos-secondary shrink-0" />}
                fieldPrefix="plateFirst"
              />
            </div>
            <div className="py-3">
              <PlateRow
                label={t("quantification.second_course")}
                icon={<UtensilsCrossed className="size-4 text-gustos-blue-light shrink-0" />}
                fieldPrefix="plateSecond"
              />
            </div>
            <div className="py-3">
              <PlateRow
                label={t("quantification.dessert")}
                icon={<IceCream className="size-4 text-gustos-warning shrink-0" />}
                fieldPrefix="plateDessert"
              />
            </div>
            <div className="py-3 last:pb-0">
              <PlateRow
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
