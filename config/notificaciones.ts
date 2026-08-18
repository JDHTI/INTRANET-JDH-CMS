import type { Core } from '@strapi/strapi';

// Sin defaults a propósito: si faltan, `registerPublishHook` (ver
// `src/notificaciones/publish-hook.ts`) se desactiva y lo registra en el log
// al arrancar — nunca revienta el boot por esto.
const config = ({ env }: Core.Config.Shared.ConfigParams) => ({
  apiUrl: env('NOTIFICATIONS_API_URL'),
  ingestSecret: env('NOTIFICATIONS_INGEST_SECRET'),
});

export default config;
