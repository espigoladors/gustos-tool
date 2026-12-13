export type ReportLocale = "es" | "ca" | "eu" | "en";

interface ReportStrings {
  reportLabel: string;
  periodLabel: string;
  menus: string;
  measurementDays: string;
  days: string;
  schoolYearLabel: string;
  trimesterLabel: string;
  wasteSectionLabel: string;
  kpiSubTotal: string;
  kpiSubPerson: string;
  kpiSubIndex: string;
  impactTitle: string;
  environmental: string;
  social: string;
  economic: string;
  co2: string;
  water: string;
  land: string;
  meals: string;
  cost: string;
  causesTitle: string;
  foodsTitle: string;
  foodsHint: string;
  /** Conector entre ingrediente principal y secundario ("Pasta con Pescado").
   *  En euskera no se usa: el secundario se declina al comitativo -(r)ekin. */
  connector: string;
  footnote1Title: string;
  footnote1Body: string;
  footnote2Title: string;
  footnote2Body: string;
  bibliographyTitle: string;
  bibliographyBody: string;
  courseLabelFirst: string;
  courseLabelSecond: string;
  courseLabelGarnish: string;
  courseLabelDessert: string;
  courseLabelBread: string;
  trimesters: Record<string, string>;
}

const ES: ReportStrings = {
  reportLabel: "Informe de desperdicio alimentario",
  periodLabel: "Periodo del informe del",
  menus: "menús",
  measurementDays: "Días de medición:",
  days: "días",
  schoolYearLabel: "Curso escolar:",
  trimesterLabel: "Trimestre:",
  wasteSectionLabel: "Desperdicio\nalimentario",
  kpiSubTotal: "En cocina y comedor",
  kpiSubPerson: "Medio por comensal en el comedor",
  kpiSubIndex: "Índice de desperdicio alimentario",
  impactTitle: "Indicadores de impacto",
  environmental: "Ambientales",
  social: "Social",
  economic: "Económico",
  co2: "Emisiones de CO₂ generadas",
  water: "Huella hídrica asociada",
  land: "Uso de suelo asociado",
  meals: "Comidas equivalentes perdidas",
  cost: "Coste asociado al desperdicio",
  causesTitle: "Las 5 causas de desperdicio más habituales",
  foodsTitle: "Los alimentos más desperdiciados en el comedor",
  foodsHint: "Ordenados por índice de desperdicio alimentario, el porcentaje que supone el desperdicio sobre lo servido en el plato. Entre paréntesis, los kg desperdiciados.",
  connector: "con",
  footnote1Title: "Ambientales y económico:",
  footnote1Body:
    "Cálculos elaborados a partir de las equivalencias ambientales del desperdicio alimentario en impacto ambiental, basados en la Food Waste Prevention Calculator de la Comisión Europea, Joint Research Centre (JRC).",
  footnote2Title: "Social:",
  footnote2Body:
    "Una comida equivale a 0,45 kg de alimentos. Guía para la prevención del desperdicio alimentario en los comedores escolares. DARPA.",
  bibliographyTitle: "Bibliografía:",
  bibliographyBody:
    "Comisión Europea, Joint Research Centre (JRC) — Food Waste Prevention Calculator · Comisión Europea — Método Product Environmental Footprint (PEF) · Comisión Europea · JRC — European Platform on LCA (Environmental Footprint) · FAO — Food Wastage Footprint: Impacts on Natural Resources (2013) · Fundació Espigoladors — Metodología del proyecto GUSTOS.",
  courseLabelFirst: "1er plato",
  courseLabelSecond: "2º plato",
  courseLabelGarnish: "Guarnición",
  courseLabelDessert: "Postre",
  courseLabelBread: "Pan",
  trimesters: { first: "Primer", second: "Segundo", third: "Tercer" },
};

const CA: ReportStrings = {
  ...ES,
  reportLabel: "Informe de malbaratament alimentari",
  periodLabel: "Període de l'informe del",
  menus: "menús",
  measurementDays: "Dies de mesura:",
  days: "dies",
  schoolYearLabel: "Curs escolar:",
  trimesterLabel: "Trimestre:",
  wasteSectionLabel: "Malbaratament\nalimentari",
  kpiSubTotal: "A cuina i menjador",
  kpiSubPerson: "Mitjà per comensal al menjador",
  kpiSubIndex: "Índex de malbaratament alimentari",
  impactTitle: "Indicadors d'impacte",
  environmental: "Ambientals",
  social: "Social",
  economic: "Econòmic",
  co2: "Emissions de CO₂ generades",
  water: "Petjada hídrica associada",
  land: "Ús de sòl associat",
  meals: "Àpats equivalents perduts",
  cost: "Cost associat al malbaratament",
  causesTitle: "Les 5 causes de malbaratament més habituals",
  foodsTitle: "Els aliments més malbaratats al menjador",
  foodsHint: "Ordenats per índex de malbaratament alimentari, el percentatge que suposa el malbaratament sobre el que s'ha servit al plat. Entre parèntesis, els kg malbaratats.",
  connector: "amb",
  footnote1Title: "Ambientals i econòmic:",
  footnote1Body:
    "Càlculs elaborats a partir de les equivalències ambientals del malbaratament alimentari en impacte ambiental, basats en la Food Waste Prevention Calculator de la Comissió Europea, Joint Research Centre (JRC).",
  footnote2Title: "Social:",
  footnote2Body:
    "Un àpat equival a 0,45 kg d'aliments. Guia per a la prevenció del malbaratament alimentari als menjadors escolars. DARPA.",
  bibliographyTitle: "Bibliografia:",
  bibliographyBody:
    "Comissió Europea, Joint Research Centre (JRC) — Food Waste Prevention Calculator · Comissió Europea — Mètode Product Environmental Footprint (PEF) · Comissió Europea · JRC — European Platform on LCA (Environmental Footprint) · FAO — Food Wastage Footprint: Impacts on Natural Resources (2013) · Fundació Espigoladors — Metodologia del projecte GUSTOS.",
  courseLabelFirst: "1r plat",
  courseLabelSecond: "2n plat",
  courseLabelGarnish: "Guarnició",
  courseLabelDessert: "Postres",
  courseLabelBread: "Pa",
  trimesters: { first: "Primer", second: "Segon", third: "Tercer" },
};

// Euskera: traducciones propias del informe (antes heredaba casi todo de ES y
// las footnotes salían en castellano — BL-02). Pendiente validación por Elika.
const EU: ReportStrings = {
  ...ES,
  reportLabel: "Elikagaien xahuketari buruzko txostena",
  periodLabel: "Txostenaren aldia:",
  menus: "menu",
  measurementDays: "Neurketa egunak:",
  days: "egun",
  schoolYearLabel: "Ikasturtea:",
  trimesterLabel: "Hiruhilekoa:",
  wasteSectionLabel: "Elikagaien\nxahuketa",
  kpiSubTotal: "Sukaldean eta jangelan",
  kpiSubPerson: "Batez bestekoa jankideko jangelan",
  kpiSubIndex: "Elikagai xahuketaren indizea",
  impactTitle: "Inpaktu adierazleak",
  environmental: "Ingurumenekoak",
  social: "Soziala",
  economic: "Ekonomikoa",
  co2: "Sortutako CO₂ isuriak",
  water: "Lotutako ur-aztarna",
  land: "Lotutako lurzoruaren erabilera",
  meals: "Galdutako otordu baliokideak",
  cost: "Xahuketari lotutako kostua",
  causesTitle: "Ohiko 5 xahuketa kausak",
  foodsTitle: "Jangelan gehien xahutzen diren elikagaiak",
  foodsHint: "Xahuketa-indizearen arabera ordenatuta: plateran zerbitzatutakoaren gaineko xahuketaren ehunekoa. Parentesi artean, xahututako kg-ak.",
  // Euskera no usa conector: el secundario va en comitativo (euComitative).
  connector: "",
  footnote1Title: "Ingurumenekoak eta ekonomikoa:",
  footnote1Body:
    "Kalkuluak elikagai xahuketaren ingurumen-baliokidetasunetan oinarrituta eginda daude, Europako Batzordearen Joint Research Centre (JRC) zentroaren Food Waste Prevention Calculator tresnan oinarrituta.",
  footnote2Title: "Soziala:",
  footnote2Body:
    "Otordu bat 0,45 kg elikagairen baliokidea da. Eskola-jantokietan elikagai xahuketa prebenitzeko gida. DARPA.",
  bibliographyTitle: "Bibliografia:",
  bibliographyBody:
    "Europako Batzordea, Joint Research Centre (JRC) — Food Waste Prevention Calculator · Europako Batzordea — Product Environmental Footprint (PEF) metodoa · Europako Batzordea · JRC — European Platform on LCA (Environmental Footprint) · FAO — Food Wastage Footprint: Impacts on Natural Resources (2013) · Fundació Espigoladors — GUSTOS proiektuaren metodologia.",
  courseLabelFirst: "1. platera",
  courseLabelSecond: "2. platera",
  courseLabelGarnish: "Gehigarria",
  courseLabelDessert: "Postrea",
  courseLabelBread: "Ogia",
  trimesters: { first: "Lehen", second: "Bigarren", third: "Hirugarren" },
};

const EN: ReportStrings = {
  ...ES,
  reportLabel: "Food waste report",
  periodLabel: "Report period from",
  menus: "menus",
  measurementDays: "Measurement days:",
  days: "days",
  schoolYearLabel: "School year:",
  trimesterLabel: "Term:",
  wasteSectionLabel: "Food\nwaste",
  kpiSubTotal: "In kitchen and cafeteria",
  kpiSubPerson: "Average per diner in cafeteria",
  kpiSubIndex: "Food waste index",
  impactTitle: "Impact indicators",
  environmental: "Environmental",
  social: "Social",
  economic: "Economic",
  co2: "CO₂ emissions generated",
  water: "Associated water footprint",
  land: "Associated land use",
  meals: "Equivalent meals lost",
  cost: "Cost associated with waste",
  causesTitle: "Top 5 most common waste causes",
  foodsTitle: "Most wasted foods in the canteen",
  foodsHint: "Ordered by food-waste index, the share of what was served for that course that ends up wasted. In brackets, the kg wasted.",
  connector: "with",
  footnote1Title: "Environmental and economic:",
  footnote1Body:
    "Calculations based on the environmental equivalences of food waste in environmental impact, based on the Food Waste Prevention Calculator of the European Commission, Joint Research Centre (JRC).",
  footnote2Title: "Social:",
  footnote2Body:
    "One meal equals 0.45 kg of food. Guide for the prevention of food waste in school cafeterias. DARPA.",
  bibliographyTitle: "Bibliography:",
  bibliographyBody:
    "European Commission, Joint Research Centre (JRC) — Food Waste Prevention Calculator · European Commission — Product Environmental Footprint (PEF) method · European Commission · JRC — European Platform on LCA (Environmental Footprint) · FAO — Food Wastage Footprint: Impacts on Natural Resources (2013) · Fundació Espigoladors — GUSTOS project methodology.",
  courseLabelFirst: "1st course",
  courseLabelSecond: "2nd course",
  courseLabelGarnish: "Garnish",
  courseLabelDessert: "Dessert",
  courseLabelBread: "Bread",
  trimesters: { first: "First", second: "Second", third: "Third" },
};

export const REPORT_TRANSLATIONS: Record<ReportLocale, ReportStrings> = {
  es: ES, ca: CA, eu: EU, en: EN,
};

export function getReportStrings(locale: string): ReportStrings {
  return REPORT_TRANSLATIONS[(locale as ReportLocale)] ?? ES;
}

export function courseLabel(courseType: string, strings: ReportStrings): string {
  const map: Record<string, string> = {
    first_course:  strings.courseLabelFirst,
    second_course: strings.courseLabelSecond,
    garnish:       strings.courseLabelGarnish,
    dessert:       strings.courseLabelDessert,
    bread:         strings.courseLabelBread,
  };
  return map[courseType] ?? courseType;
}
