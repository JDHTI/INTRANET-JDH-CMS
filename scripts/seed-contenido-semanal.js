'use strict';

/**
 * Semilla del módulo "contenido semanal" — el bloque editorial de la home de
 * la intranet (mini-texto tipo salud mental/bienestar, uno por semana).
 * Mismo patrón que `seed-eventos.js`: latch propio (`contenidoSemanalSeedHasRun`,
 * no el `initHasRun` global de `seed.js`) y permisos idempotentes
 * (`ensurePublicPermissions`, `findOne` antes de `create`).
 *
 * Como `evento`, no tiene relaciones — no hace falta catálogo. A diferencia de
 * `noticia`, la fecha editorial (`fechaPublicacion`) no necesita el
 * workaround de `strapi.db.query(...).update(...)` para el `publishedAt`
 * histórico: `fechaPublicacion` es un campo propio, no `publishedAt`, así que
 * el `create` normal ya la persiste tal cual.
 *
 * `secciones` es un componente repetible (`contenido.seccion`, campo único
 * `texto` de tipo Blocks — SIN título propio) con mínimo 3 en el schema: cada
 * entrada de esta semilla trae exactamente 3, con contenido real en cada una
 * (no un relleno artificial) para que la estructura tenga sentido.
 *
 * Tres entradas para poder ver funcionar el criterio "la más reciente ya
 * publicada" (`getContenidoSemanal`, filtro `fechaPublicacion <= hoy`): la
 * vigente es el texto sobre salud mental; las otras dos, semanas anteriores.
 */

const CONTENIDOS = [
  {
    title: 'Cuidar la salud mental en el trabajo',
    eyebrow: 'Bienestar',
    fechaPublicacion: '2026-07-27',
    secciones: [
      [
        {
          type: 'paragraph',
          text: 'La salud mental es tan importante como la física, y también se cuida en el día a día laboral. No es un tema para atender solo cuando algo anda mal: son los hábitos sostenidos en el tiempo los que hacen una diferencia real en cómo afrontamos la carga de trabajo, sobre todo en las semanas más exigentes.',
        },
      ],
      [
        {
          type: 'paragraph',
          text: 'Tres hábitos sencillos para poner en práctica esta semana, sin que tomen más de unos minutos al día:',
        },
        {
          type: 'list',
          items: [
            'Toma pausas cortas cada dos horas, aunque sea de pie frente a tu puesto.',
            'Conversa con tu líder si sientes que la carga de trabajo te está desbordando.',
            'Prioriza el sueño: dormir bien mejora la concentración y el ánimo del día siguiente.',
          ],
        },
      ],
      [
        {
          type: 'paragraph',
          text: 'Si necesitas apoyo, recuerda que el área de Bienestar está disponible para escucharte y orientarte — pedir ayuda a tiempo también es parte de cuidarse.',
        },
      ],
    ],
  },
  {
    title: 'Cinco minutos de pausa activa',
    eyebrow: 'Bienestar',
    fechaPublicacion: '2026-07-20',
    secciones: [
      [
        {
          type: 'paragraph',
          text: 'Una pausa activa de cinco minutos entre tareas ayuda a reducir la tensión muscular acumulada y a recuperar la concentración — especialmente en jornadas largas frente al computador o de pie en el mismo puesto.',
        },
      ],
      [
        {
          type: 'paragraph',
          text: 'No hace falta un espacio especial ni ropa cómoda: con estirar brazos, cuello y espalda en tu propio puesto, un par de veces al día, es suficiente para notar la diferencia.',
        },
      ],
      [
        {
          type: 'paragraph',
          text: 'Anímate a proponerla en tu equipo: una pausa compartida también fortalece la relación entre compañeros y rompe la rutina de la jornada.',
        },
      ],
    ],
  },
  {
    title: 'Hidratación en jornadas de calor',
    eyebrow: 'Seguridad y salud en el trabajo',
    fechaPublicacion: '2026-07-13',
    secciones: [
      [
        {
          type: 'paragraph',
          text: 'En las sedes con mayor temperatura, mantenerse hidratado durante toda la jornada previene la fatiga, los dolores de cabeza y mejora el rendimiento — sobre todo en labores de patio y operación.',
        },
      ],
      [
        {
          type: 'paragraph',
          text: 'La recomendación general es no esperar a sentir sed para tomar agua: para entonces el cuerpo ya empezó a deshidratarse. Ten siempre una botella a la mano y tómala en sorbos frecuentes.',
        },
      ],
      [
        {
          type: 'paragraph',
          text: 'Si notas mareo, dolor de cabeza intenso o calambres en un compañero, avisa de inmediato a tu líder o al punto de primeros auxilios más cercano.',
        },
      ],
    ],
  },
];

async function getStore() {
  return strapi.store({
    environment: strapi.config.environment,
    type: 'type',
    name: 'setup',
  });
}

async function isFirstContenidoSemanalRun() {
  const store = await getStore();
  const hasRun = await store.get({ key: 'contenidoSemanalSeedHasRun' });
  await store.set({ key: 'contenidoSemanalSeedHasRun', value: true });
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

/** Convierte el shape simple `{type, text}`/`{type, items}` al formato nativo de Strapi Blocks. */
function toStrapiBlocks(blocks) {
  return blocks.map((block) => {
    if (block.type === 'heading') {
      return { type: 'heading', level: 2, children: [{ type: 'text', text: block.text }] };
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

async function importContenidosSemanales() {
  for (const contenido of CONTENIDOS) {
    // `title` es único en esta semilla, pero el slug igual incluye la fecha
    // — mismo criterio defensivo que `evento` (varias semanas podrían
    // reutilizar un título similar, p. ej. una campaña que se repite).
    await strapi.documents('api::contenido-semanal.contenido-semanal').create({
      data: {
        title: contenido.title,
        slug: slugify(`${contenido.title}-${contenido.fechaPublicacion}`),
        eyebrow: contenido.eyebrow,
        secciones: contenido.secciones.map((bloques) => ({
          texto: toStrapiBlocks(bloques),
        })),
        fechaPublicacion: contenido.fechaPublicacion,
      },
      status: 'published',
    });
  }
}

async function seedContenidoSemanal() {
  // Los permisos se conceden SIEMPRE (idempotente), aunque los datos de
  // ejemplo ya se hayan sembrado antes.
  await ensurePublicPermissions({
    'contenido-semanal': ['find', 'findOne'],
  });

  const shouldImportDemoData = await isFirstContenidoSemanalRun();
  if (!shouldImportDemoData) {
    console.log('La semilla de contenido semanal ya se importó antes. Limpia la base de datos si quieres reimportar.');
    return;
  }

  try {
    console.log('Sembrando contenido semanal de ejemplo...');
    await importContenidosSemanales();
    console.log('Listo.');
  } catch (error) {
    console.log('No se pudo importar la semilla de contenido semanal');
    console.error(error);
  }
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedContenidoSemanal();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
