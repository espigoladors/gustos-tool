"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/i18n/navigation";

// TODO (Q6): legal links (privacy, terms, cookies, contact) pendientes revisión
// con partners.
const LEGAL_LINKS = [
  { key: "privacy", href: "/privacy-policy" },
  { key: "terms", href: "/terms" },
  { key: "cookies", href: "/cookies" },
  { key: "contact", href: "/#contact" },
] as const;

export function Footer() {
  const t = useTranslations("footer");

  return (
    <footer>
      {/* EU Funding */}
      <div className="bg-[#1C2F3C] px-4 sm:px-8 md:px-16 py-6 border-t border-white/[0.06]">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-5 max-w-2xl mx-auto">
          <a
            href="https://european-union.europa.eu"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0"
          >
            <Image
              src="/logos/eu-funded.png"
              alt="Funded by the European Union"
              width={176}
              height={48}
              className="object-contain"
              unoptimized
            />
          </a>
          <p className="text-white/40 text-[11px] text-center sm:text-left leading-[1.6]">
            {t("eu_disclaimer")}
          </p>
        </div>
      </div>

      {/* Links legales */}
      <div className="bg-[#F8F9FA] border-t border-[#E0E0E0] px-4 sm:px-8 md:px-16 py-3">
        <div className="flex flex-wrap items-center justify-center gap-6">
          {LEGAL_LINKS.map((link) =>
            link.href.startsWith("/#") ? (
              <a
                key={link.key}
                href={link.href}
                className="text-[12px] text-[#828282] no-underline hover:text-[#1C2F3C] transition-colors duration-150"
              >
                {t(link.key)}
              </a>
            ) : (
              <Link
                key={link.key}
                href={link.href}
                className="text-[12px] text-[#828282] no-underline hover:text-[#1C2F3C] transition-colors duration-150"
              >
                {t(link.key)}
              </Link>
            )
          )}
        </div>
      </div>

      {/* Copyright */}
      <div className="bg-[#1C2F3C] px-4 sm:px-8 md:px-16 py-3 flex items-center justify-center relative">
        <p className="text-[11px] text-white/40 text-center">
          © {new Date().getFullYear()} GUSTOS. {t("copyright")}
        </p>
        <span className="hidden sm:inline-flex absolute right-6 md:right-16 items-center bg-white/[0.08] border border-white/[0.12] text-white/40 text-[10px] rounded-[6px] px-2 py-0.5">
          {t("open_source")}
        </span>
      </div>
    </footer>
  );
}
