"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { EuFundingStrip } from "@/components/auth/EuFundingStrip";
import { ArrowLeft, Check } from "lucide-react";

interface LoginLayoutProps {
  /** Banda opcional en la parte superior de la columna izquierda (solo desktop) */
  leftBadge?: React.ReactNode;
  /** Bullets de beneficios en la columna izquierda (ocultos en mobile) */
  bullets?: string[];
  formTitle: string;
  formSubtitle: string;
  children: React.ReactNode;
}

export function LoginLayout({
  leftBadge,
  bullets,
  formTitle,
  formSubtitle,
  children,
}: LoginLayoutProps) {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");

  return (
    <div className="min-h-screen flex flex-col">
      {/* Topbar */}
      <div className="flex h-14 shrink-0">
        {/* Mitad izquierda (oscura) — solo desktop */}
        <div className="hidden md:flex w-1/2 bg-[#1C2F3C] items-center px-6">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-sm font-medium text-white/60 hover:text-white transition-colors duration-150"
          >
            <ArrowLeft className="size-4" />
            {tCommon("back")}
          </Link>
        </div>
        {/* Mitad derecha (blanca) — solo desktop.
            variant="header": el fondo es claro, con "public" el texto sale
            blanco sobre blanco y el botón parece vacío. */}
        <div className="hidden md:flex w-1/2 bg-white items-center justify-end px-6 border-b border-[#E0E0E0]">
          <LanguageSwitcher variant="header" showHint={false} />
        </div>
        {/* Topbar mobile (ancho completo) */}
        <div className="flex md:hidden w-full bg-white items-center justify-between px-4 border-b border-[#E0E0E0]">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-sm font-medium text-[#828282] hover:text-[#333333] transition-colors duration-150"
          >
            <ArrowLeft className="size-4" />
            {tCommon("back")}
          </Link>
          <LanguageSwitcher variant="header" showHint={false} />
        </div>
      </div>

      {/* Contenido principal */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Columna izquierda — panel de marca */}
        <div className="bg-[#1C2F3C] md:w-1/2 flex flex-col">
          {/* Banda superior — solo desktop */}
          {leftBadge && (
            <div className="hidden md:block shrink-0">{leftBadge}</div>
          )}
          {/* Contenido centrado */}
          <div className="flex-1 flex flex-col items-center justify-center px-8 py-8 md:py-10">
            <img
              src="/logo-light.png"
              alt="GUSTOS"
              className="h-10 md:h-14 w-auto mb-3 md:mb-5"
            />
            <p className="text-white/60 text-sm text-center leading-relaxed">
              {t("login_subtitle")}
            </p>
            {bullets && bullets.length > 0 && (
              <ul className="hidden md:flex flex-col gap-3 mt-10 w-full max-w-xs">
                {bullets.map((bullet, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-white/80 leading-relaxed"
                  >
                    <Check className="size-4 text-[#8CD1B2] mt-0.5 shrink-0" />
                    {bullet}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* Financiación UE — bottom de la columna izquierda */}
          <EuFundingStrip />
        </div>

        {/* Columna derecha — formulario */}
        <div className="bg-white md:w-1/2 flex items-center justify-center px-6 py-12 md:px-12">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-semibold text-[#1C2F3C] leading-tight mb-1">
              {formTitle}
            </h1>
            <p className="text-sm text-[#828282] mb-8">{formSubtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
