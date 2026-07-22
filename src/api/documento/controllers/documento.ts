/**
 *  documento controller
 */

import { createReadStream, existsSync } from 'fs';
import path from 'path';

import { factories } from '@strapi/strapi';
import type { Core } from '@strapi/strapi';

/**
 * Forma mínima de una entrada de la Media Library que usa `download`.
 * `size` viene en KILOBYTES (no bytes) — no sirve para `Content-Length`.
 */
interface UploadedFile {
  name: string;
  ext: string | null;
  mime: string;
  url: string;
  size: number;
}

/**
 * El tipo de contexto que Strapi expone para una acción custom de controller
 * (`ControllerHandler<unknown>`) no declara `params` en su firma base — lo
 * puebla el router en runtime, pero la firma genérica no lo incluye, así que
 * una interfaz nominal que lo exija falla la comprobación de asignabilidad
 * contra el índice genérico de acciones. Se tipa como `any` y se valida el
 * shape puntualmente donde se usa, en vez de pelear contra ese tipo.
 */
type DownloadContext = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** ASCII de respaldo para `filename=` (el nombre real va en `filename*`). */
function asciiFallback(name: string): string {
  return name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
}

/** Garantiza que el nombre descargado conserve la extensión real del archivo. */
function buildDownloadName(title: string, file: UploadedFile): string {
  const ext = file.ext ?? path.extname(file.name);
  const base = (title || file.name).trim();
  return base.toLowerCase().endsWith(ext.toLowerCase()) ? base : `${base}${ext}`;
}

export default factories.createCoreController(
  'api::documento.documento',
  ({ strapi }: { strapi: Core.Strapi }) => ({
    /**
     * `GET /api/documentos/:documentId/download`
     *
     * Devuelve el binario del campo `file` forzando `Content-Disposition:
     * attachment` con el nombre real del documento. Existe porque el atributo
     * `download` de un `<a>` es IGNORADO por el navegador cuando el href es
     * cross-origin (Next en :3000, Strapi en :1337): sin esta cabecera el PDF
     * se abre en una pestaña en vez de descargarse.
     */
    async download(ctx: DownloadContext) {
      const { documentId } = ctx.params;
      if (!documentId) return ctx.badRequest('Falta `documentId`');

      // El Document Service devuelve el BORRADOR por defecto cuando Draft &
      // Publish está activo: `status: 'published'` es obligatorio aquí, si no
      // se filtraría un documento sin publicar.
      const doc = await strapi.documents('api::documento.documento').findOne({
        documentId,
        status: 'published',
        populate: { file: true },
      });

      if (!doc) return ctx.notFound('Documento no encontrado');

      const file = (doc as unknown as { file?: UploadedFile | null }).file;
      if (!file?.url) return ctx.notFound('El documento no tiene archivo adjunto');

      const downloadName = buildDownloadName(
        (doc as unknown as { title?: string }).title ?? file.name,
        file
      );

      // Provider remoto (S3/Cloudinary): la url ya es absoluta. No podemos
      // imponer Content-Disposition sin proxear, así que redirigimos y se
      // delega en la configuración de firma del provider.
      if (/^https?:\/\//i.test(file.url)) {
        return ctx.redirect(file.url);
      }

      // Provider local: `config/server.ts` no define `url:`, así que la media
      // llega como `/uploads/<hash><ext>` y el binario vive bajo `public/`
      // (volumen `strapi_uploads` montado en /opt/app/public/uploads).
      const publicDir = strapi.dirs?.static?.public ?? path.join(process.cwd(), 'public');
      const uploadsDir = path.join(publicDir, 'uploads');
      const filePath = path.normalize(path.join(publicDir, file.url));

      // Defensa contra path traversal si `url` llegara manipulada.
      if (!filePath.startsWith(uploadsDir)) {
        return ctx.badRequest('Ruta de archivo inválida');
      }

      if (!existsSync(filePath)) {
        strapi.log.error(
          `[documento.download] archivo ausente en disco: ${filePath} (documentId=${documentId})`
        );
        return ctx.notFound('El archivo no está disponible');
      }

      ctx.set('Content-Type', file.mime || 'application/octet-stream');
      ctx.set(
        'Content-Disposition',
        `attachment; filename="${asciiFallback(downloadName)}"; ` +
          `filename*=UTF-8''${encodeURIComponent(downloadName)}`
      );
      ctx.set('Cache-Control', 'private, max-age=0, must-revalidate');

      ctx.body = createReadStream(filePath);
    },
  })
);
