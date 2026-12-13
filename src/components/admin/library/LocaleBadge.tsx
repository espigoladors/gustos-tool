"use client";

import { cn } from "@/lib/utils";
import type { LibraryLocale } from "@/types";

interface LocaleBadgeProps {
  locale: LibraryLocale;
  variant?: "filled" | "outline";
  className?: string;
}

const LOCALE_LABELS: Record<LibraryLocale, string> = {
  es: "ES",
  ca: "CA",
  eu: "EU",
  en: "EN",
};

export function LocaleBadge({ locale, variant = "outline", className }: LocaleBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full text-[10px] font-semibold uppercase tracking-[0.04em] px-2 py-0.5 min-w-[24px]",
        variant === "filled"
          ? "bg-[#BDE5D3] text-[#1C2F3C]"
          : "border border-[#E0E0E0] text-[#BDBDBD] bg-transparent",
        className
      )}
    >
      {LOCALE_LABELS[locale]}
    </span>
  );
}
