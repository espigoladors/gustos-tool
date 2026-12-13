import fs from "node:fs";
import path from "node:path";
import type { ReportData } from "./types";
import { getReportStrings, courseLabel } from "./translations";
import { formatNumberReport } from "./format";
import { euComitative } from "./eu-grammar";
import { wasteUnit, wasteValueInUnit } from "@/lib/utils/format-numbers";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmt(n: number, d = 1): string {
  return formatNumberReport(n, d);
}

// ─── Bloques HTML del informe ──────────────────────────────────────────────────

function periodBand(data: ReportData, s: ReturnType<typeof getReportStrings>): string {
  const period = data.periodRange
    ? `<strong>${esc(data.periodRange)}</strong>`
    : `<strong>${esc(data.periodStart)}</strong> a <strong>${esc(data.periodEnd)}</strong>`;
  return `
<div class="report-band">
  <span class="report-band__text">
    ${esc(s.periodLabel)} ${period}
  </span>
  <span class="report-band__badge">${fmt(data.totalMenus, 0)} ${esc(s.menus)}</span>
</div>`;
}

function metaRow(data: ReportData, s: ReturnType<typeof getReportStrings>): string {
  const tri = data.trimester ? (s.trimesters[data.trimester] ?? data.trimester) : null;
  return `
<div class="report-meta">
  ${esc(s.measurementDays)} <strong>${data.measurementDays} ${esc(s.days)}</strong>
  ${data.schoolYear ? `&nbsp;/&nbsp; ${esc(s.schoolYearLabel)} <strong>${esc(data.schoolYear)}</strong>` : ""}
  ${tri ? `&nbsp;/&nbsp; ${esc(s.trimesterLabel)} <strong>${esc(tri)}</strong>` : ""}
</div>`;
}

function page1Html(data: ReportData, logoSrc: string): string {
  const s = getReportStrings(data.locale);

  const causeBars = data.topCauses.map((c) => `
<div class="report-cause">
  <p class="report-cause__label">${esc(c.label)}</p>
  <div class="report-cause__track">
    <div class="report-cause__fill" style="width:${Math.max(5, c.pct).toFixed(1)}%">
      <span class="report-cause__pct">${c.pct % 1 === 0 ? c.pct.toFixed(0) : c.pct.toFixed(1)}%</span>
    </div>
  </div>
</div>`).join("");

  return `
<div class="report-page" style="padding-bottom:12mm">
  <!-- Cabecera -->
  <div class="report-header">
    <div>
      <p class="report-header__subtitle">${esc(s.reportLabel)}</p>
      <h1 class="report-header__name">${esc(data.centerName)}</h1>
    </div>
    ${logoSrc ? `<img src="${logoSrc}" alt="GUSTOS" class="report-header__logo">` : ""}
  </div>

  ${periodBand(data, s)}
  ${metaRow(data, s)}

  <!-- KPIs: label + dos filas separadas (números / subtítulos) -->
  <div class="report-kpi">
    <span class="report-kpi__label">${esc(s.wasteSectionLabel).replace(/\n/g, "<br>")}</span>
    <div class="report-kpi__kpis">
      <!-- Fila 1: todos los números en el mismo contexto flex → misma alineación -->
      <div class="report-kpi__row-nums">
        <div class="report-kpi__col">
          <span class="report-kpi__number">${fmt(wasteValueInUnit(data.kpis.totalKg))}<span class="kpi-unit">${wasteUnit(data.kpis.totalKg)}</span></span>
        </div>
        <div class="report-kpi__col">
          <span class="report-kpi__number">${fmt(data.kpis.perPersonG)}<span class="kpi-unit">g</span></span>
        </div>
        <div class="report-kpi__col">
          <span class="report-kpi__number">${fmt(data.kpis.wasteIndexPct)}<span class="kpi-unit">%</span></span>
        </div>
      </div>
      <!-- Fila 2: subtítulos bajo cada número -->
      <div class="report-kpi__row-subs">
        <div class="report-kpi__col">
          <span class="report-kpi__sub">${esc(s.kpiSubTotal)}</span>
        </div>
        <div class="report-kpi__col">
          <span class="report-kpi__sub">${esc(s.kpiSubPerson)}</span>
        </div>
        <div class="report-kpi__col">
          <span class="report-kpi__sub">${esc(s.kpiSubIndex)}</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Indicadores de impacto -->
  <h2 class="report-section-title">${esc(s.impactTitle)}</h2>
  <div class="report-impact">
    <div class="report-impact__row">
      <span class="report-impact__cat">${esc(s.environmental)}</span>
      <span class="report-impact__metric">${esc(s.co2)}</span>
      <span class="report-impact__value">${fmt(data.impact.co2Kg)} kg CO<sub>2</sub>e</span>
    </div>
    <div class="report-impact__row">
      <span class="report-impact__cat"></span>
      <span class="report-impact__metric">${esc(s.water)}</span>
      <span class="report-impact__value">${fmt(data.impact.waterM3)} m<sup>3</sup></span>
    </div>
    <div class="report-impact__row">
      <span class="report-impact__cat"></span>
      <span class="report-impact__metric">${esc(s.land)}</span>
      <span class="report-impact__value">${fmt(data.impact.landPt)} Pt</span>
    </div>
    <div class="report-impact__row report-impact__row--divider">
      <span class="report-impact__cat">${esc(s.social)}</span>
      <span class="report-impact__metric">${esc(s.meals)}</span>
      <span class="report-impact__value">${fmt(data.impact.mealsRecovered)} ${esc(s.menus)}</span>
    </div>
    <div class="report-impact__row report-impact__row--divider">
      <span class="report-impact__cat">${esc(s.economic)}</span>
      <span class="report-impact__metric">${esc(s.cost)}</span>
      <span class="report-impact__value">${fmt(data.impact.costEur)} €</span>
    </div>
  </div>

  <!-- Notas al pie + bibliografía (BL-02) -->
  <div class="report-footnotes">
    <p><strong>1. ${esc(s.footnote1Title)}</strong> ${esc(s.footnote1Body)}</p>
    <p><strong>2. ${esc(s.footnote2Title)}</strong> ${esc(s.footnote2Body)}</p>
    <p><strong>${esc(s.bibliographyTitle)}</strong> ${esc(s.bibliographyBody)}</p>
  </div>

  <!-- Causas -->
  <h2 class="report-section-title">${esc(s.causesTitle)}</h2>
  <div class="report-causes">${causeBars}</div>

  <!-- Footer -->
  <div class="report-footer">
    <span class="report-footer__text">GUSTOS — Espigoladors · Basque Culinary Center · Ausolan · Elika · Generalitat de Catalunya — Financiado por la Unión Europea</span>
    <span class="report-footer__page">1</span>
  </div>
</div>`;
}

function page2Html(data: ReportData, logoSrc: string): string {
  const s = getReportStrings(data.locale);

  // Ranking por ÍNDICE de malbaratament (% sobre lo servido), en barras
  // proporcionales al % (mismo lenguaje visual que las causas). Cada barra lleva
  // el % y, entre paréntesis, los kg desperdiciados (revisión socios 20/07,
  // Pendiente 03). El orden por % lo fija build-report-data/export.ts.
  const foods = data.topFoods.filter((f) => f.mainName && f.totalKg > 0);
  const maxPct = Math.max(...foods.map((f) => f.pct ?? 0), 0);

  const foodRows = foods.map((f) => {
    // El conector va traducido (con / amb / with) y en texto normal, sin negrita.
    // En euskera no existe tal conector: se declina el segundo ingrediente al
    // comitativo -(r)ekin ("Barazkia Ortuariekin").
    const displayText = f.secName
      ? data.locale === "eu"
        ? esc(`${f.mainName} ${euComitative(f.secName)}`)
        : esc(`${f.mainName} ${s.connector} ${f.secName}`)
      : esc(f.mainName);
    const width =
      f.pct !== null && maxPct > 0 ? Math.max(4, (f.pct / maxPct) * 100) : 0;
    const value =
      f.pct !== null
        ? `${fmt(f.pct)} % (${fmt(f.totalKg)} kg)`
        : `${fmt(f.totalKg)} kg`;
    return `
<div class="report-food">
  <p class="report-food__label">
    ${displayText}<span class="report-food__course">${esc(courseLabel(f.courseType, s))}</span>
  </p>
  <div class="report-food__row">
    <div class="report-food__track">
      <div class="report-food__fill" style="width:${width.toFixed(1)}%"></div>
    </div>
    <span class="report-food__value">${value}</span>
  </div>
</div>`;
  }).join("");

  return `
<div class="report-page" style="padding-bottom:12mm">
  <!-- Cabecera compacta -->
  <div class="report-compact-header">
    <span class="report-compact-header__text">
      ${esc(s.reportLabel)}&nbsp;&nbsp;<strong>${esc(data.centerName)}</strong>
    </span>
    ${logoSrc ? `<img src="${logoSrc}" alt="GUSTOS" class="report-compact-header__logo">` : ""}
  </div>

  ${periodBand(data, s)}
  ${metaRow(data, s)}

  <!-- Ranking de alimentos -->
  <h2 class="report-section-title">${esc(s.foodsTitle)}</h2>
  <p class="report-foods-hint">${esc(s.foodsHint)}</p>
  <div class="report-foods">${foodRows}</div>

  <!-- Footer -->
  <div class="report-footer">
    <span class="report-footer__text">GUSTOS — Espigoladors · Basque Culinary Center · Ausolan · Elika · Generalitat de Catalunya — Financiado por la Unión Europea</span>
    <span class="report-footer__page">2</span>
  </div>
</div>`;
}

// ─── HTML completo autónomo ───────────────────────────────────────────────────

function buildFullHtml(reportData: ReportData): string {
  const cwd = process.cwd();

  // Logo en base64
  let logoSrc = "";
  try {
    const buf = fs.readFileSync(path.join(cwd, "public", "logo.png"));
    logoSrc = `data:image/png;base64,${buf.toString("base64")}`;
  } catch { /* sin logo */ }

  // Fuentes Inter locales
  const fontDefs = [
    { weight: 400, file: "Inter-Regular.ttf" },
    { weight: 600, file: "Inter-SemiBold.ttf" },
    { weight: 700, file: "Inter-Bold.ttf" },
  ];
  const fontCSS = fontDefs.map(({ weight, file }) => {
    try {
      const b64 = fs.readFileSync(path.join(cwd, "public", "fonts", file)).toString("base64");
      return `@font-face{font-family:'Inter';font-weight:${weight};src:url('data:font/ttf;base64,${b64}') format('truetype');}`;
    } catch { return ""; }
  }).join("\n");

  // CSS del informe
  let reportCSS = "";
  try {
    reportCSS = fs.readFileSync(
      path.join(cwd, "src", "components", "reports", "report.css"),
      "utf-8"
    );
  } catch { /* sin CSS */ }

  const hasPage2 = reportData.topFoods.filter((f) => f.mainName).length > 0;

  return `<!DOCTYPE html>
<html lang="${reportData.locale}">
<head>
<meta charset="UTF-8">
<title>GUSTOS — ${esc(reportData.centerName)}</title>
<style>
${fontCSS}
${reportCSS}
body { font-family: 'Inter', sans-serif; }
</style>
</head>
<body>
<div class="report-wrapper">
${page1Html(reportData, logoSrc)}
${hasPage2 ? page2Html(reportData, logoSrc) : ""}
</div>
</body>
</html>`;
}

// ─── Función pública ──────────────────────────────────────────────────────────

async function launchBrowser() {
  // Instalaciones con Docker o servidor propio: si PUPPETEER_EXECUTABLE_PATH apunta a
  // un Chromium del sistema, se usa ese (el binario de @sparticuz/chromium está
  // pensado para entornos serverless tipo Vercel/Lambda y solo existe para x64).
  const systemChromium = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (systemChromium) {
    const { default: puppeteerCore } = await import("puppeteer-core");
    return puppeteerCore.launch({
      executablePath: systemChromium,
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });
  }

  // Use sparticuz/chromium in production builds (Vercel, Lambda, Docker).
  // In local dev (`next dev`), NODE_ENV is "development" → use full puppeteer.
  const useServerlessChromium = process.env.NODE_ENV === "production";

  if (useServerlessChromium) {
    // @sparticuz/chromium gates AL2023 lib extraction (libnspr4, libnss3, ...)
    // behind `process.env.VERCEL`. Vercel doesn't reliably expose it at runtime,
    // so we force it before invoking sparticuz.
    if (!process.env.VERCEL) process.env.VERCEL = "1";

    const [{ default: puppeteerCore }, { default: chromium }] = await Promise.all([
      import("puppeteer-core"),
      import("@sparticuz/chromium"),
    ]);

    const executablePath = await chromium.executablePath();

    return puppeteerCore.launch({
      args: chromium.args,
      executablePath,
      headless: true,
    });
  }

  const { default: puppeteer } = await import("puppeteer");
  return puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
}

export async function generateReportPdf(reportData: ReportData): Promise<Buffer> {
  const html = buildFullHtml(reportData);

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    // 794 × 1123 px ≈ 210 × 297 mm a 96 DPI → escala 1:1 con el CSS A4
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluateHandle("document.fonts.ready");
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
