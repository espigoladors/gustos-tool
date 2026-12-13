"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

/**
 * Detecta despliegues nuevos desde el navegador y ofrece recargar.
 *
 * Cada build inlinea su NEXT_PUBLIC_BUILD_ID (next.config.ts). Este componente lo
 * compara periódicamente con el id que devuelve /api/version (servido siempre por
 * el deployment vivo). Si difieren → hay una versión más reciente → toast con
 * acción "Recargar". No recarga solo: así no interrumpe el wizard ni pierde datos
 * sin guardar. En local (BUILD_ID === "dev") no hace nada.
 */
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const POLL_MS = 60_000;

export function DeployWatcher() {
  const t = useTranslations("common");
  const notified = useRef(false);

  useEffect(() => {
    if (BUILD_ID === "dev") return;

    let cancelled = false;

    const check = async () => {
      if (notified.current || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data: { id?: string } = await res.json();
        if (cancelled || !data.id || data.id === "dev") return;
        if (data.id !== BUILD_ID) {
          notified.current = true;
          toast(t("new_version_title"), {
            id: "deploy-update",
            duration: Infinity,
            action: {
              label: t("new_version_action"),
              onClick: () => window.location.reload(),
            },
          });
        }
      } catch {
        // Sin red / offline: se reintenta en el siguiente ciclo.
      }
    };

    const interval = setInterval(check, POLL_MS);
    const onFocus = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("focus", onFocus);
    check();

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("focus", onFocus);
    };
  }, [t]);

  return null;
}
