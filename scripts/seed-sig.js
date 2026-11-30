'use strict';

/**
 * Siembra las páginas de "Cultura, valores y propósito" del SIG (historia,
 * misión y visión) desde `data/sig.json`, con el texto oficial del manual de
 * marca. Son páginas de lectura (`presentacion: 'pagina'`) publicadas.
 *
 * Igual que `seed-catalogos.js`: solo crea lo que falta (por `slug`) y nunca
 * edita ni borra, así que lo que el equipo SIG cambie después en el panel se
 * respeta. Se puede correr en producción. No siembra código de ética,
 * políticas ni SST: ese contenido lo carga el equipo SIG.
 *
 * `revisionDate` es obligatorio en `documento`: se usa la fecha en que corre
 * la semilla.
 *
 * Uso: `pnpm seed:sig` (en producción, dentro del contenedor:
 * `node scripts/seed-sig.js`).
 */

const { documentos } = require('../data/sig.json');

const UID = 'api::documento.documento';

function aBloques(parrafos) {
  return parrafos.map((text) => ({
    type: 'paragraph',
    children: [{ type: 'text', text }],
  }));
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  const hoy = new Date().toISOString().slice(0, 10);
  let creados = 0;
  for (const doc of documentos) {
    const existente = await strapi.documents(UID).findFirst({ filters: { slug: doc.slug } });
    if (existente) continue;
    await strapi.documents(UID).create({
      data: {
        title: doc.title,
        slug: doc.slug,
        seccion: doc.seccion,
        orden: doc.orden,
        presentacion: 'pagina',
        contenido: aBloques(doc.parrafos),
        revisionDate: hoy,
      },
      status: 'published',
    });
    console.log(`+ ${doc.title}`);
    creados++;
  }
  console.log(`SIG: ${creados} página(s) creada(s), ${documentos.length - creados} ya existían.`);

  await app.destroy();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
