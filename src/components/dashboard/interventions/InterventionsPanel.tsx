"use client";

import { useState, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Lightbulb, Pencil, AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { InterventionTypeColorBadge } from "@/components/interventions/InterventionTypeColorBadge";
import { InterventionModal } from "./InterventionModal";
import { updateIntervention } from "@/app/actions/interventions";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import type { InterventionWithType, InterventionType, InterventionsLocale } from "@/types";

type FilterStatus = "all" | "active" | "inactive";

interface OverlapWarning {
  type: string;
  count?: number;
  overlapping?: { name: string; start_date: string; end_date: string }[];
}

interface Props {
  interventions: InterventionWithType[];
  types: InterventionType[];
}

export function InterventionsPanel({ interventions, types }: Props) {
  const t = useTranslations("school.interventions");
  const tCommon = useTranslations("common");
  const locale = useLocale() as InterventionsLocale;
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [warning, setWarning] = useState<OverlapWarning | null>(null);

  const activeTypes = types.filter((t) => t.is_active);

  const filtered = interventions.filter((inv) => {
    if (statusFilter === "active" && !inv.is_active) return false;
    if (statusFilter === "inactive" && inv.is_active) return false;
    if (typeFilter !== "all" && inv.intervention_type_id !== typeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = inv.name.toLowerCase().includes(q);
      const matchType = getInterventionTypeName(inv.type, locale).toLowerCase().includes(q);
      if (!matchName && !matchType) return false;
    }
    return true;
  });

  function handleToggleActive(inv: InterventionWithType) {
    startTransition(async () => {
      const result = await updateIntervention(inv.id, { is_active: !inv.is_active });
      if (result.success) {
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function formatDateRange(start: string, end: string) {
    const fmt = (d: string) =>
      new Date(d + "T00:00:00").toLocaleDateString(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    return `${fmt(start)} → ${fmt(end)}`;
  }

  function formatDuration(start: string, end: string): string {
    const s = new Date(start + "T00:00:00");
    const e = new Date(end + "T00:00:00");
    const days = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
    if (days >= 60) return t("table.durationMonths", { count: Math.round(days / 30) });
    return t("table.durationDays", { count: days });
  }

  if (interventions.length === 0) {
    return (
      <>
        <EmptyState onCreateClick={() => setCreateOpen(true)} t={t} />
        <InterventionModal
          mode="create"
          types={activeTypes}
          open={createOpen}
          onOpenChange={setCreateOpen}
        />
      </>
    );
  }

  return (
    <>
      {/* Warning banner */}
      {warning && (
        <div className="flex items-start gap-3 bg-[#FFF5D6] border border-[#F5E3AE] rounded-xl px-4 py-3 mb-4">
          <AlertTriangle className="size-4 text-[#E2B93B] shrink-0 mt-0.5" />
          <div className="flex-1 text-[13px] text-[#4F4F4F]">
            {warning.type === "overlap" && (
              <>
                <p className="font-semibold">{t("warnings.overlapTitle")}</p>
                <p className="mt-0.5">{t("warnings.overlapDescription")}</p>
                {warning.overlapping && warning.overlapping.length > 0 && (
                  <ul className="mt-1 list-disc list-inside space-y-0.5">
                    {warning.overlapping.map((o, i) => (
                      <li key={i}>
                        "{o.name}" ({o.start_date.slice(5).replace("-", "/")} → {o.end_date.slice(5).replace("-", "/")})
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            {warning.type === "orphaned_links" && (
              <p>{t("warnings.orphanedLinks", { count: warning.count ?? 0 })}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setWarning(null)}
            className="text-[#828282] hover:text-[#1C2F3C]"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Controles */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("filters.search")}
          className="w-full min-w-0 sm:flex-1 rounded-lg border border-[#E0E0E0] px-3 py-2 text-[13px] text-[#333333] placeholder:text-[#BDBDBD] focus:outline-none focus:border-[#8CD1B2] focus:border-[1.5px]"
        />
        <Select value={typeFilter} onValueChange={(v) => v && setTypeFilter(v)}>
          <SelectTrigger className="w-full min-w-0 sm:flex-1 text-[13px]">
            {/* Render manual del valor seleccionado: base-ui mostraría el UUID con <SelectValue /> */}
            {typeFilter === "all" ? (
              <span className="flex-1 text-left">{t("filters.allTypes")}</span>
            ) : (
              (() => {
                const sel = types.find((ty) => ty.id === typeFilter);
                if (!sel) return <span className="flex-1 text-left">{t("filters.allTypes")}</span>;
                const tok = INTERVENTION_COLOR_TOKENS[sel.color];
                return (
                  <span className="flex items-center gap-2 flex-1 text-left">
                    <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tok.border }} />
                    {getInterventionTypeName(sel, locale)}
                  </span>
                );
              })()
            )}
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.allTypes")}</SelectItem>
            {types.map((ty) => (
              <SelectItem key={ty.id} value={ty.id}>
                <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: INTERVENTION_COLOR_TOKENS[ty.color].border }} />
                {getInterventionTypeName(ty, locale)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex shrink-0 w-full sm:w-auto rounded-lg border border-[#E0E0E0] overflow-hidden text-[13px]">
          {(["all", "active", "inactive"] as FilterStatus[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`flex-1 sm:flex-none px-3 py-2 transition-colors ${
                statusFilter === f
                  ? "bg-[#1C2F3C] text-white"
                  : "bg-white text-[#828282] hover:bg-[#F5F5F5]"
              }`}
            >
              {t(`filters.${f}`)}
            </button>
          ))}
        </div>
        <Button
          size="sm"
          onClick={() => setCreateOpen(true)}
          className="w-full sm:w-auto bg-[#8CD1B2] text-[#1C2F3C] hover:bg-[#7BC4A5] font-semibold text-[13px] md:hidden"
        >
          {t("createButton")}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-[13px] text-[#828282] py-8">
          {tCommon("no_results")}
        </p>
      ) : (
        <>
          {/* Tabla desktop */}
          <div className="hidden md:block rounded-xl border border-[#E0E0E0] overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-[#F9F9F9]">
                  {["type", "name", "dates", "status", "actions"].map((col) => (
                    <th
                      key={col}
                      className="text-left text-[12px] font-semibold text-[#1C2F3C] px-4 py-3"
                    >
                      {t(`table.${col}` as Parameters<typeof t>[0])}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {filtered.map((inv) => {
                  const typeArchived = !inv.type.is_active;
                  return (
                    <tr key={inv.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3">
                        <InterventionTypeColorBadge
                          color={inv.type.color}
                          label={getInterventionTypeName(inv.type, locale)}
                          size="sm"
                          archived={typeArchived}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setEditId(inv.id)}
                          className="text-[13px] font-medium text-[#1C2F3C] hover:text-[#8CD1B2] hover:underline text-left"
                        >
                          {inv.name}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[13px] text-[#333333]">
                          {formatDateRange(inv.start_date, inv.end_date)}
                        </p>
                        <p className="text-[11px] text-[#828282]">
                          ({formatDuration(inv.start_date, inv.end_date)})
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div
                          title={typeArchived ? t("table.typeArchivedTooltip") : undefined}
                          className={typeArchived ? "opacity-40" : undefined}
                        >
                          <Switch
                            checked={inv.is_active}
                            onCheckedChange={() => !typeArchived && handleToggleActive(inv)}
                            disabled={typeArchived}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setEditId(inv.id)}
                          className="p-1.5 rounded hover:bg-[#F0F0F0] text-[#828282] hover:text-[#1C2F3C]"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards mobile */}
          <div className="md:hidden space-y-3">
            {filtered.map((inv) => {
              const typeArchived = !inv.type.is_active;
              return (
                <div
                  key={inv.id}
                  className="rounded-xl border border-[#E0E0E0] overflow-hidden bg-white"
                  style={{
                    borderLeft: `4px solid ${typeArchived ? "#BDBDBD" : INTERVENTION_COLOR_TOKENS[inv.type.color].border}`,
                  }}
                >
                  <div className="p-4 space-y-2">
                    <InterventionTypeColorBadge
                      color={inv.type.color}
                      label={getInterventionTypeName(inv.type, locale)}
                      size="sm"
                      archived={typeArchived}
                    />
                    <p className="text-[14px] font-semibold text-[#1C2F3C]">{inv.name}</p>
                    <p className="text-[12px] text-[#828282]">
                      {formatDateRange(inv.start_date, inv.end_date)}{" "}
                      ({formatDuration(inv.start_date, inv.end_date)})
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <Switch
                        checked={inv.is_active}
                        onCheckedChange={() => !typeArchived && handleToggleActive(inv)}
                        disabled={typeArchived}
                      />
                      <button
                        type="button"
                        onClick={() => setEditId(inv.id)}
                        className="p-1.5 rounded hover:bg-[#F0F0F0] text-[#828282]"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modals */}
      <InterventionModal
        mode="create"
        types={activeTypes}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={(w) => w && setWarning(w)}
      />
      {editId && (
        <InterventionModal
          mode="edit"
          interventionId={editId}
          types={activeTypes}
          open={!!editId}
          onOpenChange={(o) => !o && setEditId(null)}
          onSuccess={(w) => w && setWarning(w)}
        />
      )}
    </>
  );
}

function EmptyState({
  onCreateClick,
  t,
}: {
  onCreateClick: () => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-14 h-14 rounded-full bg-[#BDE5D3] flex items-center justify-center mb-4">
        <Lightbulb className="size-7 text-[#1C2F3C]" />
      </div>
      <h3 className="text-[16px] font-semibold text-[#1C2F3C] mb-1">
        {t("empty.title")}
      </h3>
      <p className="text-[13px] text-[#828282] mb-5 max-w-sm">{t("empty.subtitle")}</p>
      <Button
        onClick={onCreateClick}
        className="bg-[#8CD1B2] text-[#1C2F3C] hover:bg-[#7BC4A5] font-semibold text-[13px]"
      >
        {t("empty.cta")}
      </Button>
    </div>
  );
}
