/**
 * Devuelve el identificador del build del deployment que sirve esta petición.
 * El cliente compara este valor con el suyo (inlineado en su propio bundle) para
 * detectar si hay un deploy más reciente y ofrecer recargar (ver DeployWatcher).
 *
 * NEXT_PUBLIC_BUILD_ID se fija en tiempo de compilación (next.config.ts), así que
 * cada deployment responde con su propio id. Nunca se cachea.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { id: process.env.NEXT_PUBLIC_BUILD_ID ?? "dev" },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
      },
    },
  );
}
