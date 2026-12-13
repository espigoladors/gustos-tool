"use client";

import { Globe, ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const localeLabels: Record<string, string> = {
  es: "Español",
  ca: "Català",
  eu: "Euskara",
  en: "English",
};

const localeShort: Record<string, string> = {
  es: "ES",
  ca: "CA",
  eu: "EU",
  en: "EN",
};

type LanguageSwitcherProps = {
  variant?: "sidebar" | "public" | "header";
  showHint?: boolean;
};

export function LanguageSwitcher({
  variant = "sidebar",
  showHint = true,
}: LanguageSwitcherProps) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  function handleLocaleChange(newLocale: string) {
    router.replace(pathname, { locale: newLocale as "es" | "ca" | "eu" | "en" });
  }

  const triggerClass =
    variant === "public"
      ? "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-white bg-white/10 border border-white/25 hover:bg-white/20 hover:border-white/40 transition-colors duration-150 cursor-pointer shadow-sm"
      : variant === "header"
        ? "flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold text-[#1C2F3C] bg-white border border-[#E0E0E0] hover:border-[#8CD1B2] hover:bg-[#F8F9FA] transition-colors duration-150 cursor-pointer outline-none shadow-sm"
        : "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors cursor-pointer";

  const dropdownSide = variant === "header" ? "bottom" : "top";

  const hintClass =
    variant === "public"
      ? "hidden sm:inline text-xs text-white/60"
      : variant === "header"
        ? "hidden sm:inline text-xs text-[#BDBDBD]"
        : "hidden sm:inline text-xs text-muted-foreground";

  const switcher = (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerClass} aria-label={t("language")}>
        <Globe className="size-4 shrink-0" aria-hidden />
        <span className="tabular-nums">
          {variant === "sidebar" ? localeLabels[locale] : localeShort[locale]}
        </span>
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={dropdownSide}
        sideOffset={8}
        align={variant === "header" ? "end" : "start"}
      >
        {routing.locales.map((loc) => (
          <DropdownMenuItem
            key={loc}
            onClick={() => handleLocaleChange(loc)}
            className={locale === loc ? "font-semibold" : ""}
          >
            {localeLabels[loc]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (!showHint || variant === "sidebar") {
    return switcher;
  }

  return (
    <div className="flex items-center gap-4">
      <span className={hintClass}>{t("language_hint")}</span>
      {switcher}
    </div>
  );
}
