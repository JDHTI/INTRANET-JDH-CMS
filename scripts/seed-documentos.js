'use strict';

/**
 * Semilla del módulo documentos. Separada de `scripts/seed.js` a propósito:
 * ese script usa un latch GLOBAL (`initHasRun`) que ya se disparó al sembrar
 * noticias, así que no volvería a correr — y su `setPublicPermissions` hace
 * `.create()` incondicional, que reventaría por constraint único si se
 * reintentara sobre un rol que ya tiene el permiso.
 *
 * Este script es idempotente en los permisos (`ensurePublicPermissions`) y
 * usa su PROPIO latch (`documentosSeedHasRun`) para los datos de ejemplo.
 */

const path = require('path');
const fs = require('fs-extra');
const mime = require('mime-types');

const PLACEHOLDER_FILE = 'documento-placeholder.pdf';

const CATEGORIAS = ['Políticas', 'Reglamentos', 'Formatos', 'Manuales'];

const DOCUMENTOS = [
  {
    title: 'Política de Seguridad de la Información v2.4',
    description: 'Manejo de accesos, credenciales y dispositivos personales conectados a la red corporativa.',
    categoria: 'Políticas',
    revisionDate: '2026-07-01',
    featured: true,
  },
  {
    title: 'Política de Uso de Recursos Tecnológicos',
    description: 'Lineamientos de uso aceptable de equipos, correo corporativo y software licenciado.',
    categoria: 'Políticas',
    revisionDate: '2026-05-14',
    featured: false,
  },
  {
    title: 'Política de Vacaciones y Licencias',
    description: 'Condiciones y procedimiento para solicitar vacaciones, licencias remuneradas y no remuneradas.',
    categoria: 'Políticas',
    revisionDate: '2026-03-22',
    featured: false,
  },
  {
    title: 'Reglamento Interno de Trabajo',
    description: 'Derechos, deberes y condiciones laborales vigentes para todo el personal de JDH.',
    categoria: 'Reglamentos',
    revisionDate: '2026-06-10',
    featured: true,
  },
  {
    title: 'Reglamento de Higiene y Seguridad Industrial',
    description: 'Normas de seguridad, prevención de riesgos y uso de elementos de protección personal.',
    categoria: 'Reglamentos',
    revisionDate: '2026-04-18',
    featured: false,
  },
  {
    title: 'Reglamento de Convivencia Laboral',
    description: 'Mecanismos de prevención y atención de situaciones de acoso laboral.',
    categoria: 'Reglamentos',
    revisionDate: '2026-02-09',
    featured: false,
  },
  {
    title: 'Formato de Solicitud de Vacaciones',
    description: 'Formato oficial para tramitar solicitudes de vacaciones ante el área de talento humano.',
    categoria: 'Formatos',
    revisionDate: '2026-06-25',
    featured: false,
  },
  {
    title: 'Formato de Reembolso de Gastos',
    description: 'Formato para reportar y soportar gastos reembolsables por actividades laborales.',
    categoria: 'Formatos',
    revisionDate: '2026-05-30',
    featured: false,
  },
  {
    title: 'Formato de Novedades de Nómina',
    description: 'Formato para reportar novedades de nómina (incapacidades, horas extra, permisos).',
    categoria: 'Formatos',
    revisionDate: '2026-01-15',
    featured: false,
  },
  {
    title: 'Manual de Bienvenida JDH',
    description: 'Guía de inducción para nuevos colaboradores: historia, estructura y cultura organizacional.',
    categoria: 'Manuales',
    revisionDate: '2026-07-10',
    featured: true,
  },
  {
    title: 'Manual de Identidad de Marca',
    description: 'Uso correcto del logo, tipografía y paleta de colores institucionales.',
    categoria: 'Manuales',
    revisionDate: '2026-04-02',
    featured: false,
  },
  {
    title: 'Manual de Procedimientos de Compras',
    description: 'Proceso de solicitud, aprobación y seguimiento de compras corporativas.',
    categoria: 'Manuales',
    revisionDate: '2026-02-27',
    featured: false,
  },
];

async function getStore() {
  return strapi.store({
    environment: strapi.config.environment,
    type: 'type',
    name: 'setup',
  });
}

async function isFirstDocumentosRun() {
  const store = await getStore();
  const hasRun = await store.get({ key: 'documentosSeedHasRun' });
  await store.set({ key: 'documentosSeedHasRun', value: true });
  return !hasRun;
}

/** A diferencia de `setPublicPermissions` de `seed.js`, esta es idempotente. */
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
          alternativeText: `Documento: ${name}`,
          caption: name,
          name,
        },
      },
    });
  return uploaded;
}

/**
 * Todos los documentos de la semilla comparten el mismo PDF de muestra —
 * se sube una sola vez y se reutiliza el `id`, igual que `getOrUploadCoverImage`
 * en `seed.js`.
 */
async function getOrUploadDocumentFile() {
  const nameNoExt = PLACEHOLDER_FILE.replace(/\..*$/, '');
  const existing = await strapi.query('plugin::upload.file').findOne({
    where: { name: nameNoExt },
  });
  if (existing) return existing;

  const fileData = getFileData(PLACEHOLDER_FILE);
  return uploadFile(fileData, nameNoExt);
}

function slugify(name) {
  return name
    .normalize('NFD')
    .replace(new RegExp('[̀-ͯ]', 'g'), '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function importCategoriasDocumento(names) {
  const idByName = {};
  for (const name of names) {
    const created = await strapi.documents('api::categoria-documento.categoria-documento').create({
      data: { name, slug: slugify(name) },
    });
    idByName[name] = created.id;
  }
  return idByName;
}

/**
 * `area` es el catálogo COMPARTIDO con noticias — no se crean áreas nuevas
 * acá. Si el catálogo está vacío (CMS recién levantado sin sembrar noticias
 * todavía), se crea un área genérica de respaldo para no dejar `documento.area`
 * sin valor.
 */
async function getOrCreateAreaIds() {
  const existing = await strapi.documents('api::area.area').findMany({ fields: ['id'] });
  if (existing.length > 0) return existing.map((a) => a.id);

  const fallback = await strapi.documents('api::area.area').create({
    data: { name: 'Talento Humano', slug: slugify('Talento Humano') },
  });
  return [fallback.id];
}

async function importDocumentos(categoriaIdByName, areaIds) {
  const file = await getOrUploadDocumentFile();

  let areaIndex = 0;
  for (const doc of DOCUMENTOS) {
    // Distribuye las áreas existentes en round-robin — no hay un criterio de
    // negocio real para asignarlas en datos de ejemplo.
    const area = areaIds[areaIndex % areaIds.length];
    areaIndex += 1;

    await strapi.documents('api::documento.documento').create({
      data: {
        title: doc.title,
        slug: slugify(doc.title),
        description: doc.description,
        file: file.id,
        categoria: categoriaIdByName[doc.categoria],
        area,
        revisionDate: doc.revisionDate,
        featured: doc.featured,
      },
      status: 'published',
    });
  }
}

async function seedDocumentos() {
  // Los permisos se conceden SIEMPRE (idempotente), aunque los datos de
  // ejemplo ya se hayan sembrado antes.
  await ensurePublicPermissions({
    documento: ['find', 'findOne', 'download'],
    'categoria-documento': ['find', 'findOne'],
  });

  const shouldImportDemoData = await isFirstDocumentosRun();
  if (!shouldImportDemoData) {
    console.log('La semilla de documentos ya se importó antes. Limpia la base de datos si quieres reimportar.');
    return;
  }

  try {
    console.log('Sembrando categorías y documentos de ejemplo...');
    const categoriaIdByName = await importCategoriasDocumento(CATEGORIAS);
    const areaIds = await getOrCreateAreaIds();
    await importDocumentos(categoriaIdByName, areaIds);
    console.log('Listo.');
  } catch (error) {
    console.log('No se pudo importar la semilla de documentos');
    console.error(error);
  }
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedDocumentos();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
