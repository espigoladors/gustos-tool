"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 text-center">
      <div className="rounded-2xl bg-white p-8 shadow-lg sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gustos-error/10">
          <AlertTriangle className="h-8 w-8 text-gustos-error" />
        </div>
        <h1 className="mt-6 text-xl font-bold text-foreground">
          Ha ocurrido un error
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo ha salido mal. Por favor, inténtalo de nuevo.
        </p>
        <Button onClick={reset} className="mt-8" size="lg">
          Reintentar
        </Button>
      </div>
      <p className="mt-8 text-xs text-muted-foreground">
        GUSTOS — Prevención del Desperdicio Alimentario
      </p>
    </div>
  );
}
