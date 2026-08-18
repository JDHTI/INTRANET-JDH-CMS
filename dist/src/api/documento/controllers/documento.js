"use strict";
/**
 *  documento controller
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = __importDefault(require("path"));
const strapi_1 = require("@strapi/strapi");
/** ASCII de respaldo para `filename=` (el nombre real va en `filename*`). */
function asciiFallback(name) {
    return name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
}
/** Garantiza que el nombre descargado conserve la extensión real del archivo. */
function buildDownloadName(title, file) {
    var _a;
    const ext = (_a = file.ext) !== null && _a !== void 0 ? _a : path_1.default.extname(file.name);
    const base = (title || file.name).trim();
    return base.toLowerCase().endsWith(ext.toLowerCase()) ? base : `${base}${ext}`;
}
exports.default = strapi_1.factories.createCoreController('api::documento.documento', ({ strapi }) => ({
    /**
     * `GET /api/documentos/:documentId/download`
     *
     * Devuelve el binario del campo `file` forzando `Content-Disposition:
     * attachment` con el nombre real del documento. Existe porque el atributo
     * `download` de un `<a>` es IGNORADO por el navegador cuando el href es
     * cross-origin (Next en :3000, Strapi en :1337): sin esta cabecera el PDF
     * se abre en una pestaña en vez de descargarse.
     */
    async download(ctx) {
        var _a, _b, _c, _d;
        const { documentId } = ctx.params;
        if (!documentId)
            return ctx.badRequest('Falta `documentId`');
        // El Document Service devuelve el BORRADOR por defecto cuando Draft &
        // Publish está activo: `status: 'published'` es obligatorio aquí, si no
        // se filtraría un documento sin publicar.
        const doc = await strapi.documents('api::documento.documento').findOne({
            documentId,
            status: 'published',
            populate: { file: true },
        });
        if (!doc)
            return ctx.notFound('Documento no encontrado');
        const file = doc.file;
        if (!(file === null || file === void 0 ? void 0 : file.url))
            return ctx.notFound('El documento no tiene archivo adjunto');
        const downloadName = buildDownloadName((_a = doc.title) !== null && _a !== void 0 ? _a : file.name, file);
        // Provider remoto (S3/Cloudinary): la url ya es absoluta. No podemos
        // imponer Content-Disposition sin proxear, así que redirigimos y se
        // delega en la configuración de firma del provider.
        if (/^https?:\/\//i.test(file.url)) {
            return ctx.redirect(file.url);
        }
        // Provider local: `config/server.ts` no define `url:`, así que la media
        // llega como `/uploads/<hash><ext>` y el binario vive bajo `public/`
        // (volumen `strapi_uploads` montado en /opt/app/public/uploads).
        const publicDir = (_d = (_c = (_b = strapi.dirs) === null || _b === void 0 ? void 0 : _b.static) === null || _c === void 0 ? void 0 : _c.public) !== null && _d !== void 0 ? _d : path_1.default.join(process.cwd(), 'public');
        const uploadsDir = path_1.default.join(publicDir, 'uploads');
        const filePath = path_1.default.normalize(path_1.default.join(publicDir, file.url));
        // Defensa contra path traversal si `url` llegara manipulada.
        if (!filePath.startsWith(uploadsDir)) {
            return ctx.badRequest('Ruta de archivo inválida');
        }
        if (!(0, fs_1.existsSync)(filePath)) {
            strapi.log.error(`[documento.download] archivo ausente en disco: ${filePath} (documentId=${documentId})`);
            return ctx.notFound('El archivo no está disponible');
        }
        ctx.set('Content-Type', file.mime || 'application/octet-stream');
        ctx.set('Content-Disposition', `attachment; filename="${asciiFallback(downloadName)}"; ` +
            `filename*=UTF-8''${encodeURIComponent(downloadName)}`);
        ctx.set('Cache-Control', 'private, max-age=0, must-revalidate');
        ctx.body = (0, fs_1.createReadStream)(filePath);
    },
}));
