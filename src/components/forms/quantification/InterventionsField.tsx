"use client";

import { useState, useEffect, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import { Sparkles, X, Plus, Search } from "lucide-react";
import { listAllInterventionsCoveringDate } from "@/app/actions/interventions";
import { filterAutoAssignableInterventions } from "@/lib/interventions/auto-assign";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import type { InterventionWithType, InterventionsLocale } from "@/types";
import type { QuantificationFormData } from "@/lib/schemas/quantification";

export interface InterventionLink {
  intervention_id: string;
  auto_added: boolean;
  name: string;
  type: InterventionWithType["type"];
}

interface Props {
  schoolId: string;
  isEditMode: boolean;
  initialLinks?: InterventionLink[];
  onLinksChange: (links: InterventionLink[]) => void;
}

export function InterventionsField({
  schoolId,
  isEditMode,
  initialLinks = [],
  onLinksChange,
}: Props) {
  const t = useTranslations("quantification.interventions");
  const locale = useLocale() as InterventionsLocale;
  const { watch } = useFormContext<QuantificationFormData>();
  const date = watch("date");

  const [selected, setSelected] = useState<InterventionLink[]>(initialLinks);
  const [candidates, setCandidates] = useState<InterventionWithType[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  // IDs quitadas manualmente — no se reañaden aunque el rango siga aplicando
  const manuallyRemovedRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  // Fecha del montaje inicial: en edición no reconciliamos hasta que el usuario la cambia
  const originalDateRef = useRef<string | null>(null);
  // Contador para descartar respuestas obsoletas si la fecha cambia mientras hay una petición en curso
  const requestIdRef = useRef(0);

  // En modo edición, cargar links iniciales (ya vienen por prop)
  useEffect(() => {
    if (isEditMode && initialLinks.length > 0 && !initializedRef.current) {
      setSelected(initialLinks);
      initializedRef.current = true;
    }
  }, [isEditMode, initialLinks]);

  // Carga de candidatos para la fecha + reconciliación de la selección al cambiar la fecha.
  // Crear: auto-rellena siempre. Editar: mantiene los links iniciales en el montaje y solo
  // reconcilia (añade/quita) cuando el usuario CAMBIA la fecha (puede entrar/salir de una
  // intervención). El servidor reconcilia de nuevo al guardar como red de seguridad.
  useEffect(() => {
    if (originalDateRef.current === null) originalDateRef.current = date ?? "";

    // Sin fecha: limpiar candidatos (y la selección solo en creación)
    if (!date) {
      setCandidates([]);
      if (!isEditMode) setSelected([]);
      setLoading(false);
      return;
    }

    const reqId = ++requestIdRef.current;
    setLoading(true);
    listAllInterventionsCoveringDate(schoolId, date).then((result) => {
      // Descartar si llegó una petición posterior
      if (reqId !== requestIdRef.current) return;
      setLoading(false);
      if (!result.success) return;
      const covering = result.data;
      // Auto-asignables: cubren la fecha + intervención activa + tipo activo
      const available = filterAutoAssignableInterventions(covering, date);
      setCandidates(available);

      // En edición no tocamos la selección en el montaje inicial (fecha sin cambiar)
      const dateChanged = date !== originalDateRef.current;
      if (isEditMode && !dateChanged) return;

      const coveringIds = new Set(covering.map((c) => c.id));
      const prev = selected;
      const prevIds = new Set(prev.map((l) => l.intervention_id));
      // Mantener las que siguen cubriendo la fecha (da igual su estado)
      const stillValid = prev.filter((l) => coveringIds.has(l.intervention_id));
      // Avisar de las MANUALES que salieron del rango (se quitan)
      const droppedManual = prev.filter(
        (l) => !coveringIds.has(l.intervention_id) && !l.auto_added
      );
      // Añadir nuevas auto-asignables (no quitadas manualmente)
      const toAdd = available
        .filter((a) => !prevIds.has(a.id) && !manuallyRemovedRef.current.has(a.id))
        .map((a) => ({
          intervention_id: a.id,
          auto_added: true,
          name: a.name,
          type: a.type,
        }));
      setSelected([...stillValid, ...toAdd]);
      droppedManual.forEach((l) =>
        toast.warning(t("removedOutOfRangeToast", { name: l.name }))
      );
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, schoolId, isEditMode]);

  // Sincronizar hacia el padre
  useEffect(() => {
    onLinksChange(selected);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  function removeLink(id: string) {
    manuallyRemovedRef.current.add(id);
    setSelected((prev) => prev.filter((l) => l.intervention_id !== id));
  }

  function addLink(inv: InterventionWithType) {
    setSelected((prev) => {
      if (prev.some((l) => l.intervention_id === inv.id)) return prev;
      return [
        ...prev,
        {
          intervention_id: inv.id,
          auto_added: false,
          name: inv.name,
          type: inv.type,
        },
      ];
    });
    setPickerOpen(false);
    setSearch("");
  }

  const selectedIds = new Set(selected.map((l) => l.intervention_id));
  const filteredCandidates = candidates.filter(
    (c) =>
      !selectedIds.has(c.id) &&
      (search === "" ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        getInterventionTypeName(c.type, locale)
          .toLowerCase()
          .includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-2">
      <div>
        <label className="text-[13px] font-medium text-[#333333]">
          {t("fieldLabel")}
        </label>
        <p className="text-[11px] text-[#828282] mt-0.5">{t("fieldHelper")}</p>
      </div>

      {/* Chips seleccionadas */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((link) => {
            const tokens = INTERVENTION_COLOR_TOKENS[link.type.color];
            return (
              <span
                key={link.intervention_id}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: tokens.background,
                  color: tokens.foreground,
                  border: `0.5px solid ${tokens.border}`,
                }}
              >
                {link.auto_added && (
                  <span title={t("autoAddedTooltip")}>
                    <Sparkles className="size-2.5 shrink-0" />
                  </span>
                )}
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: tokens.border }}
                />
                {link.name}
                <button
                  type="button"
                  onClick={() => removeLink(link.intervention_id)}
                  className="ml-0.5 hover:opacity-60"
                  aria-label="Quitar"
                >
                  <X className="size-2.5" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Botón + Picker */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            if (!pickerOpen && !date) return;
            setPickerOpen((o) => !o);
          }}
          disabled={loading || !date}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#365B73] hover:text-[#1C2F3C] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="size-3.5" />
          {t("addButton")}
          {loading && <span className="text-[10px] text-[#BDBDBD]"> …</span>}
        </button>

        {pickerOpen && (
          <div className="absolute z-20 left-0 top-6 w-72 bg-white rounded-xl border border-[#E0E0E0] shadow-lg overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2 border-b border-[#F0F0F0]">
              <Search className="size-3.5 text-[#BDBDBD] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="flex-1 text-[12px] text-[#333333] placeholder:text-[#BDBDBD] outline-none"
                autoFocus
              />
            </div>
            <div className="max-h-48 overflow-y-auto py-1">
              {filteredCandidates.length === 0 ? (
                <p className="text-[12px] text-[#828282] px-3 py-2">
                  {candidates.length === 0 ? t("noCandidates") : t("noResults")}
                </p>
              ) : (
                filteredCandidates.map((inv) => {
                  const tokens = INTERVENTION_COLOR_TOKENS[inv.type.color];
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => addLink(inv)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-[#333333] hover:bg-[#F5F5F5] text-left"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: tokens.border }}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium truncate">{inv.name}</span>
                        <span className="block text-[10px] text-[#828282] truncate">
                          {getInterventionTypeName(inv.type, locale)}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="border-t border-[#F0F0F0] px-3 py-1.5">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-[11px] text-[#828282] hover:text-[#1C2F3C]"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
