import React from "react";
import type { ReportData } from "@/lib/reports/types";
import { getReportStrings, courseLabel } from "@/lib/reports/translations";
import { formatNumberReport } from "@/lib/reports/format";
import { euComitative } from "@/lib/reports/eu-grammar";

function Fmt({ n, d = 1 }: { n: number; d?: number }) {
  return <>{formatNumberReport(n, d)}</>;
}

export function ReportPage1({
  data,
  logoSrc,
}: {
  data: ReportData;
  logoSrc: string;
}) {
  const s = getReportStrings(data.locale);
  const tri = data.trimester ? (s.trimesters[data.trimester] ?? data.trimester) : null;

  return (
    <div className="report-page" style={{ paddingBottom: "12mm" }}>
      {/* ── Cabecera ── */}
      <div className="report-header">
        <div>
          <p className="report-header__subtitle">{s.reportLabel}</p>
          <h1 className="report-header__name">{data.centerName}</h1>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} alt="GUSTOS" className="report-header__logo" />
      </div>

      {/* ── Franja período ── */}
      <div className="report-band">
        <span className="report-band__text">
          {s.periodLabel}{" "}
          <strong>{data.periodStart}</strong> a{" "}
          <strong>{data.periodEnd}</strong>
        </span>
        <span className="report-band__badge">
          {formatNumberReport(data.totalMenus, 0)} {s.menus}
        </span>
      </div>

      {/* ── Metadatos ── */}
      <div className="report-meta">
        {s.measurementDays} <strong>{data.measurementDays} {s.days}</strong>
        {data.schoolYear && (
          <> &nbsp;/&nbsp; {s.schoolYearLabel} <strong>{data.schoolYear}</strong></>
        )}
        {tri && (
          <> &nbsp;/&nbsp; {s.trimesterLabel} <strong>{tri}</strong></>
        )}
      </div>

      {/* ── KPIs ── */}
      <div className="report-kpi">
        <span className="report-kpi__label">{s.wasteSectionLabel}</span>
        <div className="report-kpi__divider" />
        <div className="report-kpi__item">
          <span className="report-kpi__number">
            <Fmt n={data.kpis.totalKg} />
            <span className="kpi-unit">Kg</span>
          </span>
          <span className="report-kpi__sub">{s.kpiSubTotal}</span>
        </div>
        <div className="report-kpi__divider" />
        <div className="report-kpi__item">
          <span className="report-kpi__number">
            <Fmt n={data.kpis.perPersonG} />
            <span className="kpi-unit">g</span>
          </span>
          <span className="report-kpi__sub">{s.kpiSubPerson}</span>
        </div>
        <div className="report-kpi__divider" />
        <div className="report-kpi__item">
          <span className="report-kpi__number">
            <Fmt n={data.kpis.wasteIndexPct} />
            <span className="kpi-unit">%</span>
          </span>
          <span className="report-kpi__sub">{s.kpiSubIndex}</span>
        </div>
      </div>

      {/* ── Indicadores de impacto ── */}
      <h2 className="report-section-title">{s.impactTitle}</h2>
      <div className="report-impact">
        <div className="report-impact__row">
          <span className="report-impact__cat">{s.environmental}</span>
          <span className="report-impact__metric">{s.co2}</span>
          <span className="report-impact__value">
            <Fmt n={data.impact.co2Kg} /> kg CO<sub>2</sub>e
          </span>
        </div>
        <div className="report-impact__row">
          <span className="report-impact__cat" />
          <span className="report-impact__metric">{s.water}</span>
          <span className="report-impact__value">
            <Fmt n={data.impact.waterM3} /> m<sup>3</sup>
          </span>
        </div>
        <div className="report-impact__row">
          <span className="report-impact__cat" />
          <span className="report-impact__metric">{s.land}</span>
          <span className="report-impact__value">
            <Fmt n={data.impact.landPt} /> Pt
          </span>
        </div>
        <div className="report-impact__row report-impact__row--divider">
          <span className="report-impact__cat">{s.social}</span>
          <span className="report-impact__metric">{s.meals}</span>
          <span className="report-impact__value">
            <Fmt n={data.impact.mealsRecovered} /> {s.menus}
          </span>
        </div>
        <div className="report-impact__row report-impact__row--divider">
          <span className="report-impact__cat">{s.economic}</span>
          <span className="report-impact__metric">{s.cost}</span>
          <span className="report-impact__value">
            <Fmt n={data.impact.costEur} /> €
          </span>
        </div>
      </div>

      {/* ── Notas al pie + bibliografía (BL-02) ── */}
      <div className="report-footnotes">
        <p>
          <strong>1. {s.footnote1Title}</strong> {s.footnote1Body}
        </p>
        <p>
          <strong>2. {s.footnote2Title}</strong> {s.footnote2Body}
        </p>
        <p>
          <strong>{s.bibliographyTitle}</strong> {s.bibliographyBody}
        </p>
      </div>

      {/* ── Causas ── */}
      <h2 className="report-section-title">{s.causesTitle}</h2>
      <div className="report-causes">
        {data.topCauses.map((c, i) => (
          <div className="report-cause" key={i}>
            <p className="report-cause__label">{c.label}</p>
            <div className="report-cause__track">
              <div
                className="report-cause__fill"
                style={{ width: `${Math.max(5, c.pct)}%` }}
              >
                <span className="report-cause__pct">
                  {c.pct % 1 === 0 ? c.pct.toFixed(0) : c.pct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Footer ── */}
      <div className="report-footer">
        <span className="report-footer__text">
          GUSTOS — Espigoladors · Basque Culinary Center · Ausolan · Elika · Generalitat de Catalunya — Financiado por la Unión Europea
        </span>
        <span className="report-footer__page">1</span>
      </div>
    </div>
  );
}

export function ReportPage2({
  data,
  logoSrc,
}: {
  data: ReportData;
  logoSrc: string;
}) {
  const s = getReportStrings(data.locale);
  const tri = data.trimester ? (s.trimesters[data.trimester] ?? data.trimester) : null;

  // Ranking por ÍNDICE de malbaratament (% sobre lo servido), barras
  // proporcionales al % y kg entre paréntesis (igual que el PDF; Pendiente 03).
  const foods = data.topFoods.filter((f) => f.mainName && f.totalKg > 0);
  const maxPct = Math.max(...foods.map((f) => f.pct ?? 0), 0);

  return (
    <div className="report-page" style={{ paddingBottom: "12mm" }}>
      {/* ── Cabecera compacta ── */}
      <div className="report-compact-header">
        <span className="report-compact-header__text">
          {s.reportLabel}&nbsp;&nbsp;<strong>{data.centerName}</strong>
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} alt="GUSTOS" className="report-compact-header__logo" />
      </div>

      {/* ── Franja período ── */}
      <div className="report-band">
        <span className="report-band__text">
          {s.periodLabel}{" "}
          <strong>{data.periodStart}</strong> a{" "}
          <strong>{data.periodEnd}</strong>
        </span>
        <span className="report-band__badge">
          {formatNumberReport(data.totalMenus, 0)} {s.menus}
        </span>
      </div>

      {/* ── Metadatos ── */}
      <div className="report-meta">
        {s.measurementDays} <strong>{data.measurementDays} {s.days}</strong>
        {data.schoolYear && (
          <> &nbsp;/&nbsp; {s.schoolYearLabel} <strong>{data.schoolYear}</strong></>
        )}
        {tri && (
          <> &nbsp;/&nbsp; {s.trimesterLabel} <strong>{tri}</strong></>
        )}
      </div>

      {/* ── Ranking alimentos ── */}
      <h2 className="report-section-title">{s.foodsTitle}</h2>
      <p className="report-foods-hint">{s.foodsHint}</p>
      <div className="report-foods">
        {foods.map((food, i) => (
          <div className="report-food" key={i}>
            <p className="report-food__label">
              {/* Mismo criterio que el PDF: conector traducido en texto normal y,
                  en euskera, secundario declinado al comitativo -(r)ekin. */}
              {food.secName
                ? data.locale === "eu"
                  ? `${food.mainName} ${euComitative(food.secName)}`
                  : `${food.mainName} ${s.connector} ${food.secName}`
                : food.mainName}
              <span className="report-food__course">
                {courseLabel(food.courseType, s)}
              </span>
            </p>
            <div className="report-food__row">
              <div className="report-food__track">
                <div
                  className="report-food__fill"
                  style={{
                    width: `${food.pct !== null && maxPct > 0 ? Math.max(4, (food.pct / maxPct) * 100).toFixed(1) : 0}%`,
                  }}
                />
              </div>
              <span className="report-food__value">
                {food.pct !== null
                  ? `${formatNumberReport(food.pct)} % (${formatNumberReport(food.totalKg)} kg)`
                  : `${formatNumberReport(food.totalKg)} kg`}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Footer ── */}
      <div className="report-footer">
        <span className="report-footer__text">
          GUSTOS — Espigoladors · Basque Culinary Center · Ausolan · Elika · Generalitat de Catalunya — Financiado por la Unión Europea
        </span>
        <span className="report-footer__page">2</span>
      </div>
    </div>
  );
}
