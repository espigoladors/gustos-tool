import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { Footer } from "@/components/layout/Footer";
import { ContactForm } from "@/components/contact/ContactForm";
import { getPublicStats } from "@/app/actions/public";
import { getHelpDocumentFiles } from "@/app/actions/help";
import { LandingHelpGuide } from "@/components/help/LandingHelpGuide";
import { formatWasteEu } from "@/lib/utils/format-numbers";

const PARTNERS = [
  {
    name: "Ausolan",
    url: "https://www.ausolan.com/",
    logo: "/logos/ausolan.png",
  },
  {
    name: "Espigoladors",
    url: "https://espigoladors.cat/es/",
    logo: "/logos/espigoladors.png",
  },
  {
    name: "Elika",
    url: "https://www.elika.eus/es/",
    logo: "/logos/elika.png",
  },
  {
    name: "GOe Tech Center — Basque Culinary Center",
    url: "https://goe.bculinary.com/techcenter/",
    logo: "/logos/goe-basque.png",
  },
  {
    name: "Generalitat de Catalunya",
    url: "https://agricultura.gencat.cat/ca/inici",
    logo: "/logos/generalitat.png",
  },
];

const HERO_VIDEO_URL =
  "https://www.ausolan.com/wp-content/uploads/2025/10/cabecera-gustos.mp4";

function fmtGrams(n: number) {
  return n.toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " g";
}

export default async function LandingPage() {
  const [t, stats, helpFiles, locale] = await Promise.all([
    getTranslations("landing"),
    getPublicStats(),
    getHelpDocumentFiles("gustos-tools"),
    getLocale(),
  ]);

  const steps = [
    {
      num: "1",
      title: t("how_step1_title"),
      text: t("how_step1_text"),
    },
    {
      num: "2",
      title: t("how_step2_title"),
      text: t("how_step2_text"),
    },
    {
      num: "3",
      title: t("how_step3_title"),
      text: t("how_step3_text"),
    },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      <PublicHeader />

      <main className="flex-1">
        {/* ── HERO ── */}
        <section
          id="hero"
          className="relative bg-gustos-primary text-white overflow-hidden"
        >
          {/* Decorative circle */}
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-16 size-72 rounded-full bg-gustos-blue-light opacity-30 md:size-96"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-20 lg:py-24">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-16">

              {/* Left: content */}
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold leading-tight sm:text-4xl lg:text-5xl">
                  <span className="text-gustos-secondary">
                    {t("hero_title_line1")}
                  </span>
                  <br className="hidden sm:block" />
                  {t("hero_title_highlight")} {t("hero_title_line2")}
                </h1>

                <div className="mt-4 sm:mt-6 border-l-2 border-gustos-secondary/50 pl-4">
                  <p className="text-sm text-white/65 leading-relaxed max-w-lg line-clamp-3 sm:line-clamp-none">
                    {t("hero_project_description")}
                  </p>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap gap-3">
                  <Link href="/login" className="w-full sm:w-auto">
                    <Button className="w-full sm:w-auto bg-gustos-secondary text-gustos-primary hover:bg-gustos-green-light font-semibold px-6 h-11">
                      {t("hero_cta")}
                    </Button>
                  </Link>
                  <a
                    href={t("saber_mes_url")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full sm:w-auto"
                  >
                    <Button
                      variant="outline"
                      className="w-full sm:w-auto border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white font-medium px-6 h-11"
                    >
                      {t("hero_secondary_cta")} →
                    </Button>
                  </a>
                </div>
              </div>

              {/* Right: hero video — hidden on mobile to keep CTA above fold */}
              <div className="hidden sm:block w-full sm:max-w-lg sm:mx-auto lg:mx-0 lg:flex-none lg:w-[480px]">
                <div className="rounded-xl overflow-hidden border border-white/15 shadow-lg">
                  <video
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                    style={{ maxHeight: 300 }}
                  >
                    <source src={HERO_VIDEO_URL} type="video/mp4" />
                  </video>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* ── STATS STRIP ── */}
        <div className="bg-gustos-yellow">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-3 divide-x divide-black/5">
              {[
                { value: String(stats.schoolsCount), label: t("stats_schools_label") },
                { value: formatWasteEu(stats.totalWasteKg), label: t("stats_waste_label") },
                { value: fmtGrams(stats.avgDailyWastePerDinerG), label: t("stats_daily_avg_label") },
              ].map((s) => (
                <div key={s.label} className="py-5 px-2 text-center">
                  <p className="text-lg sm:text-2xl font-bold text-gustos-primary">
                    {s.value}
                  </p>
                  <p className="mt-1 text-[11px] sm:text-xs text-gustos-gray-700 leading-snug">
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── CÓMO FUNCIONA ── */}
        <section id="como-funciona" className="pt-12 pb-8 sm:pt-20 sm:pb-10 px-4 bg-white">
          <div className="mx-auto max-w-6xl sm:px-2 lg:px-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-gustos-secondary mb-2">
              {t("how_tag")}
            </p>
            <h2 className="text-2xl font-bold text-gustos-primary sm:text-3xl mb-3">
              {t("how_title")}
            </h2>
            <p className="text-sm text-gustos-gray-500 leading-relaxed max-w-xl mb-10">
              {t("how_subtitle")}
            </p>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className="group rounded-xl border border-gustos-gray-200 p-6 hover:border-gustos-secondary transition-colors"
                >
                  <div className="mb-4 flex size-9 items-center justify-center rounded-lg bg-gustos-green-light text-sm font-bold text-gustos-primary">
                    {step.num}
                  </div>
                  <h3 className="text-sm font-semibold text-gustos-primary mb-2">
                    {step.title}
                  </h3>
                  <p className="text-xs text-gustos-gray-500 leading-relaxed">
                    {step.text}
                  </p>
                </div>
              ))}
            </div>

            {/* Guía de uso (PDF): registro, acceso y uso de la herramienta */}
            {Object.keys(helpFiles).length > 0 && (
              <LandingHelpGuide files={helpFiles} uiLocale={locale} />
            )}
          </div>
        </section>

        {/* ── QUIÉNES SOMOS + SOCIOS ── */}
        <section id="quienes-somos" className="pt-8 pb-16 sm:pt-10 sm:pb-20 px-4 bg-white">
          <div className="mx-auto max-w-6xl sm:px-2 lg:px-4">

            {/* Cabecera */}
            <div className="flex flex-col lg:flex-row lg:items-start lg:gap-16 mb-12">
              <h2 className="text-2xl font-bold text-gustos-primary sm:text-3xl mb-4 lg:mb-0 lg:w-80 flex-none leading-snug">
                {t("about_title")}
              </h2>
              <p className="text-sm sm:text-base text-gustos-gray-700 leading-relaxed flex-1 max-w-2xl whitespace-pre-line">
                {t("about_text")}
              </p>
            </div>

            {/* Grid de logos */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {PARTNERS.map((partner) => (
                <a
                  key={partner.name}
                  href={partner.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={partner.name}
                  className="flex items-center justify-center rounded-xl border border-[#E0E0E0] px-4 py-5 hover:border-gustos-secondary transition-colors duration-150 min-h-[96px] sm:min-h-[104px]"
                >
                  <div className="relative w-full h-12 sm:h-14">
                    <Image
                      src={partner.logo}
                      alt={partner.name}
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                </a>
              ))}
            </div>

          </div>
        </section>

        {/* ── CONTACTA ── */}
        <section
          id="contacta"
          className="py-16 sm:py-20 px-4 bg-gustos-primary text-white"
        >
          <div className="mx-auto max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-gustos-secondary mb-2">
              {t("contact_tag")}
            </p>
            <h2 className="text-2xl font-bold sm:text-3xl mb-3">
              {t("contact_title")}
            </h2>
            <p className="text-sm sm:text-base text-white/70 leading-relaxed mb-8">
              {t("contact_text")}
            </p>
            <ContactForm />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
