# Diseño: Content-types de Noticias para INTRANET-JDH-CMS

Fecha: 2026-07-21
Estado: Aprobado por usuario, pendiente de implementación

## Contexto

`INTRANET-JDH-CMS` es un Strapi 5 recién scaffoldeado que hoy trae la plantilla stock de blog sin modificar (`article`, `author`, `category`, `about`, `global` + componentes `shared.*`). El proyecto hermano `INTRANET-JDH-UI` (Next.js) tiene 7 módulos registrados (`noticias`, `documentos`, `directorio`, `eventos`, `solicitudes`, `marca`, `ayuda`), pero **solo `noticias` tiene un modelo de datos completamente especificado**, documentado en `INTRANET-JDH-UI/.claude/STRAPI.md`. Los otros 6 módulos son placeholders visuales sin `types.ts` ni `server/queries.ts` reales — quedan fuera de este trabajo.

Objetivo: reemplazar la plantilla stock por los content-types reales del dominio "noticias", de forma que cuando `INTRANET-JDH-UI/src/modules/noticias/server/queries.ts` se conecte a este CMS (vía `STRAPI_URL` + `STRAPI_API_TOKEN`, sin cambiar sus firmas), los datos ya encajen.

La configuración de roles/permisos de edición (quién puede crear/publicar noticias) queda explícitamente fuera de alcance — se aborda en un trabajo posterior.

## Content-types

Todos son Collection Types.

### `Zona` (catálogo fijo — 8 valores)

| Campo | Tipo | Notas |
|---|---|---|
| `code` | UID | valores: `nacional`, `medellin`, `bogota`, `armenia`, `bucaramanga`, `uraba`, `cartagena`, `barranquilla` |
| `label` | Text (short) | nombre visible |

### `Area` (catálogo de áreas publicadoras — actúa como "autor")

| Campo | Tipo | Notas |
|---|---|---|
| `name` | Text (short), requerido | ej. "Talento Humano", "Seguridad y Salud en el Trabajo" |
| `slug` | UID (target: `name`) | |

### `Categoria` (catálogo editorial)

| Campo | Tipo | Notas |
|---|---|---|
| `name` | Text (short), requerido | ej. "Operación", "Seguridad", "Bienestar" |
| `slug` | UID (target: `name`) | |

### `Tag` (catálogo de tags libres, reutilizable)

| Campo | Tipo | Notas |
|---|---|---|
| `name` | Text (short), requerido | |
| `slug` | UID (target: `name`) | |

### `Noticia` (content-type principal)

Draft & Publish: **habilitado**.

| Campo | Tipo | Notas |
|---|---|---|
| `title` | Text (short), requerido | |
| `slug` | UID (target: `title`) | |
| `excerpt` | Text (long), máx. 280 | |
| `body` | **Blocks** (rich text nativo de Strapi 5) | cubre párrafo/encabezado/cita/lista sin componentes custom |
| `tipo` | Enumeration: `noticia` \| `comunicado` | default `noticia` |
| `area` | Relación many-to-one → `Area` | el "autor" de la noticia |
| `categoria` | Relación many-to-one → `Categoria` | |
| `zona` | Relación many-to-one → `Zona` | |
| `tags` | Relación many-to-many → `Tag` | |
| `coverImage` | Media (single image) | |
| `mandatory` | Boolean, default `false` | dispara confirmación de lectura obligatoria en el UI |
| `pinned` | Boolean, default `false` | destacar/fijar en el listado |
| `readingTimeMin` | Number (integer), opcional | editor puede dejarlo vacío; el UI puede calcularlo |

No se usan dynamiczones ni componentes compartidos (`shared.*`) — el campo Blocks nativo reemplaza esa necesidad.

### Nota de alineación con `STRAPI.md` (repo UI)

El doc maestro del UI documenta `author` como Text o "relación a un content-type Autor si se necesita perfil completo", y `category` como Text "candidato a Enumeration si la taxonomía se cierra". Esta implementación resuelve ambos casos hacia relaciones (`area`, `categoria`) sin cambiar el nombre conceptual del campo del lado del contrato — el adaptador en `server/queries.ts` del UI deberá leer `.area.name` / `.categoria.name` en vez de un string plano, y `.tags[].name` en vez de un array de strings.

## Limpieza del stock

Eliminar por completo:
- `src/api/article/`, `src/api/author/`, `src/api/category/`, `src/api/about/`, `src/api/global/`
- `src/components/shared/*.json` (media, quote, rich-text, seo, slider)
- `data/data.json`
- Todas las imágenes demo en `data/uploads/` (café, pizza, avatares stock, etc.)

## Seed de datos

Reescribir `scripts/seed.js` (mismo mecanismo existente: flag `initHasRun` en el store de Strapi vía `strapi.store(...)`, invocado con `pnpm run seed:example`) para:

1. Sembrar las 8 `Zona`.
2. Sembrar `Area`, `Categoria` y `Tag` derivados de los valores presentes en las 18 entradas de `INTRANET-JDH-UI/src/modules/noticias/mock/noticias.mock.ts`.
3. Migrar esas 18 noticias a entradas reales de `Noticia`, publicadas (`publishedAt` seteado al crear), con relaciones resueltas y una imagen de portada placeholder genérica (el mock usa SVG data-uri, no archivos reales — se sube 1-2 imágenes propias en vez de reusar las del stock, que se eliminan).
4. Habilitar en el rol **Public** (`plugin::users-permissions`) los permisos `find`/`findOne` sobre `Noticia`, `Zona`, `Area`, `Categoria`, `Tag`.

## Fuera de alcance (explícito)

- Roles y permisos de edición/creación (quién puede escribir contenido) — se define en trabajo futuro.
- Los 6 módulos restantes del UI (`documentos`, `directorio`, `eventos`, `solicitudes`, `marca`, `ayuda`) — sin modelo de datos especificado todavía en el UI, no se modelan aquí.
- Conexión real desde `INTRANET-JDH-UI` (variables `STRAPI_URL`/`STRAPI_API_TOKEN`, reescritura de `server/queries.ts`) — es trabajo del repo UI, no de este.

## Verificación esperada

- `pnpm run develop` levanta el admin sin errores con los 5 content-types nuevos y ninguno de los stock.
- `pnpm run seed:example` corre una vez, crea 8 Zonas + catálogos + 18 Noticias publicadas, y no re-importa en una segunda corrida.
- El rol Public puede hacer `GET /api/noticias?populate=*` y `GET /api/zonas` sin autenticación.
