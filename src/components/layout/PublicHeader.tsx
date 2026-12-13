"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Button } from "@/components/ui/button";

export function PublicHeader() {
  const t = useTranslations("landing");
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-gustos-primary border-b-2 border-white/20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-[67px] items-center">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <img
              src="/logo-light.png"
              alt="GUSTOS"
              className="h-10 w-auto"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo-dark.png";
              }}
            />
          </Link>

          {/* Desktop nav — pegado al logo a ~15% del ancho */}
          <nav className="hidden md:flex items-center gap-1 ml-[7.5vw]" aria-label="Navegación pública">
            <a
              href="#quienes-somos"
              className="px-3 py-2 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors duration-150"
            >
              {t("nav_about")}
            </a>
            <a
              href="#contacta"
              className="px-3 py-2 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors duration-150"
            >
              {t("nav_contact")}
            </a>
          </nav>

          {/* Right side: language switcher + login */}
          <div className="flex items-center gap-2 ml-auto">
            <div className="hidden md:block">
              <LanguageSwitcher variant="public" />
            </div>
            <Link href="/login">
              <Button
                size="sm"
                className="bg-gustos-secondary text-gustos-primary hover:bg-gustos-green-light font-semibold"
              >
                {t("nav_login")}
              </Button>
            </Link>

            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2 rounded-lg text-white/70 hover:text-white transition-colors duration-150"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menú"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t-2 border-white/20 py-3 space-y-1">
            <a
              href="#quienes-somos"
              onClick={() => setMobileOpen(false)}
              className="flex items-center px-3 py-2.5 rounded-lg text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white transition-colors duration-150"
            >
              {t("nav_about")}
            </a>
            <a
              href="#contacta"
              onClick={() => setMobileOpen(false)}
              className="flex items-center px-3 py-2.5 rounded-lg text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white transition-colors duration-150"
            >
              {t("nav_contact")}
            </a>
            <div className="pt-1">
              <LanguageSwitcher variant="public" />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
