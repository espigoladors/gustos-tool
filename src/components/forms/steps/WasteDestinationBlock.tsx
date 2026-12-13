"use client";

import { useFormContext, Controller } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Heart, MapPin } from "lucide-react";
import { NumericInput } from "@/components/ui/numeric-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { WASTE_DESTINATIONS } from "@/constants/waste-destinations";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

// Sentinel para la opción "sin selección" del select (base-ui no admite "" como
// value de item). Al elegirla se limpia el campo (se persiste "").
const NONE_VALUE = "__none__";

/**
 * Bloques «Destino del excedente alimentario» (donación + temperatura) y
 * «Destino del desperdicio alimentario» (desplegable) — BUG 01/DARPA-08 v2.
 *
 * Valores ÚNICOS por registro diario, capturados solo en el paso Cocina (el
 * bloque equivalente del comedor se eliminó a petición de los socios). El kg
 * por destino ya no se introduce a mano: se deriva del DA total del día.
 */
export function WasteDestinationBlock() {
  const t = useTranslations();
  const { control } = useFormContext<QuantificationFormData>();

  return (
    <div className="space-y-4">
      {/* 1. Destino del excedente alimentario: donación + temperatura */}
      <div className="space-y-4 rounded-xl border border-gustos-gray-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <Heart className="size-4 text-gustos-success" />
          <p className="text-sm font-medium">
            {t("quantification.surplus_destination_title")}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="kitchen_donation_kg">
            {t("quantification.donation_human_kg")}
          </Label>
          <Controller
            name="kitchenDonationKg"
            control={control}
            render={({ field }) => (
              <NumericInput
                id="kitchen_donation_kg"
                decimals={3}
                min={0}
                placeholder="0,000"
                value={(field.value as number) ?? 0}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        {/* Temperatura — siempre visible bajo "Destino del excedente" (spec socios) */}
        <div className="space-y-2">
          <Label htmlFor="kitchen_donation_temp">
            {t("quantification.donation_temperature")}
          </Label>
          <Controller
            name="kitchenDonationTemperature"
            control={control}
            render={({ field }) => (
              <Input
                id="kitchen_donation_temp"
                value={(field.value as string) ?? ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>
      </div>

      {/* 2. Destino del desperdicio alimentario: solo desplegable (el kg total
          es el sumatorio del DA recogido ese día, no se introduce a mano) */}
      <div className="space-y-4 rounded-xl border border-gustos-gray-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <MapPin className="size-4 text-gustos-success" />
          <p className="text-sm font-medium">
            {t("quantification.waste_destination")}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="kitchen_dest">
            {t("quantification.destination_label")}
          </Label>
          <Controller
            name="kitchenDestination"
            control={control}
            render={({ field }) => (
              <Select
                value={(field.value as string) || NONE_VALUE}
                onValueChange={(v) => field.onChange(v === NONE_VALUE ? "" : v)}
              >
                <SelectTrigger id="kitchen_dest" className="w-full">
                  <SelectValue
                    placeholder={t("quantification.waste_destination_placeholder")}
                  >
                    {(value) => {
                      const dest = WASTE_DESTINATIONS.find((d) => d.id === value);
                      return dest
                        ? t(dest.labelKey)
                        : t("quantification.no_selection");
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_VALUE}>
                    {t("quantification.no_selection")}
                  </SelectItem>
                  {WASTE_DESTINATIONS.map((dest) => (
                    <SelectItem key={dest.id} value={dest.id}>
                      {t(dest.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>
    </div>
  );
}
