"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";

export function EuFundingStrip() {
  const t = useTranslations("footer");

  return (
    <div className="w-full px-4 sm:px-8 py-6 border-t border-white/[0.08]">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-5 max-w-2xl mx-auto">
        <a
          href="https://european-union.europa.eu"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0"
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
  );
}
