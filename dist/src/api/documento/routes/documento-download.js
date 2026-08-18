"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Rutas personalizadas de `documento`. Convive con el router de fábrica
 * (`documento.ts`): Strapi carga todos los archivos de `routes/` y los monta
 * bajo `/api`.
 *
 * No se define `config.auth: false` a propósito — dejando la ruta dentro del
 * sistema de Users & Permissions, la acción aparece en Settings → Roles como
 * `api::documento.documento.download` y se concede al rol Public igual que
 * `find`/`findOne`, en vez de quedar abierta sin control.
 */
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/documentos/:documentId/download',
            handler: 'documento.download',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
