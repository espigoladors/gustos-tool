"use client";

import { useFormContext, Controller } from "react-hook-form";
import { useTranslations } from "next-intl";
import { CalendarDays, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import type { QuantificationFormData } from "@/lib/schemas/quantification";
import { InterventionsField, type InterventionLink } from "@/components/forms/quantification/InterventionsField";

interface GeneralDataStepProps {
  schoolId?: string;
  isEditMode?: boolean;
  initialInterventionLinks?: InterventionLink[];
  onInterventionLinksChange?: (links: InterventionLink[]) => void;
}

export function GeneralDataStep({
  schoolId,
  isEditMode = false,
  initialInterventionLinks,
  onInterventionLinksChange,
}: GeneralDataStepProps = {}) {
  const t = useTranslations();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<QuantificationFormData>();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="size-5 text-gustos-secondary" />
          {t("quantification.step1_title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="date" required>
              {t("quantification.date")}
            </Label>
            <Input
              id="date"
              type="date"
              aria-invalid={!!errors.date}
              {...register("date")}
            />
            {errors.date && (
              <p id="date-error" role="alert" className="text-xs text-destructive flex items-center gap-1">
                {t(errors.date.message as string)}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="shift" required>
              {t("quantification.shift")}
            </Label>
            <Input
              id="shift"
              placeholder={t("quantification.shift_placeholder")}
              aria-invalid={!!errors.shift}
              {...register("shift")}
            />
            {errors.shift && (
              <p id="shift-error" role="alert" className="text-xs text-destructive flex items-center gap-1">
                {t(errors.shift.message as string)}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="totalDiners" required>
              <Users className="size-4 text-gustos-secondary" />
              {t("quantification.total_diners")}
            </Label>
            {/* NumericInput muestra la caja vacía cuando el valor es 0 (el 0
                queda como placeholder); el schema exige >= 1 para avanzar. */}
            <Controller
              name="totalDiners"
              control={control}
              render={({ field }) => (
                <NumericInput
                  id="totalDiners"
                  decimals={0}
                  min={0}
                  placeholder="0"
                  aria-invalid={!!errors.totalDiners}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            {errors.totalDiners && (
              <p id="totalDiners-error" role="alert" className="text-xs text-destructive flex items-center gap-1">
                {t(errors.totalDiners.message as string)}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="moduleScope">
              {t("quantification.module_scope")}
            </Label>
            <Controller
              name="moduleScope"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="moduleScope" className="w-full">
                    <SelectValue>
                      {(value) => {
                        if (value === "kitchen")
                          return t("quantification.module_scope_kitchen");
                        if (value === "dining")
                          return t("quantification.module_scope_dining");
                        return t("quantification.module_scope_both");
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="both">
                      {t("quantification.module_scope_both")}
                    </SelectItem>
                    <SelectItem value="kitchen">
                      {t("quantification.module_scope_kitchen")}
                    </SelectItem>
                    <SelectItem value="dining">
                      {t("quantification.module_scope_dining")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        {/* Intervenciones — solo si se pasa schoolId */}
        {schoolId && (
          <div className="pt-2 border-t border-[#E0E0E0]">
            <InterventionsField
              schoolId={schoolId}
              isEditMode={isEditMode}
              initialLinks={initialInterventionLinks}
              onLinksChange={onInterventionLinksChange ?? (() => {})}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
