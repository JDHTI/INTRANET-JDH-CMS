"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// Sin defaults a propósito: si faltan, `registerPublishHook` (ver
// `src/notificaciones/publish-hook.ts`) se desactiva y lo registra en el log
// al arrancar — nunca revienta el boot por esto.
const config = ({ env }) => ({
    apiUrl: env('NOTIFICATIONS_API_URL'),
    ingestSecret: env('NOTIFICATIONS_INGEST_SECRET'),
});
exports.default = config;
