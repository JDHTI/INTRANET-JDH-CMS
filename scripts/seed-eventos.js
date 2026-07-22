'use strict';

/**
 * Semilla del módulo eventos. Mismo patrón que `seed-documentos.js`: propio
 * latch (`eventosSeedHasRun`, no el `initHasRun` global de `seed.js`) y
 * permisos idempotentes (`ensurePublicPermissions`, `findOne` antes de
 * `create`) para poder reintentar sin reventar por constraint único.
 *
 * A diferencia de documentos, `evento` no tiene relaciones ni media — no hace
 * falta catálogo de categorías ni el flujo de subida de archivo.
 */

const EVENTOS = [
  {
    title: 'Celebración Día del Trabajador Itagüí',
    startDate: '2026-06-19',
    startTime: '12:00:00.000',
    locationName: 'Centro administrativo Itagüí',
    address: 'Cl 51 #45-30, Itagüí',
    requiresRsvp: false,
  },
  {
    title: 'Comité de seguridad',
    startDate: '2026-06-24',
    startTime: '09:00:00.000',
    locationName: 'Sala 3',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: false,
  },
  {
    title: 'Capacitación logística',
    startDate: '2026-06-30',
    startTime: '14:00:00.000',
    locationName: 'Auditorio',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: true,
  },
  {
    title: 'Jornada de bienestar',
    startDate: '2026-07-10',
    startTime: '08:00:00.000',
    locationName: 'Centro administrativo Itagüí',
    address: 'Cl 51 #45-30, Itagüí',
    requiresRsvp: false,
  },
  {
    title: 'Comité paritario de seguridad y salud',
    startDate: '2026-07-15',
    startTime: '09:00:00.000',
    locationName: 'Sala de juntas',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: false,
  },
  {
    title: 'Town Hall Q3 2026',
    startDate: '2026-07-22',
    startTime: '10:00:00.000',
    locationName: 'Auditorio Medellín + streaming',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: true,
  },
  {
    title: 'Capacitación: seguridad de la información',
    startDate: '2026-07-25',
    startTime: '15:00:00.000',
    locationName: 'Virtual',
    address: null,
    requiresRsvp: true,
  },
  {
    title: 'Inducción nuevos colaboradores',
    startDate: '2026-07-29',
    startTime: '08:30:00.000',
    locationName: 'Sala de capacitación',
    address: 'Cl 51 #45-30, Itagüí',
    requiresRsvp: true,
  },
  {
    title: 'Feria de proveedores Food Service',
    startDate: '2026-08-03',
    startTime: '08:00:00.000',
    locationName: 'Centro de eventos Bogotá',
    address: 'Cl 26 #68-90, Bogotá',
    requiresRsvp: false,
  },
  {
    title: 'Comité de compras',
    startDate: '2026-08-03',
    startTime: '15:00:00.000',
    locationName: 'Sala de juntas',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: false,
  },
  {
    title: 'Capacitación: manejo defensivo',
    startDate: '2026-08-07',
    startTime: '07:00:00.000',
    locationName: 'Patio de operaciones',
    address: 'Cl 51 #45-30, Itagüí',
    requiresRsvp: true,
  },
  {
    title: 'Aniversario JDH',
    startDate: '2026-08-15',
    startTime: '18:00:00.000',
    locationName: 'Centro de eventos Bogotá',
    address: 'Cl 26 #68-90, Bogotá',
    requiresRsvp: true,
  },
  {
    title: 'Comité de seguridad',
    startDate: '2026-08-22',
    startTime: '09:00:00.000',
    locationName: 'Sala 3',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: false,
  },
  {
    title: 'Capacitación: primeros auxilios',
    startDate: '2026-09-05',
    startTime: '08:00:00.000',
    locationName: 'Auditorio',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: true,
  },
  {
    title: 'Jornada de vacunación',
    startDate: '2026-09-12',
    startTime: '08:00:00.000',
    locationName: 'Centro administrativo Itagüí',
    address: 'Cl 51 #45-30, Itagüí',
    requiresRsvp: false,
  },
  {
    title: 'Town Hall Q4 2026 — kickoff',
    startDate: '2026-09-15',
    startTime: '10:00:00.000',
    locationName: 'Auditorio Medellín + streaming',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: true,
  },
  {
    title: 'Capacitación: código de ética',
    startDate: '2026-09-15',
    startTime: '14:00:00.000',
    locationName: 'Sala de capacitación',
    address: 'Cl 51 #45-30, Itagüí',
    requiresRsvp: true,
  },
  {
    title: 'Comité de bienestar',
    startDate: '2026-09-15',
    startTime: '16:00:00.000',
    locationName: 'Sala de juntas',
    address: 'Cra 43A #1-50, Medellín',
    requiresRsvp: false,
  },
];

async function getStore() {
  return strapi.store({
    environment: strapi.config.environment,
    type: 'type',
    name: 'setup',
  });
}

async function isFirstEventosRun() {
  const store = await getStore();
  const hasRun = await store.get({ key: 'eventosSeedHasRun' });
  await store.set({ key: 'eventosSeedHasRun', value: true });
  return !hasRun;
}

/** Idempotente: comprueba antes de crear, a diferencia de `setPublicPermissions` de `seed.js`. */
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

function slugify(name) {
  return name
    .normalize('NFD')
    .replace(new RegExp('[̀-ͯ]', 'g'), '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function importEventos() {
  for (const evento of EVENTOS) {
    // `title` no es único en la semilla ("Comité de seguridad" se repite en
    // meses distintos) — el slug incluye `startDate` para no chocar contra el
    // `uid` de Strapi.
    await strapi.documents('api::evento.evento').create({
      data: {
        title: evento.title,
        slug: slugify(`${evento.title}-${evento.startDate}`),
        startDate: evento.startDate,
        startTime: evento.startTime,
        locationName: evento.locationName,
        address: evento.address,
        requiresRsvp: evento.requiresRsvp,
      },
      status: 'published',
    });
  }
}

async function seedEventos() {
  // Los permisos se conceden SIEMPRE (idempotente), aunque los datos de
  // ejemplo ya se hayan sembrado antes.
  await ensurePublicPermissions({
    evento: ['find', 'findOne'],
  });

  const shouldImportDemoData = await isFirstEventosRun();
  if (!shouldImportDemoData) {
    console.log('La semilla de eventos ya se importó antes. Limpia la base de datos si quieres reimportar.');
    return;
  }

  try {
    console.log('Sembrando eventos de ejemplo...');
    await importEventos();
    console.log('Listo.');
  } catch (error) {
    console.log('No se pudo importar la semilla de eventos');
    console.error(error);
  }
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedEventos();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
