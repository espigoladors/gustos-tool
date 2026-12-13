"use client";

import { useFormContext } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { CauseItem } from "@/constants/causes";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

// Lista de causas multi-select reutilizable (cocina mal estado / excedentes y comedor).
// Escribe un array de IDs en el campo indicado del formulario.
export function CausesCheckboxList({
  causes,
  fieldName,
  label,
}: {
  causes: readonly CauseItem[];
  fieldName: "spoiledCauses" | "surplusCauses" | "diningCauses";
  label?: string;
}) {
  const t = useTranslations();
  const { watch, setValue } = useFormContext<QuantificationFormData>();
  const selected: string[] = watch(fieldName) || [];

  function toggle(causeId: string) {
    const next = selected.includes(causeId)
      ? selected.filter((id) => id !== causeId)
      : [...selected, causeId];
    setValue(fieldName, next, { shouldDirty: true });
  }

  return (
    <div className="space-y-2">
      <Label>{label ?? t("quantification.causes")}</Label>
      <div className="grid gap-2">
        {causes.map((cause) => (
          <label
            key={cause.id}
            className="flex items-start gap-2.5 cursor-pointer rounded-md p-1.5 hover:bg-muted"
          >
            <Checkbox
              checked={selected.includes(cause.id)}
              onCheckedChange={() => toggle(cause.id)}
              className="mt-0.5"
            />
            <span className="text-sm leading-snug">{t(cause.labelKey)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
