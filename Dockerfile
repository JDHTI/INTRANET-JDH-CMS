# ────────────────────────────────────────────────────────────────
# Strapi v5 – imagen de producción
#
# node:22-slim (Debian) en lugar de Alpine porque sharp necesita
# binarios precompilados para glibc. En Alpine (musl) intenta
# compilar desde fuente y falla si no hay node-addon-api.
#
# Strapi v5 transpila config/ y src/ TypeScript en runtime (y los
# scripts/*.js arrancan Strapi con compileStrapi), por eso la imagen
# final conserva TODAS las dependencias, typescript incluido.
#
# Producción: INTRANET-JDH-API/deploy/compose.prod.yaml construye esta
# imagen desde el clon hermano ../INTRANET-JDH-CMS.
# ────────────────────────────────────────────────────────────────
FROM node:22-slim AS build

# Herramientas de build para paquetes nativos (gyp, etc.) — solo en esta etapa.
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# pnpm fijado (misma versión que el lockfile local); `--activate` lo deja
# dentro de la imagen en vez de descargarlo en el primer uso.
RUN corepack enable && corepack prepare pnpm@11.15.1 --activate

WORKDIR /opt/app

# 1. Dependencias. NODE_ENV aún no es production: pnpm omitiría las
#    devDependencies (typescript), que `strapi build` necesita.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 2. Código fuente + build del panel de administración.
COPY . .
ENV NODE_ENV=production
RUN pnpm run build

# ── runtime: sin toolchain de compilación ──────────────────────────
FROM node:22-slim AS runtime
RUN corepack enable && corepack prepare pnpm@11.15.1 --activate
WORKDIR /opt/app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /opt/app ./
RUN mkdir -p public/uploads && chown -R node:node public/uploads
USER node
EXPOSE 1337
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:1337/_health').then(r=>process.exit(r.status<400?0:1)).catch(()=>process.exit(1))"
CMD ["pnpm", "run", "start"]
