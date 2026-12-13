"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { InterventionTypesTable } from "./InterventionTypesTable";
import { InterventionTypeModal } from "./InterventionTypeModal";
import type { InterventionType } from "@/types";

interface Props {
  types: InterventionType[];
  usageStats: Map<string, number>;
}

export function InterventionTypesPanel({ types, usageStats }: Props) {
  const t = useTranslations("admin.interventionTypes");
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      {/* Botón "+ Nuevo tipo" en header — desktop */}
      <div className="hidden md:flex justify-end -mt-2 mb-4">
        <Button
          size="sm"
          onClick={() => setCreateOpen(true)}
          className="bg-[#8CD1B2] text-[#1C2F3C] hover:bg-[#7BC4A5] font-semibold text-[13px]"
        >
          {t("createButton")}
        </Button>
      </div>

      <InterventionTypesTable
        types={types}
        usageStats={usageStats}
        onCreateClick={() => setCreateOpen(true)}
      />

      <InterventionTypeModal
        mode="create"
        open={createOpen}
        onOpenChange={setCreateOpen}
        nextDisplayOrder={types.length > 0 ? Math.max(...types.map((t) => t.display_order)) + 1 : 0}
      />
    </>
  );
}
