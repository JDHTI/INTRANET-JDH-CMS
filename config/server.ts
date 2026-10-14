import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // URL pública (detrás de Caddy en producción: https://cms-intranet.jdh.local).
  // Vacía en dev. No cambia las URLs de media: siguen relativas (`/uploads/...`)
  // y el UI las absolutiza con su STRAPI_URL.
  url: env('PUBLIC_URL', ''),
  // Detrás de un reverse proxy TLS: confía en X-Forwarded-Proto/For para que
  // las cookies `secure` del admin funcionen y los logs tengan la IP real.
  proxy: { koa: env.bool('IS_PROXIED', false) },
  app: {
    keys: env.array('APP_KEYS')!,
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});

export default config;
