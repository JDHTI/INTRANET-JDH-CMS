import type { Core } from '@strapi/strapi';

/**
 * Dispara una notificación en INTRANET-JDH-API cuando se publica una
 * noticia/evento/notificación con el interruptor `notificacion.enviar`
 * activo. Strapi es el AUTOR, no el motor: el estado leído/no leído y la
 * segmentación por sede/área viven en Postgres (Employee), no aquí — ver
 * `.claude/DESIGN.md`/el plan de notificaciones para el porqué completo.
 *
 * `strapi.documents.use()` verificado en 5.50.2 contra
 * `@strapi/core/dist/services/document-service/index.mjs` — el manager de
 * middlewares construye `ctx` como `{ uid, contentType, action, params }`,
 * donde `action` es el nombre del método del repositorio (`publish` solo
 * existe en content types con draftAndPublish).
 */

interface NotificacionComponente {
  enviar?: boolean;
  titulo?: string;
  mensaje?: string;
  prioridad?: 'normal' | 'importante' | 'urgente';
  audiencia?: 'todos' | 'sede' | 'area';
  sedes?: Array<{ externalId?: string }>;
  areas?: Array<{ name?: string }>;
  programadaPara?: string;
  recordatorioDiasAntes?: number;
}

interface PublishedDocument {
  documentId: string;
  slug?: string;
  title?: string;
  titulo?: string;
  startDate?: string;
  publishedAt?: string | null;
  notificacion?: NotificacionComponente | null;
  enlace?: string;
}

interface IngestPayload {
  fuente: 'NOTICIA' | 'EVENTO' | 'CERTIFICADO';
  fuenteId: string;
  slug?: string;
  titulo: string;
  resumen?: string;
  idempotencyKey: string;
  audiencia: { tipo: string; valores: string[] };
  programadaPara?: string;
  recordatorioDiasAntes?: number;
  fechaEvento?: string;
  publicadoPor?: string;
}

type Adapter = (doc: PublishedDocument) => IngestPayload | null;

/**
 * Un adaptador por content-type suscrito. Añadir una fuente nueva (p. ej.
 * certificados) es añadir una entrada aquí — el resto del hook no cambia.
 */
const ADAPTERS: Record<string, Adapter> = {
  'api::noticia.noticia': (doc) => buildPayload(doc, 'NOTICIA', `/noticias/${doc.slug}`),
  'api::evento.evento': (doc) => buildPayload(doc, 'EVENTO', `/eventos?mes=${(doc.startDate ?? '').slice(0, 7)}`, doc.startDate),
  'api::notificacion.notificacion': (doc) => buildPayload(doc, 'NOTICIA', doc.enlace ?? '/', undefined, true),
};

function buildPayload(
  doc: PublishedDocument,
  fuente: IngestPayload['fuente'],
  fallbackHref: string,
  fechaEvento?: string,
  isStandalone = false
): IngestPayload | null {
  const n = doc.notificacion;
  if (!n?.enviar) return null;

  const audienciaTipo = (n.audiencia ?? 'todos').toUpperCase();
  const valores =
    audienciaTipo === 'SEDE'
      ? (n.sedes ?? []).map((s) => s.externalId).filter((v): v is string => Boolean(v))
      : audienciaTipo === 'AREA'
        ? (n.areas ?? []).map((a) => a.name).filter((v): v is string => Boolean(v))
        : [];

  const titulo = (isStandalone ? doc.titulo : n.titulo) || doc.title || doc.titulo || 'Notificación';

  return {
    fuente,
    fuenteId: doc.documentId,
    slug: doc.slug,
    titulo,
    resumen: n.mensaje,
    idempotencyKey: `${doc.documentId}:${doc.publishedAt ?? new Date().toISOString()}`,
    audiencia: { tipo: audienciaTipo, valores },
    programadaPara: n.programadaPara,
    recordatorioDiasAntes: fechaEvento ? n.recordatorioDiasAntes : undefined,
    fechaEvento,
  };
}

async function dispatchNotification(strapi: Core.Strapi, uid: string, documentId: string): Promise<void> {
  const apiUrl = strapi.config.get('notificaciones.apiUrl') as string | undefined;
  const secret = strapi.config.get('notificaciones.ingestSecret') as string | undefined;
  if (!apiUrl || !secret) return; // ya avisado al arrancar, ver register()

  const adapter = ADAPTERS[uid];
  if (!adapter) return;

  // El `result` que entrega `strapi.documents.use()` NO trae componentes
  // poblados por defecto (verificado empíricamente: `notificacion` llega
  // `undefined` sin este re-fetch) — se vuelve a pedir el documento
  // explícitamente con `populate` para no depender de qué decida poblar el
  // middleware por su cuenta.
  const doc = (await strapi.documents(uid as never).findOne({
    documentId,
    populate: ['notificacion', 'notificacion.sedes', 'notificacion.areas'],
  })) as PublishedDocument | null;
  if (!doc) return;

  const payload = adapter(doc);
  if (!payload) return; // enviar = false, o sin componente

  const response = await fetch(`${apiUrl}/notificaciones/ingesta`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-jdh-ingest-secret': secret },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`POST /notificaciones/ingesta -> ${response.status}: ${await response.text()}`);
  }
}

export function registerPublishHook(strapi: Core.Strapi): void {
  const apiUrl = strapi.config.get('notificaciones.apiUrl') as string | undefined;
  const secret = strapi.config.get('notificaciones.ingestSecret') as string | undefined;
  if (!apiUrl || !secret) {
    strapi.log.warn(
      'NOTIFICATIONS_API_URL / NOTIFICATIONS_INGEST_SECRET no configuradas — el envío de notificaciones al publicar queda desactivado.'
    );
    return;
  }

  strapi.documents.use(async (ctx, next) => {
    // Deja que la publicación (y su transacción) termine ANTES de intentar
    // la llamada de red — nunca mantener la transacción de Strapi abierta
    // esperando a la API de notificaciones.
    const result = await next();

    if (ctx.action !== 'publish' || !ADAPTERS[ctx.uid]) return result;

    const documentId = (result as { documentId?: string } | undefined)?.documentId;
    if (!documentId) return result;

    // Fire-and-forget: publicar contenido no puede depender de que el
    // servicio de notificaciones esté vivo. Nunca lanza.
    void dispatchNotification(strapi, ctx.uid, documentId).catch((error) => {
      strapi.log.error(`No se pudo despachar la notificación para ${ctx.uid}: ${String(error)}`);
    });

    return result;
  });
}
