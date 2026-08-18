'use strict';

/**
 * Sincroniza el catálogo editorial `sede` de Strapi contra las sedes reales
 * (`Site`) de INTRANET-JDH-API. A diferencia de los demás `seed-*.js`, este
 * NO es "sembrar una vez" — es un espejo que puede desincronizarse (una sede
 * nueva en `/admin/sedes` no aparece aquí hasta re-correr este script), así
 * que el script hace upsert por `externalId` y es seguro re-ejecutarlo
 * cuantas veces haga falta. Lee de `GET /notificaciones/ingesta/audiencias`
 * (mismo secreto compartido que usa el hook de publicación, ver
 * `src/notificaciones/publish-hook.ts`) en vez de `GET /sedes`, porque esa
 * ruta exige sesión de Better Auth que este script no tiene.
 *
 * Los permisos públicos SÍ se conceden con el patrón idempotente habitual
 * (`findOne` antes de `create`).
 */

async function ensurePublicPermissions(newPermissions) {
  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
  });

  for (const [controller, actions] of Object.entries(newPermissions)) {
    for (const action of actions) {
      const name = `api::${controller}.${controller}.${action}`;
      const existing = await strapi.query('plugin::users-permissions.permission').findOne({
        where: { action: name, role: publicRole.id },
      });
      if (existing) {
        console.log(`· ya concedido: ${name}`);
        continue;
      }
      await strapi.query('plugin::users-permissions.permission').create({
        data: { action: name, role: publicRole.id },
      });
      console.log(`+ concedido: ${name}`);
    }
  }
}

async function fetchSedesDeLaApi() {
  const apiUrl = process.env.NOTIFICATIONS_API_URL;
  const secret = process.env.NOTIFICATIONS_INGEST_SECRET;

  if (!apiUrl || !secret) {
    console.log(
      'NOTIFICATIONS_API_URL / NOTIFICATIONS_INGEST_SECRET no configuradas — se omite la sincronización de sedes.'
    );
    return null;
  }

  const response = await fetch(`${apiUrl}/notificaciones/ingesta/audiencias`, {
    headers: { 'x-jdh-ingest-secret': secret },
  });

  if (!response.ok) {
    throw new Error(`GET /notificaciones/ingesta/audiencias -> ${response.status}`);
  }

  const data = await response.json();
  return data.sedes; // [{ id, nombre, empleados }]
}

async function syncSedes() {
  await ensurePublicPermissions({
    sede: ['find', 'findOne'],
  });

  let sedesRemotas;
  try {
    sedesRemotas = await fetchSedesDeLaApi();
  } catch (error) {
    console.log('No se pudieron obtener las sedes de INTRANET-JDH-API. ¿Está corriendo?');
    console.error(error);
    return;
  }

  if (!sedesRemotas) return;

  for (const sede of sedesRemotas) {
    const existente = await strapi.documents('api::sede.sede').findFirst({
      filters: { externalId: sede.id },
    });

    if (existente) {
      await strapi.documents('api::sede.sede').update({
        documentId: existente.documentId,
        data: { name: sede.nombre },
      });
      console.log(`~ actualizada: ${sede.nombre}`);
    } else {
      await strapi.documents('api::sede.sede').create({
        data: { name: sede.nombre, externalId: sede.id },
      });
      console.log(`+ creada: ${sede.nombre}`);
    }
  }

  console.log(`Sincronizadas ${sedesRemotas.length} sede(s).`);
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await syncSedes();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
