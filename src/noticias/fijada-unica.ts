import type { Core } from '@strapi/strapi';

/**
 * Solo puede haber una noticia fijada (`pinned`): la home de la intranet
 * muestra una sola noticia destacada.
 *
 * Cuando una noticia queda PUBLICADA con `pinned: true`, todas las demás se
 * desfijan. El aviso previo al editor ("ya hay otra fijada, ¿la reemplazas?")
 * vive en el admin (`src/admin/noticia-fijada.tsx`); esto es la garantía del
 * lado del servidor, que también cubre la publicación por API, la publicación
 * masiva y el atajo de teclado del admin, que no pasan por ese modal.
 *
 * Por qué después de `next()` y mirando la fila publicada: en Strapi 5 el
 * borrador y la versión publicada son filas distintas, y `create`/`update`
 * con `status: 'published'` también publican. Revisar la fila publicada tras
 * la acción cubre todos los caminos sin depender de cuál fue.
 *
 * Por qué `db.query().updateMany` y no `documents().update()`: desfijar la otra
 * noticia no debe publicar cambios pendientes de su borrador. Se desfijan
 * ambas filas (borrador y publicada) para que la otra no vuelva a quedar
 * fijada al republicarla. No dispara webhooks de esas entradas, pero el
 * `entry.publish` de la que se acaba de fijar ya revalida la home.
 */

const UID = 'api::noticia.noticia';
const ACCIONES = new Set(['create', 'update', 'publish']);

export function registerNoticiaFijadaUnica(strapi: Core.Strapi): void {
  strapi.documents.use(async (ctx, next) => {
    const result = await next();
    if (ctx.uid !== UID || !ACCIONES.has(ctx.action)) return result;

    const documentId =
      (ctx.params as { documentId?: string }).documentId ??
      (result as { documentId?: string } | undefined)?.documentId;
    if (!documentId) return result;

    const publicadaFijada = await strapi.db.query(UID).findOne({
      select: ['id'],
      where: { documentId, pinned: true, publishedAt: { $notNull: true } },
    });
    if (!publicadaFijada) return result;

    const { count } = await strapi.db.query(UID).updateMany({
      where: { pinned: true, documentId: { $ne: documentId } },
      data: { pinned: false },
    });
    if (count > 0) {
      strapi.log.info(`[noticia fijada] ${documentId} quedó como única fijada; se desfijaron ${count} fila(s) de otras noticias.`);
    }

    return result;
  });
}
