"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  getInterventionById,
  createIntervention,
  updateIntervention,
} from "@/app/actions/interventions";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import type { InterventionType, InterventionsLocale } from "@/types";

interface Props {
  mode: "create" | "edit";
  interventionId?: string;
  types: InterventionType[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (warning?: { type: string; count?: number; overlapping?: { name: string; start_date: string; end_date: string }[] }) => void;
}

interface FormState {
  intervention_type_id: string;
  name: string;
  description: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

const EMPTY: FormState = {
  intervention_type_id: "",
  name: "",
  description: "",
  start_date: "",
  end_date: "",
  is_active: true,
};

export function InterventionModal({ mode, interventionId, types, open, onOpenChange, onSuccess }: Props) {
  const t = useTranslations("school.interventions");
  const locale = useLocale() as InterventionsLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | "general", string>>>({});

  useEffect(() => {
    if (!open) {
      setForm(EMPTY);
      setErrors({});
      return;
    }
    if (mode === "edit" && interventionId) {
      setLoading(true);
      getInterventionById(interventionId).then((result) => {
        setLoading(false);
        if (result.success) {
          const d = result.data;
          setForm({
            intervention_type_id: d.intervention_type_id,
            name: d.name,
            description: d.description ?? "",
            start_date: d.start_date,
            end_date: d.end_date,
            is_active: d.is_active,
          });
        }
      });
    }
  }, [open, mode, interventionId]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validate(): boolean {
    const newErrors: typeof errors = {};
    if (!form.intervention_type_id) newErrors.intervention_type_id = t("modal.errors.typeRequired");
    if (!form.name.trim()) newErrors.name = t("modal.errors.nameRequired");
    else if (form.name.trim().length < 3) newErrors.name = t("modal.errors.nameTooShort");
    else if (form.name.trim().length > 120) newErrors.name = t("modal.errors.nameTooLong");
    if (!form.start_date) newErrors.start_date = t("modal.errors.startDateRequired");
    if (!form.end_date) newErrors.end_date = t("modal.errors.endDateRequired");
    if (form.start_date && form.end_date && form.end_date < form.start_date)
      newErrors.end_date = t("modal.errors.endBeforeStart");
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSave() {
    if (!validate()) return;

    startTransition(async () => {
      const input = {
        intervention_type_id: form.intervention_type_id,
        name: form.name.trim(),
        description: form.description || null,
        start_date: form.start_date,
        end_date: form.end_date,
        is_active: form.is_active,
      };

      if (mode === "create") {
        const result = await createIntervention(input);
        if (result.success) {
          toast.success(t("success.created"));
          onOpenChange(false);
          router.refresh();
          if (result.warning) {
            onSuccess?.({
              type: result.warning.type,
              overlapping: result.warning.overlapping.map((o) => ({
                name: o.name,
                start_date: o.start_date,
                end_date: o.end_date,
              })),
            });
          } else {
            onSuccess?.();
          }
        } else {
          setErrors({ general: result.error });
        }
      } else if (mode === "edit" && interventionId) {
        const result = await updateIntervention(interventionId, input);
        if (result.success) {
          toast.success(t("success.updated"));
          onOpenChange(false);
          router.refresh();
          if (result.warning) {
            onSuccess?.({ type: result.warning.type, count: result.warning.count });
          } else {
            onSuccess?.();
          }
        } else {
          setErrors({ general: result.error });
        }
      }
    });
  }

  return (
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
          <div className="space-y-4 py-2">
            {errors.general && (
              <div className="text-sm text-[#EB5757] bg-[#FFF5F5] border border-[#FFCDD2] rounded-lg px-3 py-2">
                {errors.general}
              </div>
            )}

            {/* Tipo */}
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#333333]">
                {t("modal.typeLabel")}
              </Label>
              <Select
                value={form.intervention_type_id}
                onValueChange={(v) => v && set("intervention_type_id", v)}
              >
                <SelectTrigger className="w-full text-[13px]">
                  {/* Renderizado manual del valor seleccionado para evitar que base-ui muestre el UUID */}
                  {form.intervention_type_id ? (
                    (() => {
                      const sel = types.find((ty) => ty.id === form.intervention_type_id);
                      if (!sel) return <span className="text-muted-foreground">—</span>;
                      const tok = INTERVENTION_COLOR_TOKENS[sel.color];
                      return (
                        <span className="flex items-center gap-2 flex-1 text-left">
                          <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tok.border }} />
                          {getInterventionTypeName(sel, locale)}
                        </span>
                      );
                    })()
                  ) : (
                    <span className="text-muted-foreground flex-1 text-left">—</span>
                  )}
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} className="min-w-[var(--anchor-width)] w-auto">
                  {types.map((ty) => {
                    const tokens = INTERVENTION_COLOR_TOKENS[ty.color];
                    return (
                      <SelectItem key={ty.id} value={ty.id}>
                        <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tokens.border }} />
                        {getInterventionTypeName(ty, locale)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {errors.intervention_type_id && (
                <p className="text-[11px] text-[#EB5757]">{errors.intervention_type_id}</p>
              )}
            </div>

            {/* Nombre */}
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#333333]">
                {t("modal.nameLabel")}
              </Label>
              <Input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                className="text-[13px]"
              />
              <p className="text-[11px] text-[#828282]">{t("modal.nameHint")}</p>
              {errors.name && <p className="text-[11px] text-[#EB5757]">{errors.name}</p>}
            </div>

            {/* Descripción */}
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#333333]">
                {t("modal.descriptionLabel")}
              </Label>
              <textarea
                value={form.description}
                onChange={(e) => {
                  if (e.target.value.length <= 500) set("description", e.target.value);
                }}
                rows={3}
                className="w-full rounded-lg border border-[#E0E0E0] px-3 py-2 text-[13px] text-[#333333] placeholder:text-[#BDBDBD] focus:outline-none focus:border-[#8CD1B2] focus:border-[1.5px] resize-none"
              />
            </div>

            {/* Fechas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#333333]">
                  {t("modal.startDateLabel")}
                </Label>
                <Input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => set("start_date", e.target.value)}
                  className="text-[13px]"
                />
                {errors.start_date && (
                  <p className="text-[11px] text-[#EB5757]">{errors.start_date}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#333333]">
                  {t("modal.endDateLabel")}
                </Label>
                <Input
                  type="date"
                  value={form.end_date}
                  min={form.start_date}
                  onChange={(e) => set("end_date", e.target.value)}
                  className="text-[13px]"
                />
                {errors.end_date && (
                  <p className="text-[11px] text-[#EB5757]">{errors.end_date}</p>
                )}
              </div>
            </div>

            {/* Activo */}
            <div className="flex items-center gap-2">
              <Switch
                checked={form.is_active}
                onCheckedChange={(v) => set("is_active", v)}
                id="int-active"
              />
              <Label htmlFor="int-active" className="text-[13px] text-[#333333]">
                {t("modal.isActiveLabel")}
              </Label>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t border-[#E0E0E0]">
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
      </DialogContent>
    </Dialog>
  );
}
