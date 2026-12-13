"use client";

import { useState, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Lightbulb, Pencil, Trash2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { LocaleBadge } from "@/components/ui/locale-badge";
import { InterventionTypeColorBadge } from "@/components/interventions/InterventionTypeColorBadge";
import { InterventionTypeModal } from "./InterventionTypeModal";
import {
  updateInterventionType,
  deleteInterventionType,
} from "@/app/actions/intervention-types";
import { getInterventionTypeName, getInterventionTypeDescription } from "@/lib/interventions/locale-fallback";
import { INTERVENTION_COLOR_TOKENS } from "@/lib/interventions/colors";
import type { InterventionType, InterventionsLocale } from "@/types";

const ALL_LOCALES: InterventionsLocale[] = ["es", "ca", "eu", "en"];
type FilterStatus = "all" | "active" | "inactive";

interface Props {
  types: InterventionType[];
  usageStats: Map<string, number>;
  onCreateClick?: () => void;
}

export function InterventionTypesTable({ types, usageStats, onCreateClick }: Props) {
  const t = useTranslations("admin.interventionTypes");
  const tCommon = useTranslations("common");
  const locale = useLocale() as InterventionsLocale;
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InterventionType | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filtered = types.filter((it) => {
    if (filter === "active" && !it.is_active) return false;
    if (filter === "inactive" && it.is_active) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchesName = it.translations.some((tr) => tr.name.toLowerCase().includes(q));
      const matchesSlug = (it.slug ?? "").toLowerCase().includes(q);
      if (!matchesName && !matchesSlug) return false;
    }
    return true;
  });

  function handleToggleActive(it: InterventionType) {
    startTransition(async () => {
      const result = await updateInterventionType(it.id, { is_active: !it.is_active });
      if (result.success) {
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteInterventionType(id);
      if (result.success) {
        toast.success(t("modal.successUpdate"));
        router.refresh();
      } else {
        setDeleteError(result.error);
      }
    });
  }

  if (types.length === 0) {
    return <EmptyState onCreateClick={onCreateClick ?? (() => {})} t={t} />;
  }

  return (
    <>
      {/* Controles */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("filters.search")}
          className="flex-1 rounded-lg border border-[#E0E0E0] px-3 py-2 text-[13px] text-[#333333] placeholder:text-[#BDBDBD] focus:outline-none focus:border-[#8CD1B2] focus:border-[1.5px]"
        />
        <div className="flex rounded-lg border border-[#E0E0E0] overflow-hidden text-[13px]">
          {(["all", "active", "inactive"] as FilterStatus[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-2 transition-colors ${
                filter === f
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
          onClick={() => onCreateClick?.()}
          className="bg-[#8CD1B2] text-[#1C2F3C] hover:bg-[#7BC4A5] font-semibold text-[13px] md:hidden"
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
          <div className="hidden md:block rounded-xl border border-[#E0E0E0] bg-white overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#F8F9FA] hover:bg-[#F8F9FA] border-b-[1.5px] border-[#E0E0E0]">
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-16">{t("table.order")}</TableHead>
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-20">{t("table.color")}</TableHead>
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">{t("table.name")}</TableHead>
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 max-w-[200px]">{t("table.description")}</TableHead>
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4">{t("table.locales")}</TableHead>
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 w-20">{t("table.status")}</TableHead>
                  <TableHead className="text-[12px] font-semibold text-[#828282] uppercase tracking-[0.04em] py-3 px-4 text-center w-24">{t("table.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((it) => {
                  const name = getInterventionTypeName(it, locale);
                  const desc = getInterventionTypeDescription(it, locale);
                  const tokens = INTERVENTION_COLOR_TOKENS[it.color];
                  const interventionCount = usageStats.get(it.id) ?? 0;
                  const canDelete = interventionCount === 0;

                  return (
                    <TableRow key={it.id} className="border-b border-[#E0E0E0] hover:bg-[#FAFAFA] transition-colors duration-150">
                      <TableCell className="text-[13px] text-[#828282] font-mono px-4 py-[14px]">
                        {it.display_order}
                      </TableCell>
                      <TableCell className="px-4 py-[14px]">
                        <div className="relative group">
                          <span
                            className="block w-5 h-5 rounded"
                            style={{
                              backgroundColor: tokens.background,
                              border: `1px solid ${tokens.border}`,
                            }}
                            title={tokens.label}
                          />
                          <span className="absolute left-6 top-0 z-10 hidden group-hover:block bg-[#1C2F3C] text-white text-[11px] rounded px-2 py-1 whitespace-nowrap shadow">
                            {tokens.label}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-[14px]">
                        <button
                          type="button"
                          onClick={() => setEditId(it.id)}
                          className="text-[13px] font-medium text-[#1C2F3C] hover:text-[#8CD1B2] hover:underline text-left"
                        >
                          {name}
                        </button>
                      </TableCell>
                      <TableCell className="px-4 py-[14px] max-w-[200px]">
                        <span className="text-[13px] text-[#828282] line-clamp-1">
                          {desc ?? "—"}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-[14px]">
                        <div className="flex gap-1 flex-wrap">
                          {ALL_LOCALES.map((loc) => {
                            const filled = it.translations.some((tr) => tr.locale === loc);
                            return (
                              <LocaleBadge
                                key={loc}
                                locale={loc}
                                variant={filled ? "filled" : "outline"}
                              />
                            );
                          })}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-[14px]">
                        <Switch
                          checked={it.is_active}
                          onCheckedChange={() => handleToggleActive(it)}
                        />
                      </TableCell>
                      <TableCell className="px-4 py-[14px]">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditId(it.id)}
                            className="p-1.5 rounded hover:bg-[#F0F0F0] text-[#828282] hover:text-[#1C2F3C] transition-colors"
                            title={tCommon("edit")}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <div className="relative group">
                            <button
                              type="button"
                              disabled={!canDelete}
                              onClick={() => canDelete && setDeleteTarget(it)}
                              className={`p-1.5 rounded transition-colors ${
                                canDelete
                                  ? "hover:bg-[#FFF5F5] text-[#828282] hover:text-[#EB5757]"
                                  : "text-[#BDBDBD] cursor-not-allowed"
                              }`}
                              title={
                                canDelete
                                  ? tCommon("delete")
                                  : t("table.deleteDisabledTooltip", { count: interventionCount })
                              }
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                            {!canDelete && (
                              <span className="absolute right-6 top-0 z-10 hidden group-hover:block bg-[#1C2F3C] text-white text-[11px] rounded px-2 py-1 whitespace-nowrap shadow max-w-[200px]">
                                {t("table.deleteDisabledTooltip", { count: interventionCount })}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Cards mobile */}
          <div className="md:hidden space-y-3">
            {filtered.map((it) => {
              const name = getInterventionTypeName(it, locale);
              const desc = getInterventionTypeDescription(it, locale);
              const tokens = INTERVENTION_COLOR_TOKENS[it.color];
              const interventionCount = usageStats.get(it.id) ?? 0;
              const canDelete = interventionCount === 0;

              return (
                <div
                  key={it.id}
                  className="rounded-xl border border-[#E0E0E0] overflow-hidden bg-white"
                  style={{ borderLeft: `4px solid ${tokens.border}` }}
                >
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-[#1C2F3C] truncate">
                          {name}
                        </p>
                      </div>
                      <InterventionTypeColorBadge
                        color={it.color}
                        label={tokens.label}
                        size="sm"
                        archived={!it.is_active}
                      />
                    </div>
                    {desc && (
                      <p className="text-[13px] text-[#828282] line-clamp-2">{desc}</p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex gap-1">
                        {ALL_LOCALES.map((loc) => {
                          const filled = it.translations.some((tr) => tr.locale === loc);
                          return (
                            <LocaleBadge
                              key={loc}
                              locale={loc}
                              variant={filled ? "filled" : "outline"}
                            />
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={it.is_active}
                          onCheckedChange={() => handleToggleActive(it)}
                        />
                        <button
                          type="button"
                          onClick={() => setEditId(it.id)}
                          className="p-1.5 rounded hover:bg-[#F0F0F0] text-[#828282]"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canDelete}
                          onClick={() => canDelete && setDeleteTarget(it)}
                          className={`p-1.5 rounded ${canDelete ? "hover:bg-[#FFF5F5] text-[#828282]" : "text-[#BDBDBD] cursor-not-allowed"}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Error eliminación */}
      {deleteError && (
        <div className="mt-3 text-sm text-[#EB5757] bg-[#FFF5F5] border border-[#FFCDD2] rounded-lg px-3 py-2">
          {deleteError}
        </div>
      )}

      {/* Modals */}
      {editId && (
        <InterventionTypeModal
          mode="edit"
          typeId={editId}
          open={!!editId}
          onOpenChange={(o) => !o && setEditId(null)}
        />
      )}

      {/* AlertDialog eliminar tipo */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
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
              onClick={handleDeleteConfirm}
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
      <h3 className="text-[16px] font-semibold text-[#1C2F3C] mb-1">{t("empty.title")}</h3>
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
