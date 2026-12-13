"use client";

import { useTranslations } from "next-intl";
import { Info, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  KPI_INFO_SOURCES,
  KPI_INFO_SOURCE_MAP,
  type KpiInfoKey,
} from "@/constants/kpi-info";

/**
 * Icono de información en una tarjeta KPI que abre un modal explicando cómo se
 * calcula el indicador (fórmula + descripción) y sus fuentes de datos (enlaces).
 * El contenido se resuelve por i18n en `dashboard.kpi_info.*`.
 */
export function KpiInfoModal({ infoKey }: { infoKey: KpiInfoKey }) {
  const t = useTranslations("dashboard.kpi_info");
  const sources = KPI_INFO_SOURCE_MAP[infoKey];

  return (
    <Dialog>
      <DialogTrigger
        aria-label={t("trigger_label")}
        className="absolute top-1.5 right-1.5 rounded-full p-1 text-gustos-gray-500 transition-colors hover:bg-gustos-gray-200 hover:text-gustos-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gustos-secondary"
      >
        <Info className="h-4 w-4" />
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(`items.${infoKey}.title`)}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm text-gustos-gray-700">
          <section className="space-y-1.5">
            <h4 className="font-medium text-gustos-primary">{t("how_title")}</h4>
            <p className="rounded-md bg-muted px-3 py-2 font-mono text-xs leading-relaxed text-gustos-primary">
              {t(`items.${infoKey}.formula`)}
            </p>
            <p className="leading-relaxed">{t(`items.${infoKey}.description`)}</p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-medium text-gustos-primary">
              {t("sources_title")}
            </h4>
            <ul className="space-y-1.5">
              {sources.map((sid) => (
                <li key={sid}>
                  <a
                    href={KPI_INFO_SOURCES[sid]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-start gap-1 text-gustos-blue-light underline underline-offset-2 hover:text-gustos-primary"
                  >
                    <span>{t(`sources.${sid}`)}</span>
                    <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
