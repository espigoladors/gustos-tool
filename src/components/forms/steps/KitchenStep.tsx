"use client";

import { useFormContext, Controller, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Trash2, Package } from "lucide-react";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import {
  KITCHEN_CAUSES_SPOILED,
  KITCHEN_CAUSES_SURPLUS,
} from "@/constants/causes";
import { CausesCheckboxList } from "./CausesCheckboxList";
import { WasteDestinationBlock } from "./WasteDestinationBlock";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

// Paso "Cuina": mal estado + excedentes (con causas) y los bloques de destino
// del excedente + destino del MA (únicos por registro, BUG 01/DARPA-08 v2).
// Los comentarios viven en su propio paso.
export function KitchenStep() {
  const t = useTranslations();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<QuantificationFormData>();

  // Un registro solo-comedor no captura destino/donación (decisión socios).
  // El wizard no salta este paso por ámbito, así que se condiciona aquí.
  const moduleScope = useWatch({ control, name: "moduleScope" });

  return (
    <div className="space-y-4">
      <Accordion>
        <AccordionItem value="spoiled">
          <AccordionTrigger className="gap-2">
            <Trash2 className="size-4 text-gustos-error" />
            <span>{t("quantification.spoiled_food")}</span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="spoiledFoodKg">
                {t("quantification.spoiled_food_kg")}
              </Label>
              <Controller
                name="spoiledFoodKg"
                control={control}
                render={({ field }) => (
                  <NumericInput
                    id="spoiledFoodKg"
                    decimals={3}
                    min={0}
                    placeholder="0,000"
                    aria-invalid={!!errors.spoiledFoodKg}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              {errors.spoiledFoodKg && (
                <p role="alert" className="text-xs text-destructive">
                  {t(errors.spoiledFoodKg.message as string)}
                </p>
              )}
            </div>

            <CausesCheckboxList
              causes={KITCHEN_CAUSES_SPOILED}
              fieldName="spoiledCauses"
            />

            <div className="space-y-2">
              <Label htmlFor="spoiledCausesOther">
                {t("quantification.causes_other")}
              </Label>
              <Textarea
                id="spoiledCausesOther"
                placeholder={t("quantification.causes_other_placeholder")}
                rows={2}
                {...register("spoiledCausesOther")}
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="surplus">
          <AccordionTrigger className="gap-2">
            <Package className="size-4 text-gustos-warning" />
            <span>{t("quantification.service_surplus")}</span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="serviceSurplusKg">
                {t("quantification.service_surplus_kg")}
              </Label>
              <Controller
                name="serviceSurplusKg"
                control={control}
                render={({ field }) => (
                  <NumericInput
                    id="serviceSurplusKg"
                    decimals={3}
                    min={0}
                    placeholder="0,000"
                    aria-invalid={!!errors.serviceSurplusKg}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              {errors.serviceSurplusKg && (
                <p role="alert" className="text-xs text-destructive">
                  {t(errors.serviceSurplusKg.message as string)}
                </p>
              )}
            </div>

            <CausesCheckboxList
              causes={KITCHEN_CAUSES_SURPLUS}
              fieldName="surplusCauses"
            />

            <div className="space-y-2">
              <Label htmlFor="surplusCausesOther">
                {t("quantification.causes_other")}
              </Label>
              <Textarea
                id="surplusCausesOther"
                placeholder={t("quantification.causes_other_placeholder")}
                rows={2}
                {...register("surplusCausesOther")}
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Destino del excedente (donación) + destino del MA — únicos por registro */}
      {moduleScope !== "dining" && <WasteDestinationBlock />}
    </div>
  );
}
