"use client";

import { useTranslations, useLocale } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Wind,
  Droplets,
  Euro,
  Utensils,
  Leaf,
  ChefHat,
  UtensilsCrossed,
  MapPin,
  FileText,
  Camera,
  CheckCircle2,
  Clock,
  CalendarDays,
  Users,
  TrendingDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import type { RecordDetail } from "@/app/actions/dashboard";
import { getIngredientName } from "@/lib/ingredients/locale-fallback";
import type { IngredientMainWithChildren, IngredientsLocale, InterventionsLocale } from "@/types";
import { InterventionTypeColorBadge } from "@/components/interventions/InterventionTypeColorBadge";
import { getInterventionTypeName } from "@/lib/interventions/locale-fallback";
import { Lightbulb } from "lucide-react";
import {
  DINING_CAUSES,
  KITCHEN_CAUSES_SPOILED,
  KITCHEN_CAUSES_SURPLUS,
} from "@/constants/causes";

const CAUSE_NS_MAP_DETAIL = new Map<string, "spoiled" | "surplus" | "dining">();
DINING_CAUSES.forEach((c) => CAUSE_NS_MAP_DETAIL.set(c.id, "dining"));
KITCHEN_CAUSES_SPOILED.forEach((c) => CAUSE_NS_MAP_DETAIL.set(c.id, "spoiled"));
KITCHEN_CAUSES_SURPLUS.forEach((c) => CAUSE_NS_MAP_DETAIL.set(c.id, "surplus"));

const PRIMARY = "#1C2F3C";
const SECONDARY = "#8CD1B2";
const GREEN_LIGHT = "#BDE5D3";
const GRAY_LIGHT = "#E0E0E0";
const GRAY_BG = "#F5F7FA";
const WARNING = "#E2B93B";

interface AssociatedIntervention {
  id: string;
  name: string;
  auto_added: boolean;
  is_active: boolean;
  type: {
    color: string;
    is_active: boolean;
    translations: { locale: string; name: string }[];
  };
}

interface Props {
  record: RecordDetail;
  ingredientsData?: IngredientMainWithChildren[];
  associatedInterventions?: AssociatedIntervention[];
}

export function RecordDetailClient({ record, ingredientsData = [], associatedInterventions = [] }: Props) {
  const t = useTranslations("quantification");
  const tRecords = useTranslations("records.detail");
  const tImpacts = useTranslations("impacts");
  const tKitchen = useTranslations("kitchen");
  const tDining = useTranslations("dining.causes");
  const tIngredientGroups = useTranslations("ingredient_groups");
  const tDestinations = useTranslations("waste_destinations");
  const locale = useLocale() as InterventionsLocale;

  const fmt = (n: number, d = 1) => formatNumberEu(n, d);

  // Obtiene el nombre del plato: primero desde las traducciones del locale actual,
  // luego fallback al campo food_name legado (hasta migración 033).
  const getFoodName = (item: { translations?: { locale: string; food_name: string }[] }) =>
    item.translations?.find((tr) => tr.locale === locale)?.food_name
    ?? item.translations?.find((tr) => tr.locale === "es")?.food_name
    ?? "—";
  const fmtDate = (s: string) =>
    new Date(s + "T00:00:00").toLocaleDateString(
      locale === "ca" ? "ca-ES" : locale === "eu" ? "eu-ES" : locale === "en" ? "en-GB" : "es-ES",
      { day: "2-digit", month: "long", year: "numeric" }
    );

  // Dining waste chart data
  const courseOrder = [
    "first_course",
    "second_course_garnish",
    "dessert",
    "bread",
  ];
  const courseKey: Record<string, string> = {
    first_course: t("detail_course_first"),
    second_course_garnish: t("detail_course_second_garnish"),
    dessert: t("detail_course_dessert"),
    bread: t("detail_course_bread"),
  };
  const diningChartData = courseOrder
    .map((ct) => ({
      name: courseKey[ct],
      kg: record.dining_waste.find((d) => d.course_type === ct)?.waste_kg ?? 0,
    }))
    .filter((d) => d.kg > 0);

  // Menu items ordered by course
  const menuOrder = ["first_course", "second_course", "garnish", "dessert", "bread"];
  const sortedMenu = [...record.menu_items].sort(
    (a, b) => menuOrder.indexOf(a.course_type) - menuOrder.indexOf(b.course_type)
  );
  const menuCourseKey: Record<string, string> = {
    first_course: t("first_course"),
    second_course: t("second_course"),
    garnish: t("garnish"),
    dessert: t("dessert"),
    bread: t("bread"),
  };

  const translateCause = (causeId: string, hintNs: "spoiled" | "surplus" | "dining") => {
    // Resolve namespace: prefer hint, but fall back to global map for legacy IDs
    // stored in the wrong category. Using the map avoids MISSING_MESSAGE logs.
    const resolvedNs = CAUSE_NS_MAP_DETAIL.get(causeId) ?? hintNs;
    try {
      if (resolvedNs === "spoiled") return tKitchen(`spoiled_causes.${causeId}`);
      if (resolvedNs === "surplus") return tKitchen(`surplus_causes.${causeId}`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return tDining(causeId as any);
    } catch {
      return causeId;
    }
  };

  // Map course_type → ingredient_groups namespace
  const courseTypeToNs: Record<string, string> = {
    first_course: "main",
    second_course: "main",
    garnish: "garnish",
    dessert: "dessert",
    bread: "bread",
  };

  const preferredLocale = (["es", "ca", "eu", "en"].includes(locale) ? locale : "es") as IngredientsLocale;

  const translateMainIngredient = (
    slugOrId: string | null,
    courseType?: string,
    mainIngredientId?: string | null
  ) => {
    // Primary: look up by UUID
    if (mainIngredientId) {
      const main = ingredientsData.find((m) => m.id === mainIngredientId);
      if (main) return getIngredientName(main, preferredLocale);
    }
    // Fallback: look up by slug (legacy — removed after migration 033)
    if (slugOrId) {
      const main = ingredientsData.find((m) => m.slug === slugOrId);
      if (main) return getIngredientName(main, preferredLocale);
      const ns = courseType ? (courseTypeToNs[courseType] ?? "main") : "main";
      try { return tIngredientGroups(`${ns}.${slugOrId}`) as string; } catch { return slugOrId; }
    }
    return "—";
  };

  const translateSecondaryIngredient = (secondaryId: string | null, mainIngredientId: string | null) => {
    if (!secondaryId) return null;
    const main = mainIngredientId ? ingredientsData.find((m) => m.id === mainIngredientId) : null;
    if (main) {
      const sec = main.secondaries.find((s) => s.id === secondaryId);
      if (sec) return getIngredientName(sec, preferredLocale);
    }
    return null;
  };

  const translateDestination = (dest: string | null) => {
    if (!dest) return t("detail_no_destination");
    try {
      return tDestinations(dest);
    } catch {
      return dest;
    }
  };

  const periodLabel: Record<string, string> = {
    before: t("detail_period_before"),
    during: t("detail_period_during"),
    after: t("detail_period_after"),
  };
  const trimesterLabel: Record<string, string> = {
    first: "T1",
    second: "T2",
    third: "T3",
  };

  const kw = record.kitchen_waste;

  return (
    <div className="space-y-5">
      {/* ── HEADER CARD ─────────────────────────────── */}
      <div
        className="rounded-2xl p-5"
        style={{ backgroundColor: PRIMARY, color: "white" }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold">{fmtDate(record.record_date)}</h1>
              <Badge
                className="border-0 text-xs font-medium"
                style={
                  record.status === "completed"
                    ? { backgroundColor: SECONDARY, color: PRIMARY }
                    : { backgroundColor: WARNING, color: PRIMARY }
                }
              >
                {record.status === "completed" ? (
                  <CheckCircle2 className="mr-1 size-3" />
                ) : (
                  <Clock className="mr-1 size-3" />
                )}
                {t(record.status === "completed" ? "status_completed" : "status_draft")}
              </Badge>
              {record.module_scope && record.module_scope !== "both" && (
                <Badge
                  className="border-0 text-xs font-medium"
                  style={{ backgroundColor: WARNING, color: PRIMARY }}
                >
                  {t(`module_scope_${record.module_scope}`)}
                </Badge>
              )}
              {record.is_single_course && (
                <Badge
                  className="border-0 text-xs font-medium"
                  style={{ backgroundColor: GREEN_LIGHT, color: PRIMARY }}
                >
                  {t("single_course_note")}
                </Badge>
              )}
            </div>
            {record.shift_name && (
              <p className="text-sm opacity-80">{record.shift_name}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-1.5 opacity-80">
              <CalendarDays className="size-4" />
              <span>
                {record.school_year ?? "—"}
                {record.trimester && (
                  <span className="ml-1.5 rounded bg-white/15 px-1.5 py-0.5 text-xs font-medium">
                    {trimesterLabel[record.trimester] ?? record.trimester}
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-1.5 opacity-80">
              <Users className="size-4" />
              <span>{record.totalDiners}</span>
            </div>
            <div className="flex items-center gap-1.5 opacity-80">
              <TrendingDown className="size-4" />
              <span>{periodLabel[record.period_type] ?? record.period_type}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── KPI CARDS ───────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KpiCard
          label={t("detail_kpi_total")}
          value={`${fmt(record.totalWasteKg)} kg`}
          sub={`↗ ${fmt(record.kitchenWasteKg)} cocina + ${fmt(record.diningWasteKg)} comedor`}
          color={PRIMARY}
        />
        <KpiCard
          label={t("detail_kpi_per_diner")}
          value={`${fmt(record.wastePerDinerG, 0)} g`}
          sub={`${record.totalDiners} ${t("total_diners").toLowerCase()}`}
          color="#365B73"
        />
        <KpiCard
          label={t("detail_kpi_index")}
          value={`${fmt(record.wasteIndex, 1)}%`}
          sub={t("detail_waste_index_note")}
          color="#365B73"
        />
      </div>

      {/* ── IMPACTS ─────────────────────────────────── */}
      <div
        className="rounded-2xl p-5"
        style={{ backgroundColor: GREEN_LIGHT }}
      >
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide" style={{ color: PRIMARY }}>
          <Leaf className="mr-1.5 inline size-4" />
          {t("detail_impacts")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <ImpactItem
            icon={<Wind className="size-5" />}
            label={tImpacts("co2")}
            value={fmt(record.co2Kg)}
            unit={tImpacts("co2_unit")}
          />
          <ImpactItem
            icon={<Leaf className="size-5" />}
            label={tImpacts("land")}
            value={fmt(record.landPt)}
            unit={tImpacts("land_unit")}
          />
          <ImpactItem
            icon={<Droplets className="size-5" />}
            label={tImpacts("water")}
            value={fmt(record.waterM3)}
            unit={tImpacts("water_unit")}
          />
          <ImpactItem
            icon={<Utensils className="size-5" />}
            label={tImpacts("meals")}
            value={fmt(record.mealsEquiv)}
            unit={tImpacts("meals_unit")}
          />
          <ImpactItem
            icon={<Euro className="size-5" />}
            label={tImpacts("economic")}
            value={fmt(record.economicEur)}
            unit={tImpacts("economic_unit")}
          />
        </div>
      </div>

      {/* ── MENU + DESTINATION ──────────────────────── */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[2fr_1fr]">
        {/* Menu — 2/3 */}
        <div className="lg:col-span-2">
          <SectionCard title={t("detail_menu")} icon={<Utensils className="size-4" />}>
            {record.menu_description && (
              <p className="mb-3 text-sm leading-relaxed text-muted-foreground italic">
                {record.menu_description}
              </p>
            )}
            {sortedMenu.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("detail_no_menu")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <th className="pb-2 pr-4">{t("detail_col_course")}</th>
                      <th className="pb-2 pr-4">{t("detail_col_group")}</th>
                      <th className="hidden sm:table-cell pb-2 pr-4">{t("detail_col_name")}</th>
                      <th className="pb-2 text-right">{t("detail_col_portion")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f0f0]">
                    {sortedMenu.map((item, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-4 font-medium" style={{ color: PRIMARY }}>
                          {menuCourseKey[item.course_type] ?? item.course_type}
                        </td>
                        <td className="py-2 pr-4 text-muted-foreground">
                          <span>{translateMainIngredient(null, item.course_type, item.main_ingredient_id)}</span>
                          {item.secondary_ingredient_id && (() => {
                            const secName = translateSecondaryIngredient(item.secondary_ingredient_id, item.main_ingredient_id);
                            return secName ? <span className="text-[#828282]"> · {secName}</span> : null;
                          })()}
                        </td>
                        <td className="hidden sm:table-cell py-2 pr-4">{getFoodName(item)}</td>
                        <td className="py-2 text-right text-muted-foreground">
                          {item.portion_grams ? `${item.portion_grams} g` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        {/* Destinations + Observations — 1/3 */}
        <div className="space-y-4">
          <SectionCard title={t("detail_destination")} icon={<MapPin className="size-4" />}>
            <div className="space-y-4">
              {/* Destino del excedente (donación) — único por registro */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("surplus_destination_title")}
                </p>
                {record.kitchen_donation_kg > 0 ? (
                  <p className="text-sm">
                    {t("donation_human_kg")}:{" "}
                    <span className="font-medium">
                      {fmt(record.kitchen_donation_kg)} kg
                    </span>
                    {record.kitchen_donation_temperature
                      ? ` · ${record.kitchen_donation_temperature}`
                      : ""}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">—</p>
                )}
              </div>
              {/* Destino del MA — único por registro. El kg es el DA total del
                  día (derivado); los históricos con kg manual muestran ese valor. */}
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("waste_destination")}
                </p>
                {record.kitchen_destination ? (
                  <p className="text-sm">
                    {translateDestination(record.kitchen_destination)}
                    {record.kitchen_destination_kg > 0
                      ? `: ${fmt(record.kitchen_destination_kg)} kg`
                      : record.totalWasteKg > 0
                        ? `: ${fmt(record.totalWasteKg)} kg`
                        : ""}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">—</p>
                )}
              </div>
              {/* Histórico: donación/destino del comedor (registros anteriores a
                  la unificación del destino por registro). Solo si hay datos. */}
              {(record.dining_donation_kg > 0 ||
                record.dining_destination ||
                record.waste_destination ||
                record.waste_destination_detail) && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("dining_destination")}
                  </p>
                  {record.dining_donation_kg > 0 && (
                    <p className="text-sm">
                      {t("donation_human_kg")}:{" "}
                      <span className="font-medium">
                        {fmt(record.dining_donation_kg)} kg
                      </span>
                      {record.dining_donation_temperature
                        ? ` · ${record.dining_donation_temperature}`
                        : ""}
                    </p>
                  )}
                  {record.dining_destination ? (
                    <p className="text-sm">
                      {translateDestination(record.dining_destination)}
                      {record.dining_destination_kg > 0
                        ? `: ${fmt(record.dining_destination_kg)} kg`
                        : ""}
                    </p>
                  ) : record.waste_destination ? (
                    <p className="text-sm">
                      {translateDestination(record.waste_destination)}
                    </p>
                  ) : null}
                  {record.waste_destination_detail && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {record.waste_destination_detail}
                    </p>
                  )}
                </div>
              )}
            </div>
          </SectionCard>

          {(record.observations || record.photo_count > 0) && (
            <SectionCard title={t("detail_observations")} icon={<FileText className="size-4" />}>
              {record.observations ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {record.observations}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">{t("detail_no_observations")}</p>
              )}
              {record.photo_count > 0 && (
                <div className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Camera className="size-4" />
                  {t("detail_photos_count", { count: record.photo_count })}
                </div>
              )}
            </SectionCard>
          )}
        </div>
      </div>

      {/* ── KITCHEN + DINING ────────────────────────── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Kitchen waste */}
        <SectionCard title={t("detail_kitchen")} icon={<ChefHat className="size-4" />}>
          {!kw ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <div className="space-y-5">
              {/* Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <WasteMetric
                  label={t("detail_spoiled_label")}
                  value={kw.spoiled_food_kg}
                  total={record.kitchenWasteKg}
                  color="#EB5757"
                  totalLabel={t("detail_pct_of_total_kitchen")}
                />
                <WasteMetric
                  label={t("detail_surplus_label")}
                  value={kw.service_surplus_kg}
                  total={record.kitchenWasteKg}
                  color={WARNING}
                  totalLabel={t("detail_pct_of_total_kitchen")}
                />
              </div>

              <TotalRow label={t("detail_kitchen_total")} value={record.kitchenWasteKg} />

              {/* Spoiled causes */}
              {kw.spoiled_causes && kw.spoiled_causes.length > 0 && (
                <CausesList
                  title={`${t("detail_causes_label")} — ${t("detail_spoiled_label").toLowerCase()}`}
                  causes={kw.spoiled_causes}
                  other={kw.spoiled_causes_other}
                  ns="spoiled"
                  translate={translateCause}
                  color="#EB5757"
                />
              )}

              {/* Surplus causes */}
              {kw.surplus_causes && kw.surplus_causes.length > 0 && (
                <CausesList
                  title={`${t("detail_causes_label")} — ${t("detail_surplus_label").toLowerCase()}`}
                  causes={kw.surplus_causes}
                  other={kw.surplus_causes_other}
                  ns="surplus"
                  translate={translateCause}
                  color={WARNING}
                />
              )}

              {record.kitchen_comments && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("kitchen_comments")}
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {record.kitchen_comments}
                  </p>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        {/* Dining waste */}
        <SectionCard title={t("detail_dining")} icon={<UtensilsCrossed className="size-4" />}>
          <div className="space-y-5">
            {/* Bar chart */}
            {diningChartData.length > 0 ? (
              <div className="h-[200px] w-full">
                {/* initialDimension > 0 evita el warning de recharts en el
                    primer render (mide -1×-1 hasta el ResizeObserver). */}
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={{ width: 600, height: 200 }}
                >
                  <BarChart
                    layout="vertical"
                    data={diningChartData}
                    margin={{ top: 0, right: 36, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={GRAY_LIGHT}
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "#828282" }}
                      tickFormatter={(v) => `${formatNumberEu(Number(v), 1)} kg`}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={130}
                      tick={{ fontSize: 11, fill: "#828282" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(v) => [`${formatNumberEu(Number(v), 1)} kg`, t("detail_col_waste")]}
                      contentStyle={{
                        fontSize: 12,
                        borderRadius: 8,
                        border: `1px solid ${GRAY_LIGHT}`,
                      }}
                    />
                    <Bar dataKey="kg" radius={[0, 4, 4, 0]}>
                      {diningChartData.map((_, i) => (
                        <Cell key={i} fill={SECONDARY} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}

            <TotalRow label={t("detail_dining_total")} value={record.diningWasteKg} />

            {/* Repeticiones por plato (la causa ya no es por plato) */}
            {record.dining_waste.some(
              (dw) => (dw.repetitions_count ?? 0) > 0,
            ) && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("detail_repetitions_label")}
                </p>
                <ul className="space-y-1.5">
                  {record.dining_waste
                    .filter((dw) => (dw.repetitions_count ?? 0) > 0)
                    .map((dw, i) => (
                      <li
                        key={i}
                        className="rounded-lg border px-3 py-2 text-xs"
                        style={{ borderColor: GRAY_LIGHT }}
                      >
                        <span
                          className="font-medium"
                          style={{ color: PRIMARY }}
                        >
                          {courseKey[dw.course_type] ?? dw.course_type}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          · {dw.repetitions_count}× ({fmt(dw.repetitions_kg ?? 0)} kg)
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            )}

            {/* Legacy global causes (compatibilidad con registros antiguos) */}
            {record.dining_causes.length > 0 && (
              <CausesList
                title={t("detail_causes_label")}
                causes={record.dining_causes}
                other={record.dining_causes_other}
                ns="dining"
                translate={translateCause}
                color={SECONDARY}
              />
            )}

            {record.student_testimonials && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("student_testimonials")}
                </p>
                <p className="text-sm italic leading-relaxed text-muted-foreground">
                  &ldquo;{record.student_testimonials}&rdquo;
                </p>
              </div>
            )}

            {record.dining_comments && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("dining_comments")}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {record.dining_comments}
                </p>
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* ── PHOTOS ──────────────────────────────────── */}
      {record.photo_urls.length > 0 && (
        <SectionCard title={t("detail_photos")} icon={<Camera className="size-4" />}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {record.photo_urls.map((url, i) => (
              <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Foto ${i + 1}`}
                  className="h-32 w-full rounded-lg object-cover border hover:opacity-90 transition-opacity"
                  style={{ borderColor: GRAY_LIGHT }}
                />
              </a>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Intervenciones asociadas */}
      <SectionCard title={tRecords("interventionsSection")} icon={<Lightbulb className="size-4" />}>
        {associatedInterventions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tRecords("noInterventions")}</p>
        ) : (
          <div className="space-y-2">
            {associatedInterventions.map((inv) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const typeName = getInterventionTypeName(inv.type as any, locale);
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const color = inv.type.color as any;
              const archived = !inv.type.is_active || !inv.is_active;
              return (
                <div key={inv.id} className="flex items-start gap-3 py-2 border-b border-[#F5F5F5] last:border-0">
                  <InterventionTypeColorBadge
                    color={color}
                    label={typeName}
                    size="sm"
                    archived={archived}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-[#1C2F3C]">{inv.name}</p>
                    {inv.auto_added && (
                      <p className="text-[11px] text-[#828282] mt-0.5">Añadida automáticamente</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color: string;
}) {
  return (
    <div className="rounded-2xl p-4 text-center" style={{ backgroundColor: color }}>
      <p className="text-xs font-medium text-white/80">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
      {sub && <p className="mt-1 text-[10px] text-white/60">{sub}</p>}
    </div>
  );
}

function ImpactItem({
  icon,
  label,
  value,
  unit,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <div className="text-[#365B73]">{icon}</div>
      <p className="text-[11px] text-[#4F4F4F]">{label}</p>
      <p className="text-base font-bold" style={{ color: PRIMARY }}>
        {value}
      </p>
      <p className="text-[10px] text-[#828282]">{unit}</p>
    </div>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl border bg-white p-5"
      style={{ borderColor: GRAY_LIGHT }}
    >
      <h3
        className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wide"
        style={{ color: PRIMARY }}
      >
        {icon}
        {title}
      </h3>
      {children}
    </div>
  );
}

function WasteMetric({
  label,
  value,
  total,
  color,
  totalLabel,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  totalLabel: string;
}) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="rounded-xl p-3" style={{ backgroundColor: GRAY_BG }}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold" style={{ color: PRIMARY }}>
        {formatNumberEu(value, 1)} kg
      </p>
      <div className="mt-2 h-1.5 rounded-full bg-white">
        <div
          className="h-1.5 rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">
        {formatNumberEu(pct, 0)}% {totalLabel}
      </p>
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: number }) {
  return (
    <div
      className="flex items-center justify-between rounded-lg px-3 py-2"
      style={{ backgroundColor: SECONDARY + "33" }}
    >
      <span className="text-sm font-semibold" style={{ color: PRIMARY }}>
        {label}
      </span>
      <span className="text-base font-bold" style={{ color: PRIMARY }}>
        {formatNumberEu(value, 1)} kg
      </span>
    </div>
  );
}

function CausesList({
  title,
  causes,
  other,
  ns,
  translate,
  color,
}: {
  title: string;
  causes: string[];
  other: string | null;
  ns: "spoiled" | "surplus" | "dining";
  translate: (id: string, ns: "spoiled" | "surplus" | "dining") => string;
  color: string;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-muted-foreground">{title}</p>
      <ul className="space-y-1.5">
        {causes.map((c) => (
          <li key={c} className="flex items-start gap-2">
            <span
              className="mt-1.5 size-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="text-sm leading-snug text-muted-foreground">
              {translate(c, ns)}
            </span>
          </li>
        ))}
        {other && (
          <li className="flex items-start gap-2">
            <span
              className="mt-1.5 size-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="text-sm leading-snug text-muted-foreground">{other}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
