# ────────────────────────────────────────────────────────────────
# Strapi v5 – imagen de producción
#
# Usamos node:20-slim (Debian) en lugar de Alpine porque sharp
# necesita binarios precompilados para glibc. En Alpine (musl)
# intenta compilar desde fuente y falla si no hay node-addon-api.
#
# Strapi v5 transpila config/ y src/ TypeScript con SWC en runtime,
# por eso se incluyen todas las dependencias (no solo --prod).
# ────────────────────────────────────────────────────────────────
FROM node:20-slim

# Herramientas de build para paquetes nativos (gyp, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm

WORKDIR /opt/app

ENV NODE_ENV=production

# 1. Instalar dependencias (caché de Docker si no cambia package.json)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 2. Copiar el código fuente y compilar el admin panel
COPY . .
RUN pnpm run build

EXPOSE 1337

CMD ["pnpm", "run", "start"]
