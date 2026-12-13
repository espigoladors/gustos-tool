"use client";

import { useFormContext } from "react-hook-form";
import { useTranslations } from "next-intl";
import { MessageSquare } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

// Paso "Comentaris": comentarios libres de cocina y comedor. Las observaciones
// generales y las fotos se renderizan en este mismo paso vía ObservationsStep.
export function CommentsStep() {
  const t = useTranslations();
  const { register } = useFormContext<QuantificationFormData>();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <MessageSquare className="size-4 text-gustos-secondary" />
          {t("quantification.comments_title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="kitchenComments">
            {t("quantification.kitchen_comments")}
          </Label>
          <Textarea
            id="kitchenComments"
            rows={2}
            placeholder={t("quantification.kitchen_comments_placeholder")}
            {...register("kitchenComments")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="diningComments">
            {t("quantification.dining_comments")}
          </Label>
          <Textarea
            id="diningComments"
            rows={2}
            placeholder={t("quantification.dining_comments_placeholder")}
            {...register("diningComments")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
