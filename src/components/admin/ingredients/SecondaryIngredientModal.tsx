"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Loader2, X, Plus, AlertCircle } from "lucide-react";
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
  getSecondaryIngredientById,
  createSecondaryIngredient,
  updateSecondaryIngredient,
  upsertSecondaryIngredientTranslation,
  deleteSecondaryIngredientTranslation,
  setAssociationsForSecondary,
  deleteSecondaryIngredient,
  listAssociationsForSecondary,
} from "@/app/actions/ingredients";
import { getIngredientName } from "@/lib/ingredients/locale-fallback";
import type { IngredientMain, IngredientsLocale } from "@/types";

type LocaleTab = { locale: IngredientsLocale; label: string; required: boolean };
const TABS: LocaleTab[] = [
  { locale: "es", label: "Español", required: true },
  { locale: "ca", label: "Català", required: false },
  { locale: "eu", label: "Euskara", required: false },
  { locale: "en", label: "English", required: false },
];

interface MainAssocItem {
  id: string;
}

interface Props {
  mode: "create" | "edit";
  ingredientId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allMains: IngredientMain[];
  initialMainId?: string;
  onSuccess: () => void;
}

export function SecondaryIngredientModal({
  mode, ingredientId, open, onOpenChange, allMains, initialMainId, onSuccess,
}: Props) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<IngredientsLocale>("es");
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [names, setNames] = useState<Record<IngredientsLocale, string>>({ es: "", ca: "", eu: "", en: "" });
  const [associations, setAssociations] = useState<MainAssocItem[]>([]);
  const [errors, setErrors] = useState<Partial<Record<IngredientsLocale, string>>>({});

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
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
      setAssociations(initialMainId ? [{ id: initialMainId }] : []);
      return;
    }

    if (!ingredientId) return;
    setLoading(true);
    Promise.all([
      getSecondaryIngredientById(ingredientId),
      listAssociationsForSecondary(ingredientId),
    ]).then(([ingRes, assocRes]) => {
      if (ingRes.success) {
        const d = ingRes.data;
        setDisplayOrder(d.display_order);
        setIsActive(d.is_active);
        const n: Record<IngredientsLocale, string> = { es: "", ca: "", eu: "", en: "" };
        d.translations.forEach((tr) => { n[tr.locale] = tr.name; });
        setNames(n);
      } else {
        toast.error(ingRes.error);
      }
      if (assocRes.success) {
        setAssociations(assocRes.data.map((mainId) => ({ id: mainId })));
      }
      setLoading(false);
    });
  }, [open, mode, ingredientId, initialMainId]);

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

  function removeAssoc(id: string) {
    setAssociations((prev) => prev.filter((a) => a.id !== id));
  }

  function addAssoc(main: IngredientMain) {
    setAssociations((prev) => [...prev, { id: main.id }]);
    setPickerOpen(false);
    setPickerSearch("");
  }

  const hasTranslation = (loc: IngredientsLocale) =>
    names[loc].trim().length > 0;

  const availableMains = allMains.filter(
    (m) => !associations.some((a) => a.id === m.id) &&
      (pickerSearch
        ? m.translations.some((tr) => tr.name.toLowerCase().includes(pickerSearch.toLowerCase())) || m.slug.toLowerCase().includes(pickerSearch.toLowerCase())
        : true)
  );

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    startTransition(async () => {
      let id = ingredientId;

      if (mode === "create") {
        const result = await createSecondaryIngredient({
          slug: null,
          display_order: displayOrder,
          is_active: isActive,
          translation_es: names.es.trim(),
          translation_ca: names.ca.trim() || undefined,
          translation_eu: names.eu.trim() || undefined,
          translation_en: names.en.trim() || undefined,
          associated_main_ids: associations.map((a) => a.id),
        });
        if (!result.success) { toast.error(result.error); return; }
        id = result.data.id;
      } else {
        const updateRes = await updateSecondaryIngredient(id!, {
          display_order: displayOrder,
          is_active: isActive,
        });
        if (!updateRes.success) { toast.error(updateRes.error); return; }

        for (const loc of ["es", "ca", "eu", "en"] as IngredientsLocale[]) {
          const name = names[loc].trim();
          if (name) {
            const tRes = await upsertSecondaryIngredientTranslation(id!, loc, name);
            if (!tRes.success) { toast.error(tRes.error); return; }
          }
        }
      }

      if (mode === "edit") {
        const assocRes = await setAssociationsForSecondary(id!, associations.map((a) => a.id));
        if (!assocRes.success) { toast.error(assocRes.error); return; }
      }

      toast.success(mode === "create" ? t("ingredients.modal.successCreate") : t("ingredients.modal.successUpdate"));
      onSuccess();
      if (mode === "create") onOpenChange(false);
      router.refresh();
    });
  }

  function handleDeleteTranslation(locale: IngredientsLocale) {
    if (!ingredientId) return;
    startTransition(async () => {
      const result = await deleteSecondaryIngredientTranslation(ingredientId, locale);
      if (result.success) {
        toast.success(t("ingredients.modal.successUpdate"));
        setNames((prev) => ({ ...prev, [locale]: "" }));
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
      const result = await deleteSecondaryIngredient(ingredientId);
      if (result.success) {
        toast.success(t("ingredients.modal.successUpdate"));
        onOpenChange(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold text-[#1C2F3C]">
              {mode === "create" ? t("ingredients.modal.createSecondaryTitle") : t("ingredients.modal.editSecondaryTitle")}
            </DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="size-6 animate-spin text-[#8CD1B2]" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-6 pt-1" noValidate>
              {/* Sección A */}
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

              {/* Sección B — Traducciones */}
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-[0.04em]">
                  {t("ingredients.modal.sections.translations")}
                </h3>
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

              {/* Sección C — Principales asociados */}
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-[0.04em]">
                  {t("ingredients.modal.sections.associatedMains")}
                </h3>

                {associations.length === 0 && (
                  <div className="flex items-start gap-3 rounded-xl border border-[#F5E3AE] bg-[#FFF5D6] px-4 py-3">
                    <AlertCircle className="size-4 shrink-0 text-[#E2B93B] mt-0.5" />
                    <p className="text-[13px] text-[#1C2F3C]">{t("ingredients.secondary.notAssociatedWarning")}</p>
                  </div>
                )}

                {associations.length > 0 && (
                  <div className="space-y-1">
                    {associations.map((assoc) => {
                      const main = allMains.find((m) => m.id === assoc.id);
                      const name = main ? getIngredientName(main, activeTab) : assoc.id;
                      return (
                        <div key={assoc.id} className="flex items-center gap-2 rounded-md border border-[#E0E0E0] bg-white px-2 py-1">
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
                        {t("ingredients.modal.picker.addMain")}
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
                      {availableMains.length === 0 ? (
                        <p className="px-2 py-2 text-[12px] text-[#828282]">{t("ingredients.modal.picker.noResults")}</p>
                      ) : (
                        availableMains.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => addAssoc(m)}
                            className="w-full rounded-lg px-3 py-2 text-left text-[13px] text-[#1C2F3C] hover:bg-[#BDE5D3]/30 transition-colors"
                          >
                            {getIngredientName(m, activeTab)}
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
