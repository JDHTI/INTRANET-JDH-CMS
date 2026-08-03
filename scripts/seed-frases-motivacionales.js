'use strict';

/**
 * Semilla del pool de frases motivacionales — complemento corto de ánimo que
 * acompaña al saludo ("Buenos días, ...") de la home de la intranet. Mismo
 * patrón que `seed-eventos.js`/`seed-contenido-semanal.js`: latch propio
 * (`frasesMotivacionalesSeedHasRun`, no el `initHasRun` global de `seed.js`)
 * y permisos idempotentes (`ensurePublicPermissions`, `findOne` antes de
 * `create`).
 *
 * Sin relaciones ni media, igual que `evento` — el content-type más simple
 * del repo. A diferencia de `contenido-semanal` (una entrada vigente a la
 * vez), aquí las ~15 entradas conviven todas activas: el frontend
 * (`getFraseMotivacional`) elige una al azar del pool completo en cada visita.
 */

const FRASES = [
  'Cada gran logro empieza con la decisión de intentarlo.',
  'Un equipo que se apoya, llega más lejos.',
  'Hoy es una buena oportunidad para hacer las cosas un poco mejor que ayer.',
  'El buen trabajo se nota, aunque no siempre se diga.',
  'Pequeños avances, sumados, hacen grandes resultados.',
  'Gracias por lo que aportas todos los días, aunque no siempre se vea.',
  'La actitud con la que empiezas el día define cómo lo vives.',
  'Cada reto es también una oportunidad de aprender algo nuevo.',
  'El trabajo en equipo convierte lo difícil en posible.',
  'Un buen día empieza con una meta clara y una sonrisa.',
  'Lo que haces hoy construye lo que seremos mañana.',
  'Celebra los avances, por pequeños que parezcan.',
  'La constancia vence lo que la intensidad no alcanza.',
  'Confía en tu proceso: cada día suma.',
  'Ánimo — hoy también puedes marcar la diferencia.',
];

async function getStore() {
  return strapi.store({
    environment: strapi.config.environment,
    type: 'type',
    name: 'setup',
  });
}

async function isFirstFrasesMotivacionalesRun() {
  const store = await getStore();
  const hasRun = await store.get({ key: 'frasesMotivacionalesSeedHasRun' });
  await store.set({ key: 'frasesMotivacionalesSeedHasRun', value: true });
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

async function importFrasesMotivacionales() {
  for (const texto of FRASES) {
    await strapi.documents('api::frase-motivacional.frase-motivacional').create({
      data: { texto },
      status: 'published',
    });
  }
}

async function seedFrasesMotivacionales() {
  // Los permisos se conceden SIEMPRE (idempotente), aunque los datos de
  // ejemplo ya se hayan sembrado antes.
  await ensurePublicPermissions({
    'frase-motivacional': ['find', 'findOne'],
  });

  const shouldImportDemoData = await isFirstFrasesMotivacionalesRun();
  if (!shouldImportDemoData) {
    console.log('La semilla de frases motivacionales ya se importó antes. Limpia la base de datos si quieres reimportar.');
    return;
  }

  try {
    console.log('Sembrando frases motivacionales de ejemplo...');
    await importFrasesMotivacionales();
    console.log('Listo.');
  } catch (error) {
    console.log('No se pudo importar la semilla de frases motivacionales');
    console.error(error);
  }
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedFrasesMotivacionales();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
