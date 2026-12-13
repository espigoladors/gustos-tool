import { Link } from "@/i18n/navigation";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 text-center">
      <div className="rounded-2xl bg-white p-8 shadow-lg sm:p-12">
        <h1 className="text-6xl font-bold text-gustos-primary">404</h1>
        <div className="mt-3 h-1 w-16 mx-auto rounded-full bg-gustos-secondary" />
        <p className="mt-6 text-lg font-medium text-foreground">
          Página no encontrada
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          La página que buscas no existe o ha sido movida.
        </p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex items-center justify-center rounded-lg bg-gustos-primary px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-gustos-blue-light"
        >
          Volver al panel
        </Link>
      </div>
      <p className="mt-8 text-xs text-muted-foreground">
        GUSTOS — Prevención del Desperdicio Alimentario
      </p>
    </div>
  );
}
