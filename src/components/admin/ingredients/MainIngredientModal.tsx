"use client";

import { useState, useEffect, useTransition, useRef } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Loader2, X, ChevronUp, ChevronDown, Plus } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  getMainIngredientById,
  createMainIngredient,
  updateMainIngredient,
  upsertMainIngredientTranslation,
  deleteMainIngredientTranslation,
  setAssociationsForMain,
  deleteMainIngredient,
  listAssociationsForMain,
} from "@/app/actions/ingredients";
import { getIngredientName } from "@/lib/ingredients/locale-fallback";
import type { IngredientCourseType, IngredientMain, IngredientSecondary, IngredientsLocale } from "@/types";

type LocaleTab = { locale: IngredientsLocale; label: string; required: boolean };
const TABS: LocaleTab[] = [
  { locale: "es", label: "Español", required: true },
  { locale: "ca", label: "Català", required: false },
  { locale: "eu", label: "Euskara", required: false },
  { locale: "en", label: "English", required: false },
];

// Cursos del wizard en los que puede aparecer el principal (data-driven, migración 039)
const COURSE_OPTIONS: { value: IngredientCourseType; labelKey: string }[] = [
  { value: "first_course",  labelKey: "ingredients.modal.courses.first_course" },
  { value: "second_course", labelKey: "ingredients.modal.courses.second_course" },
  { value: "garnish",       labelKey: "ingredients.modal.courses.garnish" },
  { value: "dessert",       labelKey: "ingredients.modal.courses.dessert" },
  { value: "bread",         labelKey: "ingredients.modal.courses.bread" },
];

interface AssocItem {
  id: string;
  display_order: number;
}

interface Props {
  mode: "create" | "edit";
  ingredientId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allSecondaries: IngredientSecondary[];
  initialAssociationFocus?: boolean;
  onSuccess: () => void;
}

export function MainIngredientModal({
  mode, ingredientId, open, onOpenChange, allSecondaries, initialAssociationFocus, onSuccess,
}: Props) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const assocRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(false);
  const [ingredient, setIngredient] = useState<IngredientMain | null>(null);
  const [activeTab, setActiveTab] = useState<IngredientsLocale>("es");

  // Form state
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [names, setNames] = useState<Record<IngredientsLocale, string>>({ es: "", ca: "", eu: "", en: "" });
  const [courseTypes, setCourseTypes] = useState<IngredientCourseType[]>([]);
  const [associations, setAssociations] = useState<AssocItem[]>([]);
  const [errors, setErrors] = useState<Partial<Record<IngredientsLocale, string>>>({});

  function toggleCourse(c: IngredientCourseType) {
    setCourseTypes((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  // Picker popover
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");

  // Delete confirms
  const [deleteTranslationLocale, setDeleteTranslationLocale] = useState<IngredientsLocale | null>(null);
  const [deleteIngredientOpen, setDeleteIngredientOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveTab("es");
    setErrors({});
    setPickerSearch("");

    if (mode === "create") {
      setDisplayOrder(0); setIsActive(true);
      setNames({ es: "", ca: "", eu: "", en: "" });
      setCourseTypes([]);
      setAssociations([]);
      setIngredient(null);
      return;
    }

    if (!ingredientId) return;
    setLoading(true);
    Promise.all([
      getMainIngredientById(ingredientId),
      listAssociationsForMain(ingredientId),
    ]).then(([ingRes, assocRes]) => {
      if (ingRes.success) {
        const d = ingRes.data;
        setIngredient(d);
        setDisplayOrder(d.display_order);
        setIsActive(d.is_active);
        const n: Record<IngredientsLocale, string> = { es: "", ca: "", eu: "", en: "" };
        d.translations.forEach((tr) => { n[tr.locale] = tr.name; });
        setNames(n);
        setCourseTypes(d.course_types ?? []);
      } else {
        toast.error(ingRes.error);
      }
      if (assocRes.success) {
        const items: AssocItem[] = assocRes.data.map((a) => ({
          id: a.secondary_ingredient_id,
          display_order: a.display_order,
        })).sort((a, b) => a.display_order - b.display_order);
        setAssociations(items);
      }
      setLoading(false);
      if (initialAssociationFocus) {
        setTimeout(() => assocRef.current?.scrollIntoView({ behavior: "smooth" }), 300);
      }
    });
  }, [open, mode, ingredientId, initialAssociationFocus]);

  function validate(): boolean {
    const newErrors: typeof errors = {};
    if (!names.es.trim()) newErrors.es = t("ingredients.errors.nameRequiredEs");
    setErrors(newErrors);
    if (newErrors.es) setActiveTab("es");
    return Object.keys(newErrors).length === 0;
  }

  function handleClose() {
    if (isPending) return;
    onOpenChange(false);
  }

  function moveAssoc(index: number, dir: -1 | 1) {
    const newArr = [...associations];
    const target = index + dir;
    if (target < 0 || target >= newArr.length) return;
    [newArr[index], newArr[target]] = [newArr[target], newArr[index]];
    setAssociations(newArr);
  }

  function removeAssoc(id: string) {
    setAssociations((prev) => prev.filter((a) => a.id !== id));
  }

  function addAssoc(sec: IngredientSecondary) {
    setAssociations((prev) => [
      ...prev,
      { id: sec.id, display_order: (prev.length + 1) * 10 },
    ]);
    setPickerOpen(false);
    setPickerSearch("");
  }

  const availableSecondaries = allSecondaries.filter(
    (s) => !associations.some((a) => a.id === s.id) &&
      (pickerSearch
        ? s.translations.some((tr) => tr.name.toLowerCase().includes(pickerSearch.toLowerCase())) || (s.slug ?? "").toLowerCase().includes(pickerSearch.toLowerCase())
        : true)
  );

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    startTransition(async () => {
      let id = ingredientId;

      if (mode === "create") {
        const result = await createMainIngredient({
          display_order: displayOrder,
          is_active: isActive,
          course_types: courseTypes,
          translation_es: names.es.trim(),
          translation_ca: names.ca.trim() || undefined,
          translation_eu: names.eu.trim() || undefined,
          translation_en: names.en.trim() || undefined,
        });
        if (!result.success) { toast.error(result.error); return; }
        id = result.data.id;
      } else {
        const updateRes = await updateMainIngredient(id!, {
          display_order: displayOrder,
          is_active: isActive,
          course_types: courseTypes,
        });
        if (!updateRes.success) { toast.error(updateRes.error); return; }

        // Upsert all translations
        for (const loc of ["es", "ca", "eu", "en"] as IngredientsLocale[]) {
          const name = names[loc].trim();
          if (name) {
            const tRes = await upsertMainIngredientTranslation(id!, loc, name);
            if (!tRes.success) { toast.error(tRes.error); return; }
          }
        }
      }

      // Save associations
      const assocWithOrder = associations.map((a, i) => ({
        secondary_ingredient_id: a.id,
        display_order: (i + 1) * 10,
      }));
      const assocRes = await setAssociationsForMain(id!, assocWithOrder);
      if (!assocRes.success) { toast.error(assocRes.error); return; }

      toast.success(mode === "create" ? t("ingredients.modal.successCreate") : t("ingredients.modal.successUpdate"));
      onSuccess();
      if (mode === "create") onOpenChange(false);
      router.refresh();
    });
  }

  function handleDeleteTranslation(locale: IngredientsLocale) {
    if (!ingredientId) return;
    startTransition(async () => {
      const result = await deleteMainIngredientTranslation(ingredientId, locale);
      if (result.success) {
        toast.success(t("ingredients.modal.successUpdate"));
        setNames((prev) => ({ ...prev, [locale]: "" }));
        setIngredient((prev) => prev ? { ...prev, translations: prev.translations.filter((tr) => tr.locale !== locale) } : prev);
        router.refresh();
      } else {
        toast.error(result.error);
      }
      setDeleteTranslationLocale(null);
    });
  }

  function handleDeleteIngredient() {
    if (!ingredientId) return;
    setDeleteIngredientOpen(false);
    startTransition(async () => {
      const result = await deleteMainIngredient(ingredientId);
      if (result.success) {
        toast.success(t("ingredients.modal.successUpdate"));
        onOpenChange(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const hasTranslation = (loc: IngredientsLocale) =>
    ingredient?.translations.some((tr) => tr.locale === loc) || names[loc].trim().length > 0;

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
              {mode === "create" ? t("ingredients.modal.createMainTitle") : t("ingredients.modal.editMainTitle")}
            </DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="size-6 animate-spin text-[#8CD1B2]" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-6 pt-1" noValidate>
              {/* Sección A — Datos generales */}
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-[0.04em]">
                  {t("ingredients.modal.sections.general")}
                </h3>
                <div className="flex items-end gap-3">
                  <div className="w-32 space-y-1.5">
                    <Label className="text-[13px] font-medium text-[#333333]">{t("ingredients.modal.displayOrderLabel")}</Label>
                    <Input
                      type="number"
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(Number(e.target.value))}
                      step={10}
                      className="text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0"
                      disabled={isPending}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={isActive} onCheckedChange={setIsActive} disabled={isPending} />
                  <Label className="text-[13px] font-medium text-[#333333]">{t("ingredients.modal.isActiveLabel")}</Label>
                </div>
              </section>

              {/* Sección — Cursos del wizard */}
              <section className="space-y-2">
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-[0.04em]">
                  {t("ingredients.modal.courses.sectionTitle")}
                </h3>
                <p className="text-[12px] text-gustos-gray-500">{t("ingredients.modal.courses.hint")}</p>
                <div className="flex flex-wrap gap-2">
                  {COURSE_OPTIONS.map((c) => {
                    const active = courseTypes.includes(c.value);
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => toggleCourse(c.value)}
                        disabled={isPending}
                        aria-pressed={active}
                        className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors disabled:opacity-50 ${active ? "bg-gustos-primary text-white" : "border border-gustos-gray-200 text-gustos-gray-500 hover:border-gustos-secondary"}`}
                      >
                        {t(c.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Sección B — Traducciones */}
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-[0.04em]">
                  {t("ingredients.modal.sections.translations")}
                </h3>
                {/* Tabs */}
                <div className="flex gap-0 overflow-x-auto border-b border-[#E0E0E0] -mx-4 px-4">
                  {TABS.map((tab) => (
                    <button
                      key={tab.locale}
                      type="button"
                      onClick={() => setActiveTab(tab.locale)}
                      className={`relative flex items-center gap-1.5 shrink-0 px-4 py-2.5 text-[13px] font-medium transition-colors border-b-2 ${activeTab === tab.locale ? "border-[#8CD1B2] text-[#1C2F3C]" : "border-transparent text-[#828282] hover:text-[#1C2F3C]"}`}
                    >
                      {tab.label}
                      {tab.required && <span className="text-[#EB5757] text-[10px] font-bold">*</span>}
                      <span className={`size-1.5 rounded-full ${errors[tab.locale] ? "bg-[#EB5757]" : hasTranslation(tab.locale) ? "bg-[#27AE60]" : "bg-[#BDBDBD]"}`} />
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-medium text-[#333333]">
                      {t("ingredients.modal.nameLabel")}
                      {activeTab === "es" && <span className="text-[#EB5757] ml-0.5">*</span>}
                    </Label>
                    <Input
                      value={names[activeTab]}
                      onChange={(e) => { setNames((prev) => ({ ...prev, [activeTab]: e.target.value })); setErrors((prev) => { const n = { ...prev }; delete n[activeTab]; return n; }); }}
                      className={`text-[13px] border-[#E0E0E0] focus:border-[#8CD1B2] focus:ring-0 ${errors[activeTab] ? "border-[#EB5757]" : ""}`}
                      disabled={isPending}
                    />
                    {errors[activeTab] && <p className="text-[11px] text-[#EB5757]">{errors[activeTab]}</p>}
                  </div>
                  {mode === "edit" && activeTab !== "es" && hasTranslation(activeTab) && (
                    <button type="button" onClick={() => setDeleteTranslationLocale(activeTab)} className="text-[12px] text-[#EB5757] hover:underline" disabled={isPending}>
                      {t("ingredients.modal.deleteTranslation")}
                    </button>
                  )}
                </div>
              </section>

              {/* Sección C — Secundarios asociados */}
              <section className="space-y-3" ref={assocRef}>
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-[0.04em]">
                  {t("ingredients.modal.sections.associatedSecondaries")}
                </h3>
                {associations.length === 0 ? (
                  <div className="rounded-xl border border-[#E0E0E0] bg-[#FAFAFA] px-4 py-4 text-[13px] text-[#828282]">
                    {t("ingredients.modal.picker.noResults")}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {associations.map((assoc, i) => {
                      const sec = allSecondaries.find((s) => s.id === assoc.id);
                      const name = sec ? getIngredientName(sec, activeTab) : assoc.id;
                      return (
                        <div key={assoc.id} className="flex items-center gap-1.5 rounded-md border border-[#E0E0E0] bg-white px-2 py-1">
                          <div className="flex flex-col">
                            <button type="button" onClick={() => moveAssoc(i, -1)} disabled={i === 0 || isPending} className="rounded p-0.5 text-[#BDBDBD] hover:text-[#1C2F3C] disabled:opacity-30 transition-colors"><ChevronUp className="size-3" /></button>
                            <button type="button" onClick={() => moveAssoc(i, 1)} disabled={i === associations.length - 1 || isPending} className="rounded p-0.5 text-[#BDBDBD] hover:text-[#1C2F3C] disabled:opacity-30 transition-colors"><ChevronDown className="size-3" /></button>
                          </div>
                          <span className="flex-1 text-[12px] text-[#1C2F3C]">{name}</span>
                          <button type="button" onClick={() => removeAssoc(assoc.id)} disabled={isPending} className="rounded-full p-0.5 text-[#BDBDBD] hover:bg-[#FFF0F0] hover:text-[#EB5757] transition-colors" title={t("ingredients.modal.picker.removeAssociation")}>
                            <X className="size-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        disabled={isPending}
                        className="flex items-center gap-1.5 rounded-lg border border-dashed border-[#8CD1B2] px-3 py-2 text-[13px] font-medium text-[#8CD1B2] hover:bg-[#BDE5D3]/20 transition-colors disabled:opacity-50"
                      >
                        <Plus className="size-4" />
                        {t("ingredients.modal.picker.addSecondary")}
                      </button>
                    }
                  />
                  <PopoverContent className="w-72 p-2">
                    <input
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder={t("ingredients.modal.picker.searchPlaceholder")}
                      className="mb-2 w-full rounded-lg border border-[#E0E0E0] px-3 py-2 text-[13px] focus:border-[#8CD1B2] focus:outline-none"
                      autoFocus
                    />
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {availableSecondaries.length === 0 ? (
                        <p className="px-2 py-2 text-[12px] text-[#828282]">{t("ingredients.modal.picker.noResults")}</p>
                      ) : (
                        availableSecondaries.map((sec) => (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => addAssoc(sec)}
                            className="w-full rounded-lg px-3 py-2 text-left text-[13px] text-[#1C2F3C] hover:bg-[#BDE5D3]/30 transition-colors"
                          >
                            {getIngredientName(sec, activeTab)}
                          </button>
                        ))
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </section>

              {/* Footer */}
              <div className="-mx-4 -mb-4 flex items-center justify-between gap-2 border-t border-[#E0E0E0] bg-[#F8F9FA] px-4 py-3 rounded-b-xl">
                {mode === "edit" ? (
                  <button type="button" onClick={() => setDeleteIngredientOpen(true)} disabled={isPending} className="text-[13px] font-medium text-[#EB5757] hover:underline disabled:opacity-50">
                    {t("ingredients.modal.deleteIngredient")}
                  </button>
                ) : <div />}
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={handleClose} disabled={isPending} className="text-[13px] text-[#828282]">
                    {t("ingredients.modal.cancel")}
                  </Button>
                  <button type="submit" disabled={isPending} className="flex items-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] hover:bg-[#BDE5D3] disabled:opacity-50 transition-colors">
                    {isPending && <Loader2 className="size-3.5 animate-spin" />}
                    {isPending ? t("ingredients.modal.saving") : t("ingredients.modal.save")}
                  </button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete translation confirm */}
      <AlertDialog open={!!deleteTranslationLocale} onOpenChange={(open) => { if (!open) setDeleteTranslationLocale(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("ingredients.modal.deleteTranslationConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("ingredients.modal.deleteTranslationConfirmDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("ingredients.modal.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTranslationLocale && handleDeleteTranslation(deleteTranslationLocale)} className="bg-[#EB5757]/10 text-[#EB5757] hover:bg-[#EB5757]/20">
              {t("ingredients.modal.deleteTranslation")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete ingredient confirm */}
      <AlertDialog open={deleteIngredientOpen} onOpenChange={(open) => { if (!open) setDeleteIngredientOpen(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("ingredients.modal.deleteIngredientConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("ingredients.modal.deleteIngredientConfirmDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("ingredients.modal.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteIngredient} className="bg-[#EB5757]/10 text-[#EB5757] hover:bg-[#EB5757]/20">
              {t("ingredients.modal.deleteIngredient")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
