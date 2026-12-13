"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Plus, Carrot, Pencil, Trash2 } from "lucide-react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { LocaleBadge } from "@/components/ui/locale-badge";
import { MainIngredientModal } from "./MainIngredientModal";
import { updateMainIngredient, deleteMainIngredient } from "@/app/actions/ingredients";
import { getIngredientName } from "@/lib/ingredients/locale-fallback";
import type { IngredientCourseType, IngredientMain, IngredientSecondary, IngredientsLocale } from "@/types";

const ALL_LOCALES: IngredientsLocale[] = ["es", "ca", "eu", "en"];

type CourseBadge = { label: string; color: string };

// Badges de curso data-driven desde ingredients_main.course_types (migración 039)
const COURSE_BADGE_ORDER: IngredientCourseType[] = [
  "first_course", "second_course", "garnish", "dessert", "bread",
];
const COURSE_BADGE_META: Record<IngredientCourseType, CourseBadge> = {
  first_course:  { label: "1P", color: "#BDE5D3" },
  second_course: { label: "2P", color: "#E8F4FD" },
  garnish:       { label: "G",  color: "#FFF5D6" },
  dessert:       { label: "Po", color: "#F5E3AE" },
  bread:         { label: "Pa", color: "#F0EEF8" },
};

function getCourseBadges(courseTypes: IngredientCourseType[]): CourseBadge[] {
  return COURSE_BADGE_ORDER.filter((c) => courseTypes.includes(c)).map((c) => COURSE_BADGE_META[c]);
}
type FilterStatus = "all" | "active" | "inactive";

interface Props {
  ingredients: IngredientMain[];
  allSecondaries: IngredientSecondary[];
  assocCountByMain: Map<string, number>;
  adminLocale: IngredientsLocale;
}

export function MainIngredientsSection({ ingredients, allSecondaries, assocCountByMain, adminLocale }: Props) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editFocusAssoc, setEditFocusAssoc] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<IngredientMain | null>(null);

  const filtered = ingredients.filter((ing) => {
    if (filter === "active" && !ing.is_active) return false;
    if (filter === "inactive" && ing.is_active) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchesName = ing.translations.some((t) => t.name.toLowerCase().includes(q));
      const matchesSlug = ing.slug.toLowerCase().includes(q);
      if (!matchesName && !matchesSlug) return false;
    }
    return true;
  });

  function handleToggleActive(ing: IngredientMain) {
    startTransition(async () => {
      const result = await updateMainIngredient(ing.id, { is_active: !ing.is_active });
      if (result.success) {
        toast.success(t("ingredients.modal.successUpdate"));
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    startTransition(async () => {
      const result = await deleteMainIngredient(id);
      if (result.success) {
        toast.success(t("ingredients.modal.successUpdate"));
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  if (ingredients.length === 0 && !search) {
    return (
      <>
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E0E0] bg-[#FAFAFA] py-16 px-8 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-[#BDE5D3]">
            <Carrot className="size-7 text-[#1C2F3C]" />
          </div>
          <h3 className="text-[16px] font-semibold text-[#1C2F3C]">{t("ingredients.main.empty.title")}</h3>
          <button onClick={() => setCreateOpen(true)} className="mt-6 flex items-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] transition-colors hover:bg-[#BDE5D3]">
            <Plus className="size-4" />
            {t("ingredients.main.empty.cta")}
          </button>
        </div>
        <MainIngredientModal mode="create" open={createOpen} onOpenChange={setCreateOpen} allSecondaries={allSecondaries} onSuccess={() => { setCreateOpen(false); router.refresh(); }} />
      </>
    );
  }

  return (
    <>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("ingredients.filters.search")}
            className="h-9 rounded-lg border border-[#E0E0E0] px-3 text-[13px] text-[#1C2F3C] placeholder:text-[#BDBDBD] focus:border-[#8CD1B2] focus:outline-none w-48"
          />
          {(["all", "active", "inactive"] as FilterStatus[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${filter === f ? "bg-[#1C2F3C] text-white" : "border border-[#E0E0E0] text-[#828282] hover:border-[#8CD1B2]"}`}
            >
              {t(`ingredients.filters.${f}`)}
            </button>
          ))}
        </div>
        <button onClick={() => setCreateOpen(true)} className="flex items-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] transition-colors hover:bg-[#BDE5D3]">
          <Plus className="size-4" />
          {t("ingredients.main.createButton")}
        </button>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-xl border border-[#E0E0E0] bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#F8F9FA] hover:bg-[#F8F9FA] border-b-[1.5px] border-[#E0E0E0]">
              {["order", "name", "courses", "locales", "secondaryCount_label", "status", "actions"].map((col) => (
                <TableHead key={col} className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">
                  {t(`ingredients.main.table.${col}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((ing) => {
              const name = getIngredientName(ing, adminLocale);
              const translationLocales = ing.translations.map((t) => t.locale as IngredientsLocale);
              const assocCount = assocCountByMain.get(ing.id) ?? 0;
              const courseBadges = getCourseBadges(ing.course_types);
              return (
                <TableRow key={ing.id} className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] transition-colors">
                  <TableCell className="py-[14px] px-4 text-[13px] text-[#828282] font-mono">{ing.display_order}</TableCell>
                  <TableCell className="py-[14px] px-4">
                    <span className="text-[13px] font-medium text-[#1C2F3C]">{name || "—"}</span>
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <div className="flex gap-1 flex-wrap">
                      {courseBadges.length > 0 ? courseBadges.map((b) => (
                        <span key={b.label} className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#1C2F3C]" style={{ backgroundColor: b.color }}>
                          {b.label}
                        </span>
                      )) : <span className="text-[12px] text-[#BDBDBD]">—</span>}
                    </div>
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <div className="flex gap-1">
                      {ALL_LOCALES.map((loc) => (
                        <LocaleBadge key={loc} locale={loc} variant={translationLocales.includes(loc) ? "filled" : "outline"} />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <button
                      onClick={() => { setEditId(ing.id); setEditFocusAssoc(true); }}
                      className="rounded-full bg-[#BDE5D3] px-2.5 py-0.5 text-[11px] font-semibold text-[#1C2F3C] hover:bg-[#8CD1B2] transition-colors"
                    >
                      {t("ingredients.main.table.secondaryCount", { count: assocCount })}
                    </button>
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <Switch checked={ing.is_active} onCheckedChange={() => handleToggleActive(ing)} size="sm" />
                  </TableCell>
                  <TableCell className="py-[14px] px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setEditId(ing.id); setEditFocusAssoc(false); }} className="rounded-lg p-1.5 text-[#BDBDBD] hover:bg-[#F0F0F0] hover:text-[#1C2F3C] transition-colors">
                        <Pencil className="size-4" />
                      </button>
                      <button onClick={() => setDeleteTarget(ing)} className="rounded-lg p-1.5 text-[#BDBDBD] hover:bg-[#FFF0F0] hover:text-[#EB5757] transition-colors">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-[13px] text-[#828282]">
                  {t("ingredients.main.empty.title")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((ing) => {
          const name = getIngredientName(ing, adminLocale);
          const translationLocales = ing.translations.map((t) => t.locale as IngredientsLocale);
          const assocCount = assocCountByMain.get(ing.id) ?? 0;
          const courseBadges = getCourseBadges(ing.course_types);
          return (
            <div key={ing.id} className="rounded-xl border border-[#E0E0E0] bg-white p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[14px] font-semibold text-[#1C2F3C]">{name || "—"}</p>
                  {courseBadges.length > 0 && (
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {courseBadges.map((b) => (
                        <span key={b.label} className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#1C2F3C]" style={{ backgroundColor: b.color }}>
                          {b.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <Switch checked={ing.is_active} onCheckedChange={() => handleToggleActive(ing)} size="sm" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1">
                  {ALL_LOCALES.map((loc) => (
                    <LocaleBadge key={loc} locale={loc} variant={translationLocales.includes(loc) ? "filled" : "outline"} />
                  ))}
                </div>
                <span className="text-[#E0E0E0]">·</span>
                <button onClick={() => { setEditId(ing.id); setEditFocusAssoc(true); }} className="rounded-full bg-[#BDE5D3] px-2.5 py-0.5 text-[11px] font-semibold text-[#1C2F3C]">
                  {t("ingredients.main.table.secondaryCount", { count: assocCount })}
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-[#F0F0F0] pt-2">
                <span className="text-[11px] font-mono text-[#BDBDBD]">#{ing.display_order}</span>
                <div className="flex gap-0.5">
                  <button onClick={() => { setEditId(ing.id); setEditFocusAssoc(false); }} className="rounded-lg p-1.5 text-[#BDBDBD] hover:text-[#1C2F3C] transition-colors"><Pencil className="size-4" /></button>
                  <button onClick={() => setDeleteTarget(ing)} className="rounded-lg p-1.5 text-[#BDBDBD] hover:text-[#EB5757] transition-colors"><Trash2 className="size-4" /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modals */}
      <MainIngredientModal
        mode="create"
        open={createOpen}
        onOpenChange={setCreateOpen}
        allSecondaries={allSecondaries}
        onSuccess={() => { setCreateOpen(false); router.refresh(); }}
      />
      {editId && (
        <MainIngredientModal
          mode="edit"
          ingredientId={editId}
          open={!!editId}
          onOpenChange={(open) => { if (!open) setEditId(null); }}
          allSecondaries={allSecondaries}
          initialAssociationFocus={editFocusAssoc}
          onSuccess={() => { router.refresh(); }}
        />
      )}

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("ingredients.modal.deleteIngredientConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("ingredients.modal.deleteIngredientConfirmDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("ingredients.modal.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-[#EB5757]/10 text-[#EB5757] hover:bg-[#EB5757]/20">
              {t("ingredients.modal.deleteIngredient")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
