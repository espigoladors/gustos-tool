"use client";

import { useFormContext } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Quote } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

// Paso "Opinió de l'alumnat": testimonios libres del alumnado (texto), separados
// de las causas estructuradas. Persiste en dining_causes.student_testimonials.
export function StudentOpinionStep() {
  const t = useTranslations();
  const { register } = useFormContext<QuantificationFormData>();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Quote className="size-4 text-gustos-secondary" />
          {t("quantification.student_testimonials")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-1.5">
          <Label htmlFor="studentTestimonials" className="sr-only">
            {t("quantification.student_testimonials")}
          </Label>
          <Textarea
            id="studentTestimonials"
            rows={4}
            placeholder={t("quantification.student_testimonials_placeholder")}
            {...register("studentTestimonials")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
