"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * Redirige silenciosamente al locale correcto si la URL actual no coincide
 * con el locale preferido del usuario (profile.language o schools.language).
 * No renderiza nada visible.
 */
export function LocaleRedirect({ targetLocale }: { targetLocale: string }) {
  const currentLocale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (currentLocale !== targetLocale) {
      router.replace(pathname, { locale: targetLocale });
    }
  }, [currentLocale, targetLocale, pathname, router]);

  return null;
}
