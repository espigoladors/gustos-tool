import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

// Identificador único del build, fijado en tiempo de compilación (este módulo se
// evalúa una sola vez por build, así que el valor es idéntico en cliente y servidor
// del mismo deploy). Se inlinea como NEXT_PUBLIC_BUILD_ID para detectar deploys
// nuevos desde el navegador (ver /api/version + DeployWatcher).
//
// Preferimos el id del deployment / SHA del commit (requieren "System Environment
// Variables" activado en Vercel). Si no están disponibles, en Vercel usamos un sello
// temporal único por build (no depende de ese ajuste); en local, "dev" (watcher off).
const BUILD_ID =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  (process.env.VERCEL ? `build-${Date.now()}` : "dev");

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
  },
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "puppeteer"],
  outputFileTracingIncludes: {
    "/api/export/pdf": [
      "./node_modules/@sparticuz/chromium/bin/**",
      "./node_modules/@sparticuz/chromium/build/**",
      "./node_modules/@sparticuz/chromium/package.json",
    ],
  },
};

export default withNextIntl(nextConfig);
