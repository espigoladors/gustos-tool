"use client";

import { cn } from "@/lib/utils";

export type LocaleBadgeLocale = "es" | "ca" | "eu" | "en";

const LABELS: Record<LocaleBadgeLocale, string> = {
  es: "ES",
  ca: "CA",
  eu: "EU",
  en: "EN",
};

interface LocaleBadgeProps {
  locale: LocaleBadgeLocale;
  variant?: "filled" | "outline";
  className?: string;
}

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
      {LABELS[locale]}
    </span>
  );
}
