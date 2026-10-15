import type { Core } from '@strapi/strapi';

/**
 * Accesos que un despliegue limpio necesita y que antes solo existían como
 * efecto secundario de los scripts `seed:*` (que además siembran contenido
 * demo). Todo es idempotente y corre en cada arranque.
 */

/**
 * Lectura pública que consume INTRANET-JDH-UI. El UI lee Strapi sin token
 * (rol Public) y el navegador descarga documentos directo de
 * `/api/documentos/:id/download`. Las relaciones pobladas (area, zona, ...)
 * también necesitan `find`. `notificacion` queda fuera a propósito: solo la
 * consume el hook de publicación hacia el API.
 *
 * Solo agrega permisos, nunca quita: si alguien concede algo más desde el
 * admin, se respeta.
 */
const PUBLIC_READ: Record<string, string[]> = {
  noticia: ['find', 'findOne'],
  documento: ['find', 'findOne', 'download'],
  'categoria-documento': ['find', 'findOne'],
  evento: ['find', 'findOne'],
  'contenido-semanal': ['find', 'findOne'],
  'frase-motivacional': ['find', 'findOne'],
  quinquenio: ['find', 'findOne'],
  area: ['find', 'findOne'],
  categoria: ['find', 'findOne'],
  zona: ['find', 'findOne'],
  tag: ['find', 'findOne'],
  sede: ['find', 'findOne'],
};

async function ensurePublicReadPermissions(strapi: Core.Strapi) {
  const publicRole = await strapi
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'public' } });
  if (!publicRole) return;

  const existingUids = new Set(Object.keys(strapi.contentTypes));
  for (const [name, actions] of Object.entries(PUBLIC_READ)) {
    if (!existingUids.has(`api::${name}.${name}`)) continue;
    for (const action of actions) {
      const uid = `api::${name}.${name}.${action}`;
      const existing = await strapi
        .query('plugin::users-permissions.permission')
        .findOne({ where: { action: uid, role: publicRole.id } });
      if (!existing) {
        await strapi
          .query('plugin::users-permissions.permission')
          .create({ data: { action: uid, role: publicRole.id } });
      }
    }
  }
}

/**
 * La intranet no usa usuarios finales de users-permissions (el login es Entra
 * ID en el UI), pero Strapi deja `POST /api/auth/local/register` abierto por
 * defecto: cualquiera en la red podría crearse una cuenta "Authenticated".
 * Se cierra en cada arranque.
 */
async function disablePublicRegistration(strapi: Core.Strapi) {
  const store = strapi.store({
    type: 'plugin',
    name: 'users-permissions',
    key: 'advanced',
  });
  const advanced = ((await store.get()) ?? {}) as Record<string, unknown>;
  if (advanced.allow_register === false) return;
  await store.set({ value: { ...advanced, allow_register: false } });
}

export const GESTOR_ROLE_CODE = 'jdh-gestor-contenidos';

/**
 * Rol "Gestor de contenidos": crear, editar, publicar y borrar cualquier
 * contenido propio de la intranet (`api::*`) y gestionar la biblioteca de
 * medios — sin Ajustes, usuarios, roles, webhooks ni tokens. Se arma igual
 * que el rol Editor nativo (`createRolesIfNoneExist` de @strapi/admin), pero
 * limitado a los content types `api::`.
 *
 * Gestionado por código: sus permisos se re-sincronizan en cada arranque, así
 * que un content type nuevo queda cubierto solo. Los cambios hechos a mano en
 * el admin sobre ESTE rol se pierden al reiniciar; para excepciones, crear
 * otro rol.
 */
async function ensureGestorRole(strapi: Core.Strapi) {
  const roleService = strapi.service('admin::role');
  const permissionService = strapi.service('admin::permission');
  const contentTypeService = strapi.service('admin::content-type');

  let role = await roleService.findOne({ code: GESTOR_ROLE_CODE });
  if (!role) {
    role = await roleService.create({
      name: 'Gestor de contenidos',
      code: GESTOR_ROLE_CODE,
      description:
        'Crea, edita y publica el contenido de la intranet y gestiona la biblioteca de medios. Sin acceso a ajustes.',
    });
  }

  const contentTypesActions = permissionService.actionProvider
    .values()
    .filter((action: { section: string }) => action.section === 'contentTypes');
  const restrictedSubjects = Object.keys(strapi.contentTypes).filter(
    (uid) => !uid.startsWith('api::'),
  );
  const permissions = contentTypeService.getPermissionsWithNestedFields(
    contentTypesActions,
    { restrictedSubjects },
  );

  const mediaLibrary = [
    'plugin::upload.read',
    'plugin::upload.configure-view',
    'plugin::upload.assets.create',
    'plugin::upload.assets.update',
    'plugin::upload.assets.download',
    'plugin::upload.assets.copy-link',
  ].map((action) => ({ action, subject: null, properties: {}, conditions: [] }));

  await roleService.assignPermissions(role.id, [...permissions, ...mediaLibrary]);
}

const REVALIDATE_WEBHOOK_NAME = 'Intranet UI — revalidación de caché';

/**
 * Webhook hacia `POST <UI>/api/revalidate` (ver INTRANET-JDH-UI
 * `src/app/api/revalidate/route.ts`). Se registra por código porque el admin
 * de Strapi, con NODE_ENV=production, rechaza URLs que resuelven a IPs
 * privadas (`is-public-url` en @strapi/admin) — y en este despliegue el UI
 * solo es alcanzable por la red interna (`http://ui:3000`). El webhook store
 * y el runner no aplican esa validación.
 */
async function ensureRevalidateWebhook(strapi: Core.Strapi) {
  const url = process.env.REVALIDATE_WEBHOOK_URL;
  const secret = process.env.REVALIDATE_WEBHOOK_SECRET;
  if (!url || !secret) return;

  const desired = {
    name: REVALIDATE_WEBHOOK_NAME,
    url,
    headers: { 'x-webhook-secret': secret },
    events: [
      'entry.create',
      'entry.update',
      'entry.delete',
      'entry.publish',
      'entry.unpublish',
    ],
    isEnabled: true,
  };

  const store = strapi.get('webhookStore');
  const runner = strapi.get('webhookRunner');
  const existing = (await store.findWebhooks()).find(
    (webhook: { name: string }) => webhook.name === REVALIDATE_WEBHOOK_NAME,
  );

  if (!existing) {
    runner.add(await store.createWebhook(desired));
    strapi.log.info(`[bootstrap] Webhook de revalidación creado → ${url}`);
    return;
  }
  runner.update(await store.updateWebhook(existing.id, desired));
}

export async function ensureProductionAccess({ strapi }: { strapi: Core.Strapi }) {
  await ensurePublicReadPermissions(strapi);
  await disablePublicRegistration(strapi);
  await ensureGestorRole(strapi);
  await ensureRevalidateWebhook(strapi);
}
