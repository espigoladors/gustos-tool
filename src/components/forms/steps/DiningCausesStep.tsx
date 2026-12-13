"use client";

import { useTranslations } from "next-intl";
import { ListChecks } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DINING_CAUSES } from "@/constants/causes";
import { CausesCheckboxList } from "./CausesCheckboxList";

// Paso "Causes": único multi-select de causas del DA de comedor (post-consumo).
// Sustituye a la antigua causa por plato. Persiste en dining_causes.causes.
export function DiningCausesStep() {
  const t = useTranslations();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <ListChecks className="size-4 text-gustos-secondary" />
          {t("quantification.dining_causes_title")}
        </CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("quantification.dining_causes_helper")}
        </p>
      </CardHeader>
      <CardContent>
        <CausesCheckboxList
          causes={DINING_CAUSES}
          fieldName="diningCauses"
          label={t("quantification.dining_causes_label")}
        />
      </CardContent>
    </Card>
  );
}
