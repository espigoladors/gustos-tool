"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { MainIngredientsSection } from "./MainIngredientsSection";
import { SecondaryIngredientsSection } from "./SecondaryIngredientsSection";
import type { IngredientMain, IngredientSecondary, IngredientMainWithChildren, IngredientsLocale } from "@/types";

interface IngredientsPanelProps {
  mainIngredients: IngredientMain[];
  secondaryIngredients: IngredientSecondary[];
  mainWithChildren: IngredientMainWithChildren[];
  adminLocale: string;
}

type TabId = "main" | "secondary";

export function IngredientsPanel({
  mainIngredients,
  secondaryIngredients,
  mainWithChildren,
  adminLocale,
}: IngredientsPanelProps) {
  const t = useTranslations("admin");
  const router = useRouter();
  const searchParams = useSearchParams();

  const preferredLocale = (["es", "ca", "eu", "en"].includes(adminLocale) ? adminLocale : "es") as IngredientsLocale;

  const initialTab = (searchParams.get("tab") === "secondary" ? "secondary" : "main") as TabId;
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  // Jump to secondary tab when requested from parent filter click
  const [filterMainId, setFilterMainId] = useState<string | null>(null);

  function switchToSecondaryWithFilter(mainId: string) {
    setFilterMainId(mainId);
    setActiveTab("secondary");
    router.replace(`?tab=secondary`);
  }

  function handleTabChange(tab: TabId) {
    setActiveTab(tab);
    if (tab !== "secondary") setFilterMainId(null);
    router.replace(`?tab=${tab}`);
  }

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "secondary" || tab === "main") setActiveTab(tab as TabId);
  }, [searchParams]);

  // Precompute association counts for mains
  const assocCountByMain = new Map<string, number>();
  for (const m of mainWithChildren) {
    assocCountByMain.set(m.id, m.secondaries.length);
  }

  // Precompute which mains each secondary belongs to
  const mainsBySecondary = new Map<string, string[]>();
  for (const m of mainWithChildren) {
    for (const s of m.secondaries) {
      const existing = mainsBySecondary.get(s.id) ?? [];
      mainsBySecondary.set(s.id, [...existing, m.id]);
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[22px] font-semibold text-[#1C2F3C] leading-tight">
          {t("ingredients.title")}
        </h1>
        <p className="mt-1 text-[13px] text-[#828282]">{t("ingredients.subtitle")}</p>
      </div>

      {/* Custom Tabs */}
      <div className="border-b border-[#E0E0E0] mb-6">
        <div className="flex gap-0">
          {(["main", "secondary"] as TabId[]).map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`px-5 py-2.5 text-[14px] font-medium border-b-2 transition-colors duration-150 ${
                activeTab === tab
                  ? "border-[#8CD1B2] text-[#1C2F3C]"
                  : "border-transparent text-[#828282] hover:text-[#1C2F3C]"
              }`}
            >
              {t(`ingredients.tabs.${tab}`)}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "main" && (
        <MainIngredientsSection
          ingredients={mainIngredients}
          allSecondaries={secondaryIngredients}
          assocCountByMain={assocCountByMain}
          adminLocale={preferredLocale}
        />
      )}

      {activeTab === "secondary" && (
        <SecondaryIngredientsSection
          ingredients={secondaryIngredients}
          allMains={mainIngredients}
          mainsBySecondary={mainsBySecondary}
          initialFilterMainId={filterMainId}
          onMainChipClick={switchToSecondaryWithFilter}
          adminLocale={preferredLocale}
        />
      )}
    </div>
  );
}
