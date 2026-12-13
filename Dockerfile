# syntax=docker/dockerfile:1
#
# Imagen de producción de GUSTOS (Next.js en modo standalone).
#
# Las variables NEXT_PUBLIC_* se incrustan en el JavaScript del navegador al
# compilar, así que hay que pasarlas como argumentos de build (docker-compose.yml
# lo hace a partir de .env.local). SUPABASE_SECRET_KEY NO se pasa aquí: solo se
# necesita al arrancar el contenedor.

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /app

# ── Dependencias ─────────────────────────────────────────────────────────────
FROM base AS deps
# El PDF se genera con el Chromium del sistema (ver la etapa final), así que no
# hace falta descargar el que trae puppeteer.
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

# ── Compilación ──────────────────────────────────────────────────────────────
FROM base AS builder
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_PUBLISHABLE_KEY=$NEXT_PUBLIC_PUBLISHABLE_KEY \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

# ── Imagen final ─────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Chromium del sistema para generar los informes PDF.
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-dejavu-core ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
WORKDIR /app
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
# El generador de PDF lee esta hoja de estilos del disco en tiempo de ejecución.
COPY --from=builder --chown=node:node /app/src/components/reports/report.css ./src/components/reports/report.css
USER node
EXPOSE 3000
CMD ["node", "server.js"]
