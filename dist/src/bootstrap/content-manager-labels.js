"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyContentManagerLabels = applyContentManagerLabels;
const SLUG_FROM_TITLE = 'Se genera solo desde el título; solo cámbialo si sabes lo que haces.';
const SLUG_FROM_NAME = 'Se genera solo desde el nombre; solo cámbialo si sabes lo que haces.';
const specs = [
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
            file: { label: 'Archivo' },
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
async function applyContentManagerLabels({ strapi }) {
    var _a;
    const contentTypesService = strapi.plugin('content-manager').service('content-types');
    const componentsService = strapi.plugin('content-manager').service('components');
    for (const spec of specs) {
        const service = spec.isComponent ? componentsService : contentTypesService;
        const current = await service.findConfiguration({ uid: spec.uid });
        // Deep clone: rompe la referencia compartida con lo ya almacenado (ver
        // nota arriba) para que el guard de cambios de Strapi detecte la
        // diferencia y realmente persista.
        const metadatas = JSON.parse(JSON.stringify((_a = current === null || current === void 0 ? void 0 : current.metadatas) !== null && _a !== void 0 ? _a : {}));
        for (const [attribute, { label, description }] of Object.entries(spec.fields)) {
            const meta = metadatas[attribute];
            if (!meta)
                continue; // el atributo no existe en el schema actual; no inventamos claves nuevas
            meta.edit.label = label;
            meta.list.label = label;
            if (description !== undefined) {
                meta.edit.description = description;
            }
        }
        await service.updateConfiguration({ uid: spec.uid }, { metadatas });
    }
}
