import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';

/**
 * Reglas del campo `presentacion` de `documento` (SIG):
 *
 * - `descarga` (el default) exige `file`: es lo único que la UI ofrece para
 *   ese documento. `pagina` puede no tener archivo (el texto va en
 *   `contenido`).
 * - Las filas creadas antes de que existieran `presentacion` y `obligatorio`
 *   quedan con NULL en la base: el `default` del schema solo se aplica al
 *   crear. `backfillDocumentoDefaults` las completa en cada arranque.
 *
 * `file` no puede ser `required` en el schema (un `pagina` no lo necesita) y
 * el validador del schema no expresa "requerido si otro campo vale X", por
 * eso esto vive en un middleware del Document Service y no en schema.json.
 */

const UID = 'api::documento.documento';

const MENSAJE_SIN_ARCHIVO =
  'Un documento con presentación «descarga» necesita un archivo adjunto. ' +
  'Adjunta el archivo o cambia la presentación a «pagina».';

interface DocumentoActual {
  presentacion?: string | null;
  file?: unknown;
}

/** `file` puede llegar como id, como objeto de la Media Library o como `{ set: [...] }`. */
function tieneArchivo(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object' && 'set' in (value as Record<string, unknown>)) {
    return tieneArchivo((value as { set: unknown }).set);
  }
  return true;
}

function exigirArchivo(presentacion: unknown, file: unknown): void {
  if ((presentacion ?? 'descarga') === 'descarga' && !tieneArchivo(file)) {
    throw new errors.ValidationError(MENSAJE_SIN_ARCHIVO);
  }
}

async function borrador(strapi: Core.Strapi, documentId: string): Promise<DocumentoActual | null> {
  return (await strapi.documents(UID).findOne({
    documentId,
    status: 'draft',
    populate: { file: true },
  })) as DocumentoActual | null;
}

export function registerPresentacionRules(strapi: Core.Strapi): void {
  strapi.documents.use(async (ctx, next) => {
    if (ctx.uid !== UID) return next();

    const params = ctx.params as {
      documentId?: string;
      status?: string;
      data?: Record<string, unknown>;
    };

    // Los borradores pueden quedar incompletos (igual que los `required` de
    // Strapi, que solo se validan al publicar): la regla se aplica solo a lo
    // que va a quedar publicado.
    if (ctx.action === 'publish' && params.documentId) {
      const actual = await borrador(strapi, params.documentId);
      if (actual) exigirArchivo(actual.presentacion, actual.file);
    } else if (
      (ctx.action === 'create' || ctx.action === 'update') &&
      params.status === 'published'
    ) {
      const data = params.data ?? {};
      let { presentacion, file } = data;
      if (ctx.action === 'update' && params.documentId && (!('presentacion' in data) || !('file' in data))) {
        const actual = await borrador(strapi, params.documentId);
        if (!('presentacion' in data)) presentacion = actual?.presentacion;
        if (!('file' in data)) file = actual?.file;
      }
      exigirArchivo(presentacion, file);
    }

    return next();
  });
}

/** Idempotente: solo toca filas con NULL en los campos nuevos. */
export async function backfillDocumentoDefaults(strapi: Core.Strapi): Promise<void> {
  const query = strapi.db.query(UID);
  await query.updateMany({
    where: { presentacion: { $null: true } },
    data: { presentacion: 'descarga' },
  });
  await query.updateMany({
    where: { obligatorio: { $null: true } },
    data: { obligatorio: false },
  });
}
