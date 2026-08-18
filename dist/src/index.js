"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const content_manager_labels_1 = require("./bootstrap/content-manager-labels");
const publish_hook_1 = require("./notificaciones/publish-hook");
// Strapi hardcodea 'en' como locale por defecto del admin y sólo lo cambia
// cuando `user.preferedLanguage` viene seteado (features/Auth.mjs, aplicado
// tras el login). `config.locales` en app.tsx no controla esto — sólo añade
// 'es' a la lista de idiomas disponibles. Este es el punto de control real
// para que los admins de JDH abran el panel en español.
const DEFAULT_ADMIN_LOCALE = 'es';
exports.default = {
    register({ strapi }) {
        strapi.db.lifecycles.subscribe({
            models: ['admin::user'],
            beforeCreate(event) {
                if (!event.params.data.preferedLanguage) {
                    event.params.data.preferedLanguage = DEFAULT_ADMIN_LOCALE;
                }
            },
        });
        (0, publish_hook_1.registerPublishHook)(strapi);
    },
    async bootstrap({ strapi }) {
        // Cubre a los usuarios admin creados antes de este cambio. No pisa a
        // quien ya eligió explícitamente un idioma (sólo where preferedLanguage
        // es null).
        await strapi.db.query('admin::user').updateMany({
            where: { preferedLanguage: null },
            data: { preferedLanguage: DEFAULT_ADMIN_LOCALE },
        });
        await (0, content_manager_labels_1.applyContentManagerLabels)({ strapi });
    },
};
