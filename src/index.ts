import type { Core } from '@strapi/strapi';

import { applyContentManagerLabels } from './bootstrap/content-manager-labels';
import { ensureProductionAccess } from './bootstrap/production-access';
import { backfillDocumentoDefaults, registerPresentacionRules } from './documentos/presentacion';
import { registerNoticiaFijadaUnica } from './noticias/fijada-unica';
import { registerPublishHook } from './notificaciones/publish-hook';

// Strapi hardcodea 'en' como locale por defecto del admin y sólo lo cambia
// cuando `user.preferedLanguage` viene seteado (features/Auth.mjs, aplicado
// tras el login). `config.locales` en app.tsx no controla esto — sólo añade
// 'es' a la lista de idiomas disponibles. Este es el punto de control real
// para que los admins de JDH abran el panel en español.
const DEFAULT_ADMIN_LOCALE = 'es';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.db.lifecycles.subscribe({
      models: ['admin::user'],
      beforeCreate(event) {
        if (!event.params.data.preferedLanguage) {
          event.params.data.preferedLanguage = DEFAULT_ADMIN_LOCALE;
        }
      },
    });

    registerPublishHook(strapi);
    registerPresentacionRules(strapi);
    registerNoticiaFijadaUnica(strapi);
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // Cubre a los usuarios admin creados antes de este cambio. No pisa a
    // quien ya eligió explícitamente un idioma (sólo where preferedLanguage
    // es null).
    await strapi.db.query('admin::user').updateMany({
      where: { preferedLanguage: null },
      data: { preferedLanguage: DEFAULT_ADMIN_LOCALE },
    });

    await backfillDocumentoDefaults(strapi);
    await applyContentManagerLabels({ strapi });
    await ensureProductionAccess({ strapi });
  },
};
