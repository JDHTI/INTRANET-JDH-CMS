import type { Core } from '@strapi/strapi';

/**
 * Traduce las etiquetas de campo del Content Manager al español.
 *
 * Sólo toca `metadatas.<attr>.edit/list.label` (y alguna `description`) vía
 * el servicio del content-manager — nunca los `attributes` de schema.json,
 * que son el contrato REST que consume INTRANET-JDH-UI. Cambiar una clave
 * ahí rompería esa API; esto sólo cambia lo que ve el editor en el panel.
 *
 * Por qué en código y no en "Configure the view": lo que se guarda ahí vive
 * sólo en la tabla `strapi_core_store_settings` de la base de datos — se
 * pierde si se recrea el entorno y no viaja en git. Este bootstrap corre en
 * cada arranque.
 *
 * Nota: el `config` dentro de `schema.json` sólo siembra content types
 * NUEVOS — en los que ya existen, gana la fila de core_store, por eso este
 * bootstrap y no un bloque `config.metadatas` en cada schema.
 *
 * Por qué se reemplaza `metadatas` COMPLETO y no se parchea con claves
 * punteadas (`'metadatas.title.edit.label'`): `setModelConfiguration`
 * (`@strapi/content-manager/dist/server/services/utils/store.mjs`) hace
 * `currentConfig = { ...storedConfig }` (copia SUPERFICIAL — `metadatas`
 * sigue siendo la MISMA referencia anidada) y luego `_.set(currentConfig,
 * key, value)` por cada clave del patch. Con una clave punteada, `_.set`
 * muta el objeto anidado COMPARTIDO in-place, así que `storedConfig` queda
 * mutado exactamente igual que `currentConfig`; el guard posterior
 * `!_.isEqual(currentConfig, storedConfig)` los ve idénticos y NUNCA
 * escribe — el patch se pierde en silencio (verificado empíricamente: sin
 * error, pero el valor nunca cambia). Reemplazando la clave `metadatas`
 * ENTERA (`_.set(currentConfig, 'metadatas', clon)`) se reasigna la
 * referencia en vez de mutar la compartida, así que la comparación sí
 * detecta la diferencia y persiste.
 */

interface FieldSpec {
  label: string;
  description?: string;
}

interface LabelSpec {
  uid: string;
  isComponent?: boolean;
  fields: Record<string, FieldSpec>;
}

const SLUG_FROM_TITLE = 'Se genera solo desde el título; solo cámbialo si sabes lo que haces.';
const SLUG_FROM_NAME = 'Se genera solo desde el nombre; solo cámbialo si sabes lo que haces.';

const specs: LabelSpec[] = [
  {
    uid: 'api::noticia.noticia',
    fields: {
      title: { label: 'Título' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_TITLE },
      excerpt: { label: 'Resumen' },
      body: { label: 'Contenido' },
      tipo: { label: 'Tipo' },
      area: { label: 'Área' },
      categoria: { label: 'Categoría' },
      zona: { label: 'Zona' },
      tags: { label: 'Etiquetas' },
      coverImage: { label: 'Imagen de portada' },
      mandatory: { label: 'Lectura obligatoria' },
      pinned: { label: 'Fijada' },
      readingTimeMin: { label: 'Tiempo de lectura (min)' },
      notificacion: { label: 'Notificación' },
    },
  },
  {
    uid: 'api::documento.documento',
    fields: {
      title: { label: 'Título' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_TITLE },
      description: { label: 'Descripción' },
      presentacion: {
        label: 'Presentación',
        description: 'pagina = página de lectura en la intranet; descarga = solo el archivo (exige adjuntarlo).',
      },
      contenido: { label: 'Contenido', description: 'Texto de lectura. Se muestra cuando la presentación es pagina.' },
      file: {
        label: 'Archivo',
        description: 'Obligatorio si la presentación es descarga. En una pagina, una imagen se muestra en la página y un PDF se ofrece para descargar.',
      },
      seccion: {
        label: 'Sección del SIG',
        description: 'Dónde aparece en el SIG. Vacío = solo en el control documental.',
      },
      componente: { label: 'Componente', description: 'Para las políticas del SIG: ambiental, calidad, sst o rh.' },
      orden: { label: 'Orden', description: 'Orden dentro de la sección (menor primero; vacío va al final).' },
      codigo: { label: 'Código', description: 'Código del documento controlado, p. ej. M.02.F.01' },
      version: { label: 'Versión', description: 'p. ej. 02' },
      obligatorio: { label: 'Obligatorio' },
      evaluacionUrl: {
        label: 'URL de la evaluación',
        description: 'Enlace externo (http/https) del botón «Presentar evaluación».',
      },
      categoria: { label: 'Categoría' },
      area: { label: 'Área' },
      revisionDate: { label: 'Fecha de revisión' },
      featured: { label: 'Destacado' },
    },
  },
  {
    uid: 'api::evento.evento',
    fields: {
      title: { label: 'Título' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_TITLE },
      startDate: { label: 'Fecha de inicio' },
      startTime: { label: 'Hora de inicio' },
      locationName: { label: 'Lugar' },
      address: { label: 'Dirección' },
      requiresRsvp: { label: 'Requiere confirmación' },
      notificacion: { label: 'Notificación' },
    },
  },
  {
    uid: 'api::contenido-semanal.contenido-semanal',
    fields: {
      title: { label: 'Título' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_TITLE },
      eyebrow: { label: 'Antetítulo' },
      secciones: { label: 'Secciones' },
      image: { label: 'Imagen' },
      fechaPublicacion: { label: 'Fecha de publicación' },
    },
  },
  {
    uid: 'api::frase-motivacional.frase-motivacional',
    fields: {
      texto: { label: 'Texto' },
    },
  },
  {
    uid: 'api::quinquenio.quinquenio',
    fields: {
      title: {
        label: 'Título',
        description: 'Nombre y años de servicio, p. ej. "Andrés Ceballos, 15 años en JDH". Es el texto alternativo de la imagen.',
      },
      image: { label: 'Imagen', description: 'La tarjeta completa; la home la muestra sin recortar.' },
      orden: { label: 'Orden', description: 'Posición en el carrusel (menor primero).' },
    },
  },
  {
    uid: 'api::area.area',
    fields: {
      name: { label: 'Nombre' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_NAME },
    },
  },
  {
    uid: 'api::categoria.categoria',
    fields: {
      name: { label: 'Nombre' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_NAME },
    },
  },
  {
    uid: 'api::categoria-documento.categoria-documento',
    fields: {
      name: { label: 'Nombre' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_NAME },
    },
  },
  {
    uid: 'api::tag.tag',
    fields: {
      name: { label: 'Nombre' },
      slug: { label: 'Slug (URL)', description: SLUG_FROM_NAME },
    },
  },
  {
    uid: 'api::zona.zona',
    fields: {
      code: { label: 'Código' },
      label: { label: 'Etiqueta' },
    },
  },
  {
    uid: 'contenido.seccion',
    isComponent: true,
    fields: {
      texto: { label: 'Texto' },
    },
  },
  {
    uid: 'api::sede.sede',
    fields: {
      name: { label: 'Nombre' },
      externalId: {
        label: 'Id externo',
        description: 'Site.id de INTRANET-JDH-API. Poblado por el sync, no lo edites a mano.',
      },
    },
  },
  {
    uid: 'api::notificacion.notificacion',
    fields: {
      titulo: { label: 'Título' },
      enlace: { label: 'Enlace' },
      notificacion: { label: 'Notificación' },
    },
  },
  {
    uid: 'notificaciones.notificacion',
    isComponent: true,
    fields: {
      enviar: { label: 'Enviar notificación' },
      titulo: { label: 'Título (opcional)' },
      mensaje: { label: 'Mensaje' },
      prioridad: { label: 'Prioridad' },
      audiencia: { label: 'Audiencia' },
      sedes: { label: 'Sedes' },
      areas: { label: 'Áreas' },
      programadaPara: { label: 'Programada para' },
      recordatorioDiasAntes: { label: 'Recordatorio (días antes)' },
    },
  },
];

interface Metadata {
  edit: { label?: string; description?: string; [k: string]: unknown };
  list: { label?: string; [k: string]: unknown };
}

export async function applyContentManagerLabels({ strapi }: { strapi: Core.Strapi }) {
  const contentTypesService = strapi.plugin('content-manager').service('content-types');
  const componentsService = strapi.plugin('content-manager').service('components');

  for (const spec of specs) {
    const service = spec.isComponent ? componentsService : contentTypesService;
    const current = await service.findConfiguration({ uid: spec.uid });

    // Deep clone: rompe la referencia compartida con lo ya almacenado (ver
    // nota arriba) para que el guard de cambios de Strapi detecte la
    // diferencia y realmente persista.
    const metadatas: Record<string, Metadata> = JSON.parse(JSON.stringify(current?.metadatas ?? {}));

    for (const [attribute, { label, description }] of Object.entries(spec.fields)) {
      const meta = metadatas[attribute];
      if (!meta) continue; // el atributo no existe en el schema actual; no inventamos claves nuevas

      meta.edit.label = label;
      meta.list.label = label;
      if (description !== undefined) {
        meta.edit.description = description;
      }
    }

    await service.updateConfiguration({ uid: spec.uid }, { metadatas });
  }
}
