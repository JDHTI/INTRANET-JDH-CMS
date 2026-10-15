'use strict';

/**
 * Siembra la base de catálogos editoriales — áreas, categorías, zonas,
 * etiquetas y categorías de documento — desde `data/catalogos.json`. A
 * diferencia de `seed.js`, no crea noticias ni contenido de ejemplo: se
 * puede correr en producción.
 *
 * Es solo un punto de partida. Solo crea lo que falta (por `slug`, o `code`
 * en zonas) y nunca renombra ni borra: lo que el equipo de contenidos cambie
 * después en el panel de Strapi se respeta. Para cambiar la base de
 * instalaciones nuevas, editar `data/catalogos.json`.
 *
 * Uso: `pnpm seed:catalogos` (en producción, dentro del contenedor:
 * `node scripts/seed-catalogos.js`).
 */

const catalogos = require('../data/catalogos.json');

const CATALOGOS = [
  { uid: 'api::area.area', etiqueta: 'Áreas', items: catalogos.areas, key: 'slug' },
  { uid: 'api::categoria.categoria', etiqueta: 'Categorías', items: catalogos.categorias, key: 'slug' },
  { uid: 'api::zona.zona', etiqueta: 'Zonas', items: catalogos.zonas, key: 'code' },
  { uid: 'api::tag.tag', etiqueta: 'Etiquetas', items: catalogos.tags, key: 'slug' },
  {
    uid: 'api::categoria-documento.categoria-documento',
    etiqueta: 'Categorías de documento',
    items: catalogos.categoriasDocumento,
    key: 'slug',
  },
];

async function sembrar({ uid, etiqueta, items, key }) {
  let creados = 0;
  for (const item of items) {
    const existente = await strapi.documents(uid).findFirst({
      filters: { [key]: item[key] },
    });
    if (existente) continue;
    await strapi.documents(uid).create({ data: item });
    console.log(`+ ${etiqueta}: ${item.name ?? item.label}`);
    creados++;
  }
  console.log(`${etiqueta}: ${creados} creada(s), ${items.length - creados} ya existían.`);
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  for (const catalogo of CATALOGOS) await sembrar(catalogo);

  await app.destroy();
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
