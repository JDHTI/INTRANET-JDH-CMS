"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerPublishHook = registerPublishHook;
/**
 * Un adaptador por content-type suscrito. Añadir una fuente nueva (p. ej.
 * certificados) es añadir una entrada aquí — el resto del hook no cambia.
 */
const ADAPTERS = {
    'api::noticia.noticia': (doc) => buildPayload(doc, 'NOTICIA', `/noticias/${doc.slug}`),
    'api::evento.evento': (doc) => { var _a; return buildPayload(doc, 'EVENTO', `/eventos?mes=${((_a = doc.startDate) !== null && _a !== void 0 ? _a : '').slice(0, 7)}`, doc.startDate); },
    'api::notificacion.notificacion': (doc) => { var _a; return buildPayload(doc, 'NOTICIA', (_a = doc.enlace) !== null && _a !== void 0 ? _a : '/', undefined, true); },
};
function buildPayload(doc, fuente, fallbackHref, fechaEvento, isStandalone = false) {
    var _a, _b, _c, _d;
    const n = doc.notificacion;
    if (!(n === null || n === void 0 ? void 0 : n.enviar))
        return null;
    const audienciaTipo = ((_a = n.audiencia) !== null && _a !== void 0 ? _a : 'todos').toUpperCase();
    const valores = audienciaTipo === 'SEDE'
        ? ((_b = n.sedes) !== null && _b !== void 0 ? _b : []).map((s) => s.externalId).filter((v) => Boolean(v))
        : audienciaTipo === 'AREA'
            ? ((_c = n.areas) !== null && _c !== void 0 ? _c : []).map((a) => a.name).filter((v) => Boolean(v))
            : [];
    const titulo = (isStandalone ? doc.titulo : n.titulo) || doc.title || doc.titulo || 'Notificación';
    return {
        fuente,
        fuenteId: doc.documentId,
        slug: doc.slug,
        titulo,
        resumen: n.mensaje,
        idempotencyKey: `${doc.documentId}:${(_d = doc.publishedAt) !== null && _d !== void 0 ? _d : new Date().toISOString()}`,
        audiencia: { tipo: audienciaTipo, valores },
        programadaPara: n.programadaPara,
        recordatorioDiasAntes: fechaEvento ? n.recordatorioDiasAntes : undefined,
        fechaEvento,
    };
}
async function dispatchNotification(strapi, uid, doc) {
    const apiUrl = strapi.config.get('notificaciones.apiUrl');
    const secret = strapi.config.get('notificaciones.ingestSecret');
    if (!apiUrl || !secret)
        return; // ya avisado al arrancar, ver register()
    const adapter = ADAPTERS[uid];
    if (!adapter)
        return;
    const payload = adapter(doc);
    if (!payload)
        return; // enviar = false, o sin componente
    const response = await fetch(`${apiUrl}/notificaciones/ingesta`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-jdh-ingest-secret': secret },
        body: JSON.stringify(payload),
    });
    if (!response.ok) {
        throw new Error(`POST /notificaciones/ingesta -> ${response.status}: ${await response.text()}`);
    }
}
function registerPublishHook(strapi) {
    const apiUrl = strapi.config.get('notificaciones.apiUrl');
    const secret = strapi.config.get('notificaciones.ingestSecret');
    if (!apiUrl || !secret) {
        strapi.log.warn('NOTIFICATIONS_API_URL / NOTIFICATIONS_INGEST_SECRET no configuradas — el envío de notificaciones al publicar queda desactivado.');
        return;
    }
    strapi.documents.use(async (ctx, next) => {
        // Deja que la publicación (y su transacción) termine ANTES de intentar
        // la llamada de red — nunca mantener la transacción de Strapi abierta
        // esperando a la API de notificaciones.
        const result = await next();
        if (ctx.action !== 'publish' || !ADAPTERS[ctx.uid])
            return result;
        // Fire-and-forget: publicar contenido no puede depender de que el
        // servicio de notificaciones esté vivo. Nunca lanza.
        void dispatchNotification(strapi, ctx.uid, result).catch((error) => {
            strapi.log.error(`No se pudo despachar la notificación para ${ctx.uid}: ${String(error)}`);
        });
        return result;
    });
}
