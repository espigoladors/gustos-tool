import ExcelJS from "exceljs";
import type { ExportData } from "@/app/actions/export";
import { calculateImpacts, calculateWasteIndex } from "@/lib/calculations/impacts";
import {
  translateCause,
  translateCauseTypeLabel,
  type CauseType,
} from "./translate-cause";
import { translateMainIngredient, translateSecondaryIngredient } from "./translate-ingredient";
import { formatNumberEu } from "@/lib/utils/format-numbers";
import type { IngredientMainWithChildren } from "@/types";

// Locale prefix forces Spanish (es-ES) number formatting regardless of recipient's
// Excel locale: thousands "." and decimals ",".
const EU_FMT_INT      = '[$-es-ES]#.##0';
const EU_FMT_1        = '[$-es-ES]#.##0,0';
const EU_FMT_CURRENCY = '[$-es-ES]#.##0,0 "€"';

type MessageNode = string | { [key: string]: MessageNode };

const HEX = {
  primary: "FF1C2F3C",
  secondary: "FF8CD1B2",
  greenLight: "FFBDE5D3",
  yellowLight: "FFFFF5D6",
  grayBg: "FFF5F7FA",
  grayLine: "FFE0E0E0",
  white: "FFFFFFFF",
};

function t(messages: MessageNode, path: string[], fallback = ""): string {
  let cur: MessageNode = messages;
  for (const k of path) {
    if (typeof cur !== "object" || cur === null) return fallback;
    cur = cur[k];
    if (cur === undefined) return fallback;
  }
  return typeof cur === "string" ? cur : fallback;
}

function formatDate(dateStr: string, locale: string): string {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleDateString(
      locale === "ca" ? "ca-ES" : locale === "en" ? "en-US" : locale === "eu" ? "eu-ES" : "es-ES",
      { day: "2-digit", month: "2-digit", year: "numeric" }
    );
  } catch {
    return dateStr;
  }
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEX.primary },
    };
    cell.font = { bold: true, color: { argb: HEX.white }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: HEX.grayLine } },
      bottom: { style: "thin", color: { argb: HEX.grayLine } },
      left: { style: "thin", color: { argb: HEX.grayLine } },
      right: { style: "thin", color: { argb: HEX.grayLine } },
    };
  });
  row.height = 28;
}

function styleTotalsRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEX.secondary },
    };
    cell.font = { bold: true, color: { argb: HEX.primary } };
    cell.border = {
      top: { style: "medium", color: { argb: HEX.primary } },
      bottom: { style: "thin", color: { argb: HEX.grayLine } },
    };
  });
}

function stripeBody(sheet: ExcelJS.Worksheet, firstDataRow: number, lastRow: number) {
  for (let r = firstDataRow; r <= lastRow; r++) {
    if ((r - firstDataRow) % 2 === 1) {
      const row = sheet.getRow(r);
      row.eachCell((cell) => {
        if (!cell.fill) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: HEX.grayBg },
          };
        }
      });
    }
  }
}

// ── Contexto compartido por los escritores de sección ───────────────
type SectionCtx = {
  locale: string;
  messages: MessageNode;
  ingredientsCatalog: IngredientMainWithChildren[];
  xT: (k: string, fb?: string) => string;
  courseLabel: (c: string) => string;
};

type SectionOpts = { ownsSheet?: boolean };

function buildCtx(
  locale: string,
  messages: MessageNode,
  ingredientsCatalog: IngredientMainWithChildren[]
): SectionCtx {
  return {
    locale,
    messages,
    ingredientsCatalog,
    xT: (k: string, fb = "") => t(messages, ["reports", "xlsx", k], fb),
    courseLabel: (c: string) => t(messages, ["reports", "courses", c], c),
  };
}

// ── Escritores de sección (posición-independientes) ─────────────────
// Cada uno escribe en la worksheet DADA (apilando con addRow) y devuelve
// la siguiente fila libre. `ownsSheet` controla los ajustes a nivel de hoja
// (anchos de columna, autoFilter) que solo aplican en el export por-escuela.

function writeSummarySection(
  ws: ExcelJS.Worksheet,
  data: ExportData,
  ctx: SectionCtx,
  opts: SectionOpts = {}
): number {
  const { xT, locale, messages } = ctx;
  const trimesterLabel = data.trimester
    ? t(messages, ["reports", "trimesters", data.trimester], data.trimester)
    : "";

  if (opts.ownsSheet) {
    ws.getColumn(1).width = 34;
    ws.getColumn(2).width = 38;
  }

  const banner = ws.addRow(["GUSTOS", ""]);
  banner.font = { bold: true, size: 18, color: { argb: HEX.white } };
  banner.height = 34;
  ws.mergeCells(banner.number, 1, banner.number, 2);
  const bannerCell = banner.getCell(1);
  bannerCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEX.primary } };
  bannerCell.alignment = { vertical: "middle", horizontal: "center" };
  ws.addRow([]);

  const pairs: [string, string | number][] = [
    [xT("summary_school", "Escuela"), data.schoolName],
    [xT("summary_city", "Ciudad"), data.schoolCity ?? ""],
    [xT("summary_region", "Comunidad Autónoma"), data.schoolRegion ?? ""],
    [xT("summary_school_year", "Curso escolar"), data.schoolYear ?? ""],
    [xT("summary_trimester", "Trimestre"), trimesterLabel],
    [xT("summary_start", "Fecha inicio"), formatDate(data.startDate, locale)],
    [xT("summary_end", "Fecha fin"), formatDate(data.endDate, locale)],
  ];
  for (const [k, v] of pairs) {
    const row = ws.addRow([k, v]);
    row.getCell(1).font = { bold: true, color: { argb: HEX.primary } };
    row.getCell(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEX.yellowLight },
    };
  }

  ws.addRow([]);
  const kpiTitle = ws.addRow([xT("summary_kpis", "Indicadores"), ""]);
  kpiTitle.font = { bold: true, size: 13, color: { argb: HEX.primary } };
  kpiTitle.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: HEX.greenLight },
  };
  ws.mergeCells(`A${kpiTitle.number}:B${kpiTitle.number}`);

  const kpis: [string, string | number, string?][] = [
    [xT("col_total", "DA total (kg)"), data.totals.totalWasteKg],
    [xT("col_dining", "Comedor (kg)"), data.totals.diningWasteKg],
    [xT("col_kitchen", "Cocina (kg)"), data.totals.kitchenWasteKg],
    [xT("col_diners_total", "Total comensales"), data.totals.totalDiners, EU_FMT_INT],
    [xT("col_index", "Índice de DA (comedor) (%)"), data.totals.wasteIndex, EU_FMT_1],
  ];
  for (const [k, v, fmt] of kpis) {
    const row = ws.addRow([k, v]);
    row.getCell(1).font = { bold: true };
    if (typeof v === "number") {
      row.getCell(2).numFmt = fmt ?? EU_FMT_1;
    }
  }

  ws.addRow([]);
  const impactTitle = ws.addRow([xT("summary_impacts", "Impactos"), ""]);
  impactTitle.font = { bold: true, size: 13, color: { argb: HEX.primary } };
  impactTitle.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: HEX.greenLight },
  };
  ws.mergeCells(`A${impactTitle.number}:B${impactTitle.number}`);

  const impacts: [string, number, string][] = [
    [xT("col_co2", "CO₂ (kg CO₂eq)"), data.totals.co2, EU_FMT_1],
    [xT("col_land", "Uso suelo (Pt)"), data.totals.land, EU_FMT_1],
    [xT("col_water", "Agua (m³ H₂O eq)"), data.totals.water, EU_FMT_1],
    [xT("col_meals", "Comidas equivalentes"), data.totals.meals, EU_FMT_1],
    [xT("col_cost", "Coste (€)"), data.totals.economic, EU_FMT_CURRENCY],
  ];
  for (const [k, v, fmt] of impacts) {
    const row = ws.addRow([k, v]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).numFmt = fmt;
  }

  // ── Destino del MA (BUG 01/DARPA-08 v2) ──────────────────────────
  // Donación total + una fila por destino con el sumatorio del DA total
  // (cocina + comedor) de los registros con ese destino. El destino es único
  // por registro (kitchen_destination); en históricos sin él se usa el
  // dining_destination legacy como fallback para no ocultar datos.
  const donationTotal = data.records.reduce(
    (s, r) => s + (r.kitchen_donation_kg || 0) + (r.dining_donation_kg || 0),
    0
  );
  const kgByDestination = new Map<string, number>();
  for (const r of data.records) {
    const dest = r.kitchen_destination || r.dining_destination;
    if (!dest) continue;
    kgByDestination.set(dest, (kgByDestination.get(dest) || 0) + r.totalWasteKg);
  }

  ws.addRow([]);
  const destTitle = ws.addRow([xT("summary_destination", "Destino del DA"), ""]);
  destTitle.font = { bold: true, size: 13, color: { argb: HEX.primary } };
  destTitle.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: HEX.greenLight },
  };
  ws.mergeCells(`A${destTitle.number}:B${destTitle.number}`);

  const donationRow = ws.addRow([
    xT("summary_donation_total", "Donación (alimentación humana) (kg)"),
    donationTotal,
  ]);
  donationRow.getCell(1).font = { bold: true };
  donationRow.getCell(2).numFmt = EU_FMT_1;

  const destLabelSummary = (d: string) => xT(`wd_${d}`, d);
  for (const [dest, kg] of kgByDestination) {
    const row = ws.addRow([`${destLabelSummary(dest)} (kg)`, kg]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).numFmt = EU_FMT_1;
  }

  return ws.rowCount + 1;
}

function writeDailySection(
  ws: ExcelJS.Worksheet,
  data: ExportData,
  ctx: SectionCtx,
  opts: SectionOpts = {}
): number {
  const { xT, locale, messages } = ctx;

  const headers = [
    xT("col_date", "Fecha"),
    xT("col_shift", "Turno"),
    xT("col_school_year", "Curso"),
    xT("col_trimester", "Trimestre"),
    xT("col_module_scope", "Ámbito"),
    xT("col_diners_total", "Total comensales"),
    xT("col_kitchen_spoiled", "Cocina mal estado (kg)"),
    xT("col_kitchen_surplus", "Cocina excedentes (kg)"),
    xT("col_kitchen_total", "Cocina total (kg)"),
    xT("col_first", "1er plato (kg)"),
    xT("col_second", "2º plato (kg)"),
    xT("col_dessert", "Postre (kg)"),
    xT("col_bread", "Pan (kg)"),
    xT("col_dining_total", "Comedor total (kg)"),
    xT("col_total", "DA total (kg)"),
    xT("col_index", "Índice de DA (comedor) (%)"),
    xT("col_menu_description", "Descripción del menú"),
    xT("col_single_course", "Plato único"),
    xT("col_kitchen_destination", "Destino cocina"),
    xT("col_dining_destination", "Destino comedor"),
    xT("col_kitchen_comments", "Comentarios cocina"),
    xT("col_dining_comments", "Comentarios comedor"),
    xT("col_student_testimonials", "Testimonios alumnado"),
    xT("col_kitchen_donation", "Donación cocina (kg)"),
    xT("col_kitchen_dest_kg", "Otro destino cocina (kg)"),
    xT("col_dining_donation", "Donación comedor (kg)"),
    xT("col_dining_dest_kg", "Otro destino comedor (kg)"),
  ];

  const scopeLabel = (s: string | null) => (s ? xT(`module_scope_${s}`, s) : "");
  const destLabel = (d: string | null) => (d ? xT(`wd_${d}`, d) : "");

  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow);
  if (opts.ownsSheet) {
    headers.forEach((h, i) => {
      ws.getColumn(i + 1).width = Math.max(12, h.length + 2);
    });
    ws.getColumn(1).width = 14;
  }

  const getWaste = (row: (typeof data.records)[number], type: string) =>
    (row.dining_waste || []).find((dw) => dw.course_type === type)?.waste_kg || 0;

  const firstData = headerRow.number + 1;

  for (const r of data.records) {
    const kw = r.kitchen_waste?.[0];
    const spoiled = kw?.spoiled_food_kg ?? 0;
    const surplus = kw?.service_surplus_kg ?? 0;
    const trimLabel = r.trimester
      ? t(messages, ["reports", "trimesters", r.trimester], r.trimester)
      : "";

    const row = ws.addRow([
      formatDate(r.record_date, locale),
      r.shift_name ?? "",
      r.school_year ?? "",
      trimLabel,
      scopeLabel(r.module_scope),
      r.totalDiners,
      spoiled,
      surplus,
      r.kitchenWasteKg,
      getWaste(r, "first_course"),
      getWaste(r, "second_course_garnish"),
      getWaste(r, "dessert"),
      getWaste(r, "bread"),
      r.diningWasteKg,
      r.totalWasteKg,
      r.wasteIndex,
      r.menu_description ?? "",
      r.is_single_course ? xT("yes", "Sí") : "",
      destLabel(r.kitchen_destination),
      destLabel(r.dining_destination),
      r.kitchen_comments ?? "",
      r.dining_comments ?? "",
      r.dining_causes?.[0]?.student_testimonials ?? "",
      r.kitchen_donation_kg ?? 0,
      r.kitchen_destination_kg ?? 0,
      r.dining_donation_kg ?? 0,
      r.dining_destination_kg ?? 0,
    ]);
    // Formato numérico por celda (apilable). Col 6 comensales (entero);
    // 7-16 kg + %; 24-27 donación + otro destino por módulo (kg).
    row.getCell(6).numFmt = EU_FMT_INT;
    for (let c = 7; c <= 16; c++) row.getCell(c).numFmt = EU_FMT_1;
    for (let c = 24; c <= 27; c++) row.getCell(c).numFmt = EU_FMT_1;
  }

  const lastData = ws.rowCount;
  stripeBody(ws, firstData, lastData);

  const totalsRow = ws.addRow([
    xT("total", "TOTAL"),
    "",
    "",
    "",
    "",
    data.totals.totalDiners,
    "",
    "",
    data.totals.kitchenWasteKg,
    "",
    "",
    "",
    "",
    data.totals.diningWasteKg,
    data.totals.totalWasteKg,
    data.totals.wasteIndex,
  ]);
  styleTotalsRow(totalsRow);
  totalsRow.getCell(6).numFmt = EU_FMT_INT;
  for (let c = 7; c <= 16; c++) totalsRow.getCell(c).numFmt = EU_FMT_1;

  if (opts.ownsSheet) {
    ws.autoFilter = {
      from: { row: headerRow.number, column: 1 },
      to: { row: headerRow.number, column: headers.length },
    };
  }

  return ws.rowCount + 1;
}

function writeCausesSection(
  ws: ExcelJS.Worksheet,
  data: ExportData,
  ctx: SectionCtx,
  opts: SectionOpts = {}
): number {
  const { xT, locale, messages } = ctx;

  const headers = [
    xT("col_date", "Fecha"),
    xT("col_type", "Tipo"),
    xT("col_cause", "Causa"),
    xT("col_notes", "Observaciones"),
  ];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow);
  if (opts.ownsSheet) {
    ws.getColumn(1).width = 14;
    ws.getColumn(2).width = 26;
    ws.getColumn(3).width = 70;
    ws.getColumn(4).width = 40;
  }

  const firstData = headerRow.number + 1;

  const pushCauses = (
    date: string,
    type: CauseType,
    causes: string[] | null | undefined,
    other: string | null
  ) => {
    if (!causes || causes.length === 0) {
      if (other) {
        ws.addRow([
          formatDate(date, locale),
          translateCauseTypeLabel(type, messages),
          "",
          other,
        ]);
      }
      return;
    }
    for (const id of causes) {
      ws.addRow([
        formatDate(date, locale),
        translateCauseTypeLabel(type, messages),
        translateCause(id, messages, type),
        other ?? "",
      ]);
    }
  };

  for (const r of data.records) {
    for (const kw of r.kitchen_waste || []) {
      pushCauses(r.record_date, "kitchen_spoiled", kw.spoiled_causes, kw.spoiled_causes_other);
      pushCauses(r.record_date, "kitchen_surplus", kw.surplus_causes, kw.surplus_causes_other);
    }
    for (const dc of r.dining_causes || []) {
      pushCauses(r.record_date, "dining", dc.causes, dc.causes_other);
    }
  }

  stripeBody(ws, firstData, ws.rowCount);
  return ws.rowCount + 1;
}

function writeMenusSection(
  ws: ExcelJS.Worksheet,
  data: ExportData,
  ctx: SectionCtx,
  opts: SectionOpts = {}
): number {
  const { xT, courseLabel, locale, ingredientsCatalog } = ctx;

  const headers = [
    xT("col_date", "Fecha"),
    xT("col_course", "Plato"),
    xT("col_group", "Ingrediente principal"),
    xT("col_secondary", "Ingrediente secundario"),
    xT("col_name", "Nombre"),
    xT("col_portion", "Ración (g)"),
  ];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow);
  if (opts.ownsSheet) {
    ws.getColumn(1).width = 14;
    ws.getColumn(2).width = 16;
    ws.getColumn(3).width = 22;
    ws.getColumn(4).width = 22;
    ws.getColumn(5).width = 35;
    ws.getColumn(6).width = 14;
  }

  const firstData = headerRow.number + 1;

  for (const r of data.records) {
    for (const mi of r.menu_items || []) {
      const row = ws.addRow([
        formatDate(r.record_date, locale),
        courseLabel(mi.course_type),
        translateMainIngredient(mi.main_ingredient_id ?? null, locale, ingredientsCatalog),
        translateSecondaryIngredient(mi.secondary_ingredient_id, mi.main_ingredient_id, locale, ingredientsCatalog),
        mi.translations?.find((tr) => tr.locale === locale)?.food_name
          ?? mi.translations?.find((tr) => tr.locale === "es")?.food_name
          ?? "",
        mi.portion_grams ?? "",
      ]);
      row.getCell(6).numFmt = EU_FMT_INT;
    }
  }

  stripeBody(ws, firstData, ws.rowCount);
  return ws.rowCount + 1;
}

function writeImpactsSection(
  ws: ExcelJS.Worksheet,
  data: ExportData,
  ctx: SectionCtx,
  opts: SectionOpts = {}
): number {
  const { xT, locale } = ctx;

  const headers = [
    xT("col_date", "Fecha"),
    xT("col_total", "DA total (kg)"),
    xT("col_co2", "CO₂ (kg CO₂eq)"),
    xT("col_land", "Uso suelo (Pt)"),
    xT("col_water", "Agua (m³ H₂O eq)"),
    xT("col_meals", "Comidas equiv."),
    xT("col_cost", "Coste (€)"),
  ];
  const headerRow = ws.addRow(headers);
  styleHeaderRow(headerRow);
  if (opts.ownsSheet) {
    headers.forEach((h, i) => {
      ws.getColumn(i + 1).width = Math.max(14, h.length + 2);
    });
  }

  const firstData = headerRow.number + 1;

  const applyImpactFmt = (row: ExcelJS.Row) => {
    for (let c = 2; c <= 6; c++) row.getCell(c).numFmt = EU_FMT_1;
    row.getCell(7).numFmt = EU_FMT_CURRENCY;
  };

  for (const r of data.records) {
    const impacts = calculateImpacts(r.totalWasteKg);
    const row = ws.addRow([
      formatDate(r.record_date, locale),
      r.totalWasteKg,
      impacts.co2,
      impacts.land,
      impacts.water,
      impacts.meals,
      impacts.economic,
    ]);
    applyImpactFmt(row);
  }

  stripeBody(ws, firstData, ws.rowCount);

  const totalsRow = ws.addRow([
    xT("total", "TOTAL"),
    data.totals.totalWasteKg,
    data.totals.co2,
    data.totals.land,
    data.totals.water,
    data.totals.meals,
    data.totals.economic,
  ]);
  styleTotalsRow(totalsRow);
  applyImpactFmt(totalsRow);

  return ws.rowCount + 1;
}

export async function generateXLSX(
  data: ExportData,
  locale: string,
  messages: MessageNode,
  ingredientsCatalog: IngredientMainWithChildren[] = []
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "GUSTOS";
  wb.created = new Date();

  const ctx = buildCtx(locale, messages, ingredientsCatalog);
  const { xT } = ctx;

  // 1) Summary
  const wsSummary = wb.addWorksheet(xT("sheet_summary", "Resumen"), {
    properties: { tabColor: { argb: HEX.secondary } },
  });
  writeSummarySection(wsSummary, data, ctx, { ownsSheet: true });

  // 2) Daily records
  const wsDaily = wb.addWorksheet(xT("sheet_daily", "Registros Diarios"), {
    views: [{ state: "frozen", ySplit: 1 }],
    properties: { tabColor: { argb: HEX.primary } },
  });
  writeDailySection(wsDaily, data, ctx, { ownsSheet: true });

  // 3) Causes
  const wsCauses = wb.addWorksheet(xT("sheet_causes", "Causas"), {
    views: [{ state: "frozen", ySplit: 1 }],
    properties: { tabColor: { argb: HEX.greenLight } },
  });
  writeCausesSection(wsCauses, data, ctx, { ownsSheet: true });

  // 4) Menus
  const wsMenus = wb.addWorksheet(xT("sheet_menus", "Menús"), {
    views: [{ state: "frozen", ySplit: 1 }],
    properties: { tabColor: { argb: HEX.yellowLight } },
  });
  writeMenusSection(wsMenus, data, ctx, { ownsSheet: true });

  // 5) Impacts
  const wsImpacts = wb.addWorksheet(xT("sheet_impacts", "Impactos"), {
    views: [{ state: "frozen", ySplit: 1 }],
    properties: { tabColor: { argb: HEX.greenLight } },
  });
  writeImpactsSection(wsImpacts, data, ctx, { ownsSheet: true });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

// ── Export global (todas las escuelas) ──────────────────────────────

/** Sanea un nombre de hoja para Excel: sin `\ / ? * [ ] :`, máx 31 chars, único. */
export function safeSheetName(name: string, used: Set<string>): string {
  const cleaned = (name || "").replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim();
  let base = (cleaned || "Escuela").slice(0, 31);
  let candidate = base;
  let n = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${n})`;
    base = (cleaned || "Escuela").slice(0, 31 - suffix.length);
    candidate = base + suffix;
    n++;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export type GlobalSchoolEntry = { data: ExportData; language: string | null };

export async function generateGlobalWorkbook(input: {
  schoolYear: string;
  perSchool: GlobalSchoolEntry[];
  locale: string;
  messages: MessageNode;
  ingredientsCatalog: IngredientMainWithChildren[];
}): Promise<Buffer> {
  const { perSchool, locale, messages, ingredientsCatalog } = input;
  const wb = new ExcelJS.Workbook();
  wb.creator = "GUSTOS";
  wb.created = new Date();

  const ctx = buildCtx(locale, messages, ingredientsCatalog);
  const { xT } = ctx;
  const langLabel = (code: string | null) =>
    code ? xT(`lang_${code}`, code.toUpperCase()) : "—";

  const usedNames = new Set<string>();

  // ── Hoja 1: Resumen global ────────────────────────────────────────
  const wsGlobal = wb.addWorksheet(
    safeSheetName(xT("sheet_global_summary", "Resumen global"), usedNames),
    {
      views: [{ state: "frozen", ySplit: 1 }],
      properties: { tabColor: { argb: HEX.secondary } },
    }
  );

  const globalHeaders = [
    xT("global_col_school", "Escuela"),
    xT("global_col_language", "Idioma"),
    xT("summary_region", "Comunidad Autónoma"),
    xT("global_col_quantifications", "Nº cuantificaciones"),
    xT("col_diners_total", "Total comensales"),
    xT("col_kitchen", "Cocina (kg)"),
    xT("col_dining", "Comedor (kg)"),
    xT("col_total", "DA total (kg)"),
    xT("col_index", "Índice de DA (comedor) (%)"),
    xT("col_co2", "CO₂ (kg CO₂eq)"),
    xT("col_land", "Uso suelo (Pt)"),
    xT("col_water", "Agua (m³ H₂O eq)"),
    xT("col_meals", "Comidas equivalentes"),
    xT("col_cost", "Coste (€)"),
  ];
  const headerRow = wsGlobal.addRow(globalHeaders);
  styleHeaderRow(headerRow);

  const widths = [30, 12, 24, 18, 16, 14, 14, 14, 18, 16, 14, 16, 18, 16];
  widths.forEach((w, i) => (wsGlobal.getColumn(i + 1).width = w));

  const fmtDataRow = (row: ExcelJS.Row) => {
    row.getCell(4).numFmt = EU_FMT_INT; // nº cuantificaciones
    row.getCell(5).numFmt = EU_FMT_INT; // comensales
    for (let c = 6; c <= 13; c++) row.getCell(c).numFmt = EU_FMT_1; // kg + índice + impactos
    row.getCell(14).numFmt = EU_FMT_CURRENCY; // económico
  };

  let sumDiners = 0,
    sumKitchen = 0,
    sumDining = 0,
    sumTotal = 0,
    sumServed = 0,
    sumCo2 = 0,
    sumLand = 0,
    sumWater = 0,
    sumMeals = 0,
    sumEconomic = 0,
    sumQuant = 0;

  for (const { data, language } of perSchool) {
    const tot = data.totals;
    const servedKg = data.records.reduce((s, r) => s + r.totalServedKg, 0);
    const quant = data.records.length;

    sumQuant += quant;
    sumDiners += tot.totalDiners;
    sumKitchen += tot.kitchenWasteKg;
    sumDining += tot.diningWasteKg;
    sumTotal += tot.totalWasteKg;
    sumServed += servedKg;
    sumCo2 += tot.co2;
    sumLand += tot.land;
    sumWater += tot.water;
    sumMeals += tot.meals;
    sumEconomic += tot.economic;

    const row = wsGlobal.addRow([
      data.schoolName,
      langLabel(language),
      data.schoolRegion ?? "—",
      quant,
      tot.totalDiners,
      tot.kitchenWasteKg,
      tot.diningWasteKg,
      tot.totalWasteKg,
      tot.wasteIndex,
      tot.co2,
      tot.land,
      tot.water,
      tot.meals,
      tot.economic,
    ]);
    fmtDataRow(row);
  }

  stripeBody(wsGlobal, headerRow.number + 1, wsGlobal.rowCount);

  // Fila TOTAL: índice global RECALCULADO sobre los agregados (no promediado).
  const globalIndex = calculateWasteIndex(sumDining, sumServed);
  const totalsRow = wsGlobal.addRow([
    xT("total", "TOTAL"),
    "",
    "",
    sumQuant,
    sumDiners,
    sumKitchen,
    sumDining,
    sumTotal,
    globalIndex,
    sumCo2,
    sumLand,
    sumWater,
    sumMeals,
    sumEconomic,
  ]);
  styleTotalsRow(totalsRow);
  fmtDataRow(totalsRow);

  wsGlobal.autoFilter = {
    from: { row: headerRow.number, column: 1 },
    to: { row: headerRow.number, column: globalHeaders.length },
  };

  // ── Una pestaña por escuela CON datos ─────────────────────────────
  const sectionTitle = (ws: ExcelJS.Worksheet, label: string) => {
    const row = ws.addRow([label]);
    row.font = { bold: true, size: 13, color: { argb: HEX.primary } };
    row.getCell(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEX.greenLight },
    };
    return row;
  };

  for (const { data } of perSchool) {
    if (data.records.length === 0) continue; // sin pestaña; ya consta en Resumen global

    const ws = wb.addWorksheet(safeSheetName(data.schoolName, usedNames), {
      properties: { tabColor: { argb: HEX.primary } },
    });
    // Anchos por defecto razonables para el tab apilado.
    ws.getColumn(1).width = 22;
    for (let c = 2; c <= 27; c++) ws.getColumn(c).width = 15;

    const sections: [string, string, (ws: ExcelJS.Worksheet) => number][] = [
      [xT("sheet_summary", "Resumen"), "summary", (w) => writeSummarySection(w, data, ctx)],
      [xT("sheet_daily", "Registros Diarios"), "daily", (w) => writeDailySection(w, data, ctx)],
      [xT("sheet_causes", "Causas"), "causes", (w) => writeCausesSection(w, data, ctx)],
      [xT("sheet_menus", "Menús"), "menus", (w) => writeMenusSection(w, data, ctx)],
      [xT("sheet_impacts", "Impactos"), "impacts", (w) => writeImpactsSection(w, data, ctx)],
    ];

    for (const [title, , writer] of sections) {
      sectionTitle(ws, title);
      ws.addRow([]);
      writer(ws);
      ws.addRow([]);
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export function generateCSV(
  data: ExportData,
  locale: string = "es",
  messages?: MessageNode
): Buffer {
  // i18n de cabeceras — usamos reports.xlsx.* cuando hay messages disponibles,
  // fallback al texto en español para mantener funcionamiento sin locale.
  const xT = (key: string, fallback: string) =>
    messages ? t(messages, ["reports", "xlsx", key], fallback) : fallback;

  const headers = [
    xT("col_date", "Fecha"),
    xT("col_shift", "Turno"),
    xT("col_school_year", "Curso"),
    xT("col_trimester", "Trimestre"),
    xT("col_diners_total", "Total comensales"),
    xT("col_kitchen_total", "DA cocina (kg)"),
    xT("col_dining_total", "DA comedor (kg)"),
    xT("col_total", "DA total (kg)"),
    xT("col_index", "Índice de DA (comedor) (%)"),
  ];

  const rows = data.records.map((r) => [
    formatDate(r.record_date, locale),
    r.shift_name || "",
    r.school_year || "",
    r.trimester || "",
    r.totalDiners,
    formatNumberEu(r.kitchenWasteKg, 1),
    formatNumberEu(r.diningWasteKg, 1),
    formatNumberEu(r.totalWasteKg, 1),
    formatNumberEu(r.wasteIndex, 1),
  ]);

  const csvContent = [
    headers.join(";"),
    ...rows.map((row) => row.join(";")),
  ].join("\n");

  return Buffer.from(csvContent, "utf-8");
}
