"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config = ({ env }) => ({
    auth: {
        secret: env('ADMIN_JWT_SECRET'),
    },
    apiToken: {
        salt: env('API_TOKEN_SALT'),
    },
    transfer: {
        token: {
            salt: env('TRANSFER_TOKEN_SALT'),
        },
    },
    secrets: {
        encryptionKey: env('ENCRYPTION_KEY'),
    },
    flags: {
        // Chrome promocional de Strapi, no editorial — apagado por defecto para
        // una intranet interna. Sigue siendo overrideable por entorno si hace
        // falta reactivarlo puntualmente.
        nps: env.bool('FLAG_NPS', false), // encuesta NPS
        promoteEE: env.bool('FLAG_PROMOTE_EE', false), // upsell de Enterprise Edition
        docLinks: env.bool('FLAG_DOC_LINKS', true), // enlaces a docs.strapi.io (útil para el equipo dev)
    },
});
exports.default = config;
