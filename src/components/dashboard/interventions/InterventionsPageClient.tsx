"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InterventionsPanel } from "./InterventionsPanel";
import { InterventionModal } from "./InterventionModal";
import type { InterventionWithType, InterventionType } from "@/types";

interface Props {
  interventions: InterventionWithType[];
  types: InterventionType[];
}

export function InterventionsPageClient({ interventions, types }: Props) {
  const t = useTranslations("school.interventions");
  const [createOpen, setCreateOpen] = useState(false);
  const activeTypes = types.filter((ty) => ty.is_active);

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Lightbulb className="size-5 text-[#1C2F3C] shrink-0" />
          <div>
            <h1 className="text-[22px] font-semibold text-[#1C2F3C] leading-tight">
              {t("title")}
            </h1>
            <p className="mt-1 text-[13px] text-[#828282]">{t("subtitle")}</p>
          </div>
        </div>
        <div className="hidden md:block shrink-0">
          <Button
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="bg-[#8CD1B2] text-[#1C2F3C] hover:bg-[#7BC4A5] font-semibold text-[13px]"
          >
            {t("createButton")}
          </Button>
        </div>
      </div>

      <InterventionsPanel interventions={interventions} types={types} />

      <InterventionModal
        mode="create"
        types={activeTypes}
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
    </>
  );
}
