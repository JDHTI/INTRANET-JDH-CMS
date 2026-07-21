'use strict';

const path = require('path');
const fs = require('fs-extra');
const mime = require('mime-types');
const { zonas, noticias } = require('../data/noticias-seed.json');

const PLACEHOLDER_COVER_FILE = 'noticia-placeholder.jpg';

async function isFirstRun() {
  const pluginStore = strapi.store({
    environment: strapi.config.environment,
    type: 'type',
    name: 'setup',
  });
  const initHasRun = await pluginStore.get({ key: 'initHasRun' });
  await pluginStore.set({ key: 'initHasRun', value: true });
  return !initHasRun;
}

async function setPublicPermissions(newPermissions) {
  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
  });

  const allPermissionsToCreate = [];
  Object.keys(newPermissions).forEach((controller) => {
    const actions = newPermissions[controller];
    actions.forEach((action) => {
      allPermissionsToCreate.push(
        strapi.query('plugin::users-permissions.permission').create({
          data: {
            action: `api::${controller}.${controller}.${action}`,
            role: publicRole.id,
          },
        })
      );
    });
  });
  await Promise.all(allPermissionsToCreate);
}

function getFileData(fileName) {
  const filePath = path.join('data', 'uploads', fileName);
  const size = fs.statSync(filePath).size;
  const ext = fileName.split('.').pop();
  const mimetype = mime.lookup(ext || '') || '';
  return { filepath: filePath, originalFileName: fileName, size, mimetype };
}

async function uploadFile(file, name) {
  const [uploaded] = await strapi
    .plugin('upload')
    .service('upload')
    .upload({
      files: file,
      data: {
        fileInfo: {
          alternativeText: `Imagen de portada: ${name}`,
          caption: name,
          name,
        },
      },
    });
  return uploaded;
}

async function getOrUploadCoverImage() {
  const nameNoExt = PLACEHOLDER_COVER_FILE.replace(/\..*$/, '');
  const existing = await strapi.query('plugin::upload.file').findOne({
    where: { name: nameNoExt },
  });
  if (existing) return existing;

  const fileData = getFileData(PLACEHOLDER_COVER_FILE);
  return uploadFile(fileData, nameNoExt);
}

function toStrapiBlocks(blocks) {
  return blocks.map((block) => {
    if (block.type === 'heading') {
      return { type: 'heading', level: 2, children: [{ type: 'text', text: block.text }] };
    }
    if (block.type === 'quote') {
      return { type: 'quote', children: [{ type: 'text', text: block.text }] };
    }
    if (block.type === 'list') {
      return {
        type: 'list',
        format: 'unordered',
        children: block.items.map((item) => ({
          type: 'list-item',
          children: [{ type: 'text', text: item }],
        })),
      };
    }
    return { type: 'paragraph', children: [{ type: 'text', text: block.text }] };
  });
}

async function importZonas() {
  const idByCode = {};
  for (const zona of zonas) {
    const created = await strapi.documents('api::zona.zona').create({
      data: { code: zona.code, label: zona.label },
    });
    idByCode[zona.code] = created.id;
  }
  return idByCode;
}

function slugify(name) {
  return name
    .normalize('NFD')
    .replace(new RegExp('[̀-ͯ]', 'g'), '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function importCatalog(uid, names) {
  const idByName = {};
  for (const name of names) {
    const created = await strapi.documents(uid).create({ data: { name, slug: slugify(name) } });
    idByName[name] = created.id;
  }
  return idByName;
}

async function importNoticias(zonaIdByCode) {
  const areaNames = [...new Set(noticias.map((n) => n.area))];
  const categoriaNames = [...new Set(noticias.map((n) => n.categoria))];
  const tagNames = [...new Set(noticias.flatMap((n) => n.tags))];

  const areaIdByName = await importCatalog('api::area.area', areaNames);
  const categoriaIdByName = await importCatalog('api::categoria.categoria', categoriaNames);
  const tagIdByName = await importCatalog('api::tag.tag', tagNames);
  const cover = await getOrUploadCoverImage();

  for (const noticia of noticias) {
    const created = await strapi.documents('api::noticia.noticia').create({
      data: {
        title: noticia.title,
        slug: noticia.slug,
        excerpt: noticia.excerpt,
        body: toStrapiBlocks(noticia.body),
        tipo: noticia.tipo,
        area: areaIdByName[noticia.area],
        categoria: categoriaIdByName[noticia.categoria],
        zona: zonaIdByCode[noticia.zona],
        tags: noticia.tags.map((tag) => tagIdByName[tag]),
        coverImage: cover.id,
        mandatory: noticia.mandatory,
        pinned: noticia.pinned,
        readingTimeMin: noticia.readingTimeMin,
      },
      status: 'published',
    });

    // Strapi 5's Document Service unconditionally stamps `publishedAt` with
    // the real creation time whenever it publishes an entry (both the
    // `status: 'published'` create above and any follow-up `.update(...,
    // { status: 'published' })` call do this) — a bare `publishedAt` inside
    // `data` is silently discarded by the Document Service's own
    // `filterDataPublishedAt` step. To make the seed data's staggered,
    // historical dates stick, write the real column directly through the
    // lower-level query engine, which bypasses that publish-lifecycle stamp.
    await strapi.db.query('api::noticia.noticia').update({
      where: { id: created.id },
      data: { publishedAt: noticia.publishedAt },
    });
  }
}

async function importSeedData() {
  await setPublicPermissions({
    noticia: ['find', 'findOne'],
    zona: ['find', 'findOne'],
    area: ['find', 'findOne'],
    categoria: ['find', 'findOne'],
    tag: ['find', 'findOne'],
  });

  const zonaIdByCode = await importZonas();
  await importNoticias(zonaIdByCode);
}

async function seedExampleApp() {
  const shouldImportSeedData = await isFirstRun();

  if (shouldImportSeedData) {
    try {
      console.log('Sembrando zonas, catálogos y noticias...');
      await importSeedData();
      console.log('Listo.');
    } catch (error) {
      console.log('No se pudo importar la semilla de datos');
      console.error(error);
    }
  } else {
    console.log(
      'La semilla ya se importó antes. Limpia la base de datos si quieres reimportar.'
    );
  }
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedExampleApp();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
