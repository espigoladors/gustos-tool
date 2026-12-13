"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  getInterventionTypeById,
  createInterventionType,
  updateInterventionType,
  upsertInterventionTypeTranslation,
  deleteInterventionTypeTranslation,
  deleteInterventionType,
} from "@/app/actions/intervention-types";
import { INTERVENTION_COLOR_TOKENS, INTERVENTION_COLORS_ORDER } from "@/lib/interventions/colors";
import type { InterventionType, InterventionColor, InterventionsLocale } from "@/types";

type LocaleTab = { locale: InterventionsLocale; label: string; required: boolean };
const TABS: LocaleTab[] = [
  { locale: "es", label: "🇪🇸 ES", required: true },
  { locale: "ca", label: "CA", required: false },
  { locale: "eu", label: "EU", required: false },
  { locale: "en", label: "EN", required: false },
];

const ALL_LOCALES: InterventionsLocale[] = ["es", "ca", "eu", "en"];

interface Props {
  mode: "create" | "edit";
  typeId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nextDisplayOrder?: number;
}

export function InterventionTypeModal({ mode, typeId, open, onOpenChange, nextDisplayOrder = 0 }: Props) {
  const t = useTranslations("admin.interventionTypes");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [loading, setLoading] = useState(false);
  const [item, setItem] = useState<InterventionType | null>(null);
  const [activeTab, setActiveTab] = useState<InterventionsLocale>("es");

  // Form state
  const [displayOrder, setDisplayOrder] = useState(nextDisplayOrder);
  const [isActive, setIsActive] = useState(true);
  const [color, setColor] = useState<InterventionColor>("green");
  const [names, setNames] = useState<Record<InterventionsLocale, string>>({ es: "", ca: "", eu: "", en: "" });
  const [descriptions, setDescriptions] = useState<Record<InterventionsLocale, string>>({ es: "", ca: "", eu: "", en: "" });
  const [errors, setErrors] = useState<Partial<Record<InterventionsLocale, string>>>({});

  // Alert dialogs
  const [deleteTranslationLocale, setDeleteTranslationLocale] = useState<InterventionsLocale | null>(null);
  const [showDeleteType, setShowDeleteType] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Load data in edit mode
  useEffect(() => {
    if (!open) {
      resetForm();
      return;
    }
    if (mode === "edit" && typeId) {
      setLoading(true);
      getInterventionTypeById(typeId).then((result) => {
        setLoading(false);
        if (result.success) {
          const data = result.data;
          setItem(data);
          setDisplayOrder(data.display_order);
          setIsActive(data.is_active);
          setColor(data.color);
          const n: Record<InterventionsLocale, string> = { es: "", ca: "", eu: "", en: "" };
          const d: Record<InterventionsLocale, string> = { es: "", ca: "", eu: "", en: "" };
          for (const tr of data.translations) {
            n[tr.locale as InterventionsLocale] = tr.name;
            d[tr.locale as InterventionsLocale] = tr.description ?? "";
          }
          setNames(n);
          setDescriptions(d);
        }
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, typeId]);

  function resetForm() {
    setItem(null);
    setDisplayOrder(nextDisplayOrder);
    setIsActive(true);
    setColor("green");
    setNames({ es: "", ca: "", eu: "", en: "" });
    setDescriptions({ es: "", ca: "", eu: "", en: "" });
    setErrors({});
    setActiveTab("es");
    setDeleteError(null);
    setShowDeleteType(false);
    setDeleteTranslationLocale(null);
  }

  function validate(): boolean {
    const newErrors: typeof errors = {};
    if (!names.es.trim()) newErrors.es = t("errors.nameRequiredEs");
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSave() {
    if (!validate()) return;

    startTransition(async () => {
      if (mode === "create") {
        const result = await createInterventionType({
          slug: null,
          color,
          display_order: displayOrder,
          is_active: isActive,
          translation_es: names.es,
          description_es: descriptions.es || null,
          translation_ca: names.ca || undefined,
          description_ca: descriptions.ca || null,
          translation_eu: names.eu || undefined,
          translation_en: names.en || undefined,
        });
        if (result.success) {
          toast.success(t("modal.successCreate"));
          onOpenChange(false);
          router.refresh();
        } else {
          toast.error(result.error);
        }
      } else if (mode === "edit" && typeId) {
        // 1. Update base data
        const baseResult = await updateInterventionType(typeId, {
          color,
          display_order: displayOrder,
          is_active: isActive,
        });
        if (!baseResult.success) {
          toast.error(baseResult.error);
          return;
        }

        // 2. Upsert all locales with content
        for (const locale of ALL_LOCALES) {
          if (names[locale].trim()) {
            const res = await upsertInterventionTypeTranslation(typeId, locale, {
              name: names[locale],
              description: descriptions[locale] || null,
            });
            if (!res.success) {
              toast.error(res.error);
              return;
            }
          }
        }
        toast.success(t("modal.successUpdate"));
        onOpenChange(false);
        router.refresh();
      }
    });
  }

  function handleDeleteTranslation(locale: InterventionsLocale) {
    if (!typeId) return;
    startTransition(async () => {
      const result = await deleteInterventionTypeTranslation(typeId, locale);
      if (result.success) {
        setNames((prev) => ({ ...prev, [locale]: "" }));
        setDescriptions((prev) => ({ ...prev, [locale]: "" }));
        setItem((prev) =>
          prev
            ? { ...prev, translations: prev.translations.filter((tr) => tr.locale !== locale) }
            : prev
        );
        toast.success(t("modal.successUpdate"));
        setDeleteTranslationLocale(null);
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleDeleteType() {
    if (!typeId) return;
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteInterventionType(typeId);
      if (result.success) {
        toast.success(t("modal.successUpdate"));
        setShowDeleteType(false);
        onOpenChange(false);
        router.refresh();
      } else {
        setDeleteError(result.error);
        setShowDeleteType(false);
      }
    });
  }

  const hasTranslation = (locale: InterventionsLocale) =>
    mode === "edit"
      ? item?.translations.some((tr) => tr.locale === locale) ?? false
      : !!names[locale].trim();

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-semibold text-[#1C2F3C]">
              {mode === "create" ? t("modal.createTitle") : t("modal.editTitle")}
            </DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 animate-spin text-[#8CD1B2]" />
            </div>
          ) : (
            <div className="space-y-6 py-2">
              {/* Error from delete type attempt */}
              {deleteError && (
                <div className="text-sm text-[#EB5757] bg-[#FFF5F5] border border-[#FFCDD2] rounded-lg px-3 py-2">
                  {deleteError}
                </div>
              )}

              {/* Sección A — Datos generales */}
              <section>
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-wide mb-4">
                  {t("modal.sections.general")}
                </h3>
                <div className="space-y-4">
                  {/* Orden + activo */}
                  <div className="flex items-center gap-4">
                    <div className="flex-1 space-y-1.5">
                      <Label className="text-[13px] font-medium text-[#333333]">
                        {t("modal.displayOrderLabel")}
                      </Label>
                      <Input
                        type="number"
                        value={displayOrder}
                        onChange={(e) => setDisplayOrder(Number(e.target.value))}
                        step={10}
                        className="text-[13px]"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-5">
                      <Switch
                        checked={isActive}
                        onCheckedChange={setIsActive}
                        id="is-active-switch"
                      />
                      <Label htmlFor="is-active-switch" className="text-[13px] text-[#333333]">
                        {t("modal.isActiveLabel")}
                      </Label>
                    </div>
                  </div>

                  {/* Selector de color */}
                  <div className="space-y-2">
                    <Label className="text-[13px] font-medium text-[#333333]">
                      {t("modal.colorLabel")}
                    </Label>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                      {INTERVENTION_COLORS_ORDER.map((c) => {
                        const tokens = INTERVENTION_COLOR_TOKENS[c];
                        const selected = color === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setColor(c)}
                            className="flex flex-col items-center gap-1 group"
                            aria-label={tokens.label}
                          >
                            <span
                              className="w-8 h-8 rounded-lg transition-transform group-hover:scale-105"
                              style={{
                                backgroundColor: tokens.background,
                                border: selected
                                  ? `2px solid #1C2F3C`
                                  : `1px solid ${tokens.border}`,
                                outline: selected ? `2px solid #1C2F3C` : "none",
                                outlineOffset: selected ? "2px" : "0",
                              }}
                            />
                            <span className="text-[10px] text-[#828282] text-center leading-tight">
                              {tokens.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Sección B — Traducciones */}
              <section>
                <h3 className="text-[13px] font-semibold text-[#1C2F3C] uppercase tracking-wide mb-4">
                  {t("modal.sections.translations")}
                </h3>

                {/* Tab bar */}
                <div className="flex border-b border-[#E0E0E0] mb-4">
                  {TABS.map((tab) => {
                    const filled = hasTranslation(tab.locale);
                    const active = activeTab === tab.locale;
                    return (
                      <button
                        key={tab.locale}
                        type="button"
                        onClick={() => setActiveTab(tab.locale)}
                        className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium border-b-2 transition-colors ${
                          active
                            ? "border-[#8CD1B2] text-[#1C2F3C]"
                            : "border-transparent text-[#828282] hover:text-[#4F4F4F]"
                        }`}
                      >
                        {tab.label}
                        {tab.required && <span className="text-[#EB5757]">*</span>}
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: filled ? "#27AE60" : "#E0E0E0" }}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Tab content */}
                {TABS.map((tab) => {
                  if (tab.locale !== activeTab) return null;
                  const existsInDb =
                    mode === "edit" &&
                    item?.translations.some((tr) => tr.locale === tab.locale);

                  return (
                    <div key={tab.locale} className="space-y-3">
                      <div className="space-y-1.5">
                        <Label className="text-[13px] font-medium text-[#333333]">
                          {t("modal.nameLabel")}
                          {tab.required && <span className="text-[#EB5757] ml-0.5">*</span>}
                        </Label>
                        <Input
                          value={names[tab.locale]}
                          onChange={(e) =>
                            setNames((prev) => ({ ...prev, [tab.locale]: e.target.value }))
                          }
                          placeholder={tab.required ? "" : `(${tab.label})`}
                          className="text-[13px]"
                        />
                        {errors[tab.locale] && (
                          <p className="text-[11px] text-[#EB5757]">{errors[tab.locale]}</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-[13px] font-medium text-[#333333]">
                            {t("modal.descriptionLabel")}
                          </Label>
                          <span className="text-[11px] text-[#BDBDBD]">
                            {t("modal.descriptionHint", {
                              count: descriptions[tab.locale].length,
                            })}
                          </span>
                        </div>
                        <textarea
                          value={descriptions[tab.locale]}
                          onChange={(e) => {
                            if (e.target.value.length <= 500)
                              setDescriptions((prev) => ({
                                ...prev,
                                [tab.locale]: e.target.value,
                              }));
                          }}
                          rows={3}
                          className="w-full rounded-lg border border-[#E0E0E0] px-3 py-2 text-[13px] text-[#333333] placeholder:text-[#BDBDBD] focus:outline-none focus:border-[#8CD1B2] focus:border-[1.5px] resize-none"
                        />
                      </div>

                      {/* Delete translation button (edit mode, non-es) */}
                      {mode === "edit" && tab.locale !== "es" && existsInDb && (
                        <button
                          type="button"
                          onClick={() => setDeleteTranslationLocale(tab.locale)}
                          className="text-[12px] text-[#EB5757] hover:underline"
                        >
                          {t("modal.deleteTranslation")}
                        </button>
                      )}
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-4 border-t border-[#E0E0E0]">
            <div>
              {mode === "edit" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDeleteType(true)}
                  className="text-[#EB5757] hover:text-[#EB5757] hover:bg-[#FFF5F5] text-[13px]"
                >
                  {t("modal.deleteType")}
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
                className="text-[13px]"
              >
                {t("modal.cancel")}
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={isPending || loading}
                className="bg-[#8CD1B2] text-[#1C2F3C] hover:bg-[#7BC4A5] text-[13px] font-semibold"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin mr-1.5" />
                    {t("modal.saving")}
                  </>
                ) : (
                  t("modal.save")
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AlertDialog: Eliminar traducción */}
      <AlertDialog
        open={deleteTranslationLocale !== null}
        onOpenChange={(o) => !o && setDeleteTranslationLocale(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("modal.deleteTranslationConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("modal.deleteTranslationConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("modal.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deleteTranslationLocale && handleDeleteTranslation(deleteTranslationLocale)
              }
              className="bg-[#EB5757] hover:bg-[#D94F4F] text-white"
            >
              {t("modal.deleteTranslation")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog: Eliminar tipo */}
      <AlertDialog open={showDeleteType} onOpenChange={setShowDeleteType}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("modal.deleteTypeConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("modal.deleteTypeConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("modal.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteType}
              className="bg-[#EB5757] hover:bg-[#D94F4F] text-white"
            >
              {t("modal.deleteType")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
