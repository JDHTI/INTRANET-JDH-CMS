# Noticias Content-Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stock Strapi "blog" template in `INTRANET-JDH-CMS` with the real `Noticia` domain (5 content-types: `Zona`, `Area`, `Categoria`, `Tag`, `Noticia`), seed it with the 18 real news items already mocked in the sibling `INTRANET-JDH-UI` repo, and expose public read access — so the UI's `server/queries.ts` can later point at this CMS with zero contract changes.

**Architecture:** Strapi 5 factory-pattern content-types (`content-types/<name>/schema.json` + `controllers/<name>.ts` + `routes/<name>.ts` + `services/<name>.ts`, all thin `factories.createCore*` wrappers — the established convention in this repo). Four small catalog collection types (`Zona`, `Area`, `Categoria`, `Tag`) feed relations into the one content-bearing collection type (`Noticia`), which uses Strapi 5's native `blocks` field for rich text instead of the stock dynamiczone-of-components pattern. A single JSON data file plus a rewritten `scripts/seed.js` (same `initHasRun` plugin-store guard already used in this repo) creates the catalog entries and the 18 published `Noticia` entries, and grants the `Public` role `find`/`findOne` on all five content-types.

**Tech Stack:** Strapi 5.50.2, TypeScript (config/src only — `src/admin/` and `src/plugins/` are excluded from the server TS project per `tsconfig.json`), pnpm, SQLite for local verification (the committed `.env` points `DATABASE_CLIENT` at `postgres`/Docker — verification steps override this per-process without touching `.env`).

## Global Constraints

- Package manager is **pnpm** — every command in this plan uses `pnpm`, never `npm`/`yarn` (per `.claude/CLAUDE.md`).
- Content-types follow the factory pattern (`factories.createCoreController/Router/Service`) — no custom controller logic needed for this plan.
- No test suite exists in this repo (confirmed in `.claude/CLAUDE.md`) — verification is JSON/syntax validation plus an actual Strapi boot (and, for the seed task, an actual seeded REST read), not unit tests.
- `.env` must **not** be modified — it's already configured for the Docker/Postgres compose setup. All local verification uses **process-level env var overrides** (`$env:DATABASE_CLIENT = "sqlite"` etc. in the same PowerShell invocation), never edits to the committed file.
- Every task ends with a `git commit` (repo is `INTRANET-JDH-CMS`, already a clean git working tree at plan time).
- Spec source of truth: `docs/superpowers/specs/2026-07-21-noticias-content-types-design.md` in this same repo.

---

### Task 1: Remove the stock blog template

**Files:**
- Delete: `src/api/article/` (entire folder)
- Delete: `src/api/author/` (entire folder)
- Delete: `src/api/category/` (entire folder)
- Delete: `src/api/about/` (entire folder)
- Delete: `src/api/global/` (entire folder)
- Delete: `src/components/shared/media.json`
- Delete: `src/components/shared/quote.json`
- Delete: `src/components/shared/rich-text.json`
- Delete: `src/components/shared/seo.json`
- Delete: `src/components/shared/slider.json`
- Delete: `data/data.json`
- Delete: `data/uploads/a-bug-is-becoming-a-meme-on-the-internet.jpg`
- Delete: `data/uploads/beautiful-picture.jpg`
- Delete: `data/uploads/coffee-art.jpg`
- Delete: `data/uploads/coffee-beans.jpg`
- Delete: `data/uploads/coffee-shadow.jpg`
- Delete: `data/uploads/daviddoe@strapi.io.jpg`
- Delete: `data/uploads/default-image.png`
- Delete: `data/uploads/favicon.png`
- Delete: `data/uploads/sarahbaker@strapi.io.jpg`
- Delete: `data/uploads/the-internet-s-own-boy.jpg`
- Delete: `data/uploads/this-shrimp-is-awesome.jpg`
- Delete: `data/uploads/we-love-pizza.jpg`
- Delete: `data/uploads/what-s-inside-a-black-hole.jpg`

None of these are consumed by anything outside themselves: `scripts/seed.js` (the only reader of `data/data.json` and `data/uploads/*`) gets fully rewritten in Task 6, so deleting first and rewriting later is safe — there is no intermediate state where `pnpm run develop` needs these files.

- [ ] **Step 1: Delete the stock API content-types**

```powershell
Set-Location "C:\Users\daniel.osorio\Desktop\INTRANET-JDH\INTRANET-JDH-CMS"
Remove-Item -Recurse -Force "src\api\article","src\api\author","src\api\category","src\api\about","src\api\global"
```

- [ ] **Step 2: Delete the stock shared components**

```powershell
Remove-Item -Recurse -Force "src\components\shared"
```

- [ ] **Step 3: Delete the stock seed data and demo uploads**

```powershell
Remove-Item -Force "data\data.json"
Remove-Item -Recurse -Force "data\uploads"
New-Item -ItemType Directory -Path "data\uploads" | Out-Null
```

(Recreating an empty `data\uploads\` because Task 4 writes a new placeholder file into it, and because `data/uploads/` may be expected to exist as a directory by the upload provider's local disk config.)

- [ ] **Step 4: Verify nothing stock remains**

```powershell
Test-Path "src\api\article"    # expect: False
Test-Path "src\components\shared"  # expect: False
Test-Path "data\data.json"     # expect: False
Get-ChildItem "data\uploads"   # expect: empty listing
```

- [ ] **Step 5: Commit**

```powershell
git add -A
git commit -m "chore: remove stock Strapi blog template and demo data"
```

---

### Task 2: Create the catalog content-types (Zona, Area, Categoria, Tag)

**Files:**
- Create: `src/api/zona/content-types/zona/schema.json`
- Create: `src/api/zona/controllers/zona.ts`
- Create: `src/api/zona/routes/zona.ts`
- Create: `src/api/zona/services/zona.ts`
- Create: `src/api/area/content-types/area/schema.json`
- Create: `src/api/area/controllers/area.ts`
- Create: `src/api/area/routes/area.ts`
- Create: `src/api/area/services/area.ts`
- Create: `src/api/categoria/content-types/categoria/schema.json`
- Create: `src/api/categoria/controllers/categoria.ts`
- Create: `src/api/categoria/routes/categoria.ts`
- Create: `src/api/categoria/services/categoria.ts`
- Create: `src/api/tag/content-types/tag/schema.json`
- Create: `src/api/tag/controllers/tag.ts`
- Create: `src/api/tag/routes/tag.ts`
- Create: `src/api/tag/services/tag.ts`

**Interfaces:**
- Produces: content-type UIDs `api::zona.zona`, `api::area.area`, `api::categoria.categoria`, `api::tag.tag`, each with a `noticias` inverse relation field that Task 3's `Noticia` schema targets via `inversedBy`/`mappedBy`. These four schemas reference `api::noticia.noticia` in their own `noticias` relation attribute — that target doesn't exist until Task 3, so **do not boot Strapi at the end of this task**; the first valid boot happens at the end of Task 3.

These four content-types are structurally identical (a catalog: one text field, one UID slug, one inverse relation to `Noticia`) except `Zona`, whose identifying field is a manually-authored `code` (not auto-slugged from a `name`, since the 8 values are fixed and don't come from free text).

- [ ] **Step 1: Create the `Zona` schema**

`src/api/zona/content-types/zona/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "zonas",
  "info": {
    "singularName": "zona",
    "pluralName": "zonas",
    "displayName": "Zona",
    "description": "Catálogo fijo de zonas/sedes de JDH"
  },
  "options": {
    "draftAndPublish": false
  },
  "pluginOptions": {},
  "attributes": {
    "code": {
      "type": "uid",
      "required": true
    },
    "label": {
      "type": "string",
      "required": true
    },
    "noticias": {
      "type": "relation",
      "relation": "oneToMany",
      "target": "api::noticia.noticia",
      "mappedBy": "zona"
    }
  }
}
```

- [ ] **Step 2: Create the `Zona` controller, route, service**

`src/api/zona/controllers/zona.ts`:

```ts
/**
 *  zona controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::zona.zona');
```

`src/api/zona/routes/zona.ts`:

```ts
/**
 * zona router.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::zona.zona');
```

`src/api/zona/services/zona.ts`:

```ts
/**
 * zona service.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::zona.zona');
```

- [ ] **Step 3: Create the `Area` schema**

`src/api/area/content-types/area/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "areas",
  "info": {
    "singularName": "area",
    "pluralName": "areas",
    "displayName": "Area",
    "description": "Catálogo de áreas que publican contenido (actúan como autor de la noticia)"
  },
  "options": {
    "draftAndPublish": false
  },
  "pluginOptions": {},
  "attributes": {
    "name": {
      "type": "string",
      "required": true
    },
    "slug": {
      "type": "uid",
      "targetField": "name"
    },
    "noticias": {
      "type": "relation",
      "relation": "oneToMany",
      "target": "api::noticia.noticia",
      "mappedBy": "area"
    }
  }
}
```

- [ ] **Step 4: Create the `Area` controller, route, service**

`src/api/area/controllers/area.ts`:

```ts
/**
 *  area controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::area.area');
```

`src/api/area/routes/area.ts`:

```ts
/**
 * area router.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::area.area');
```

`src/api/area/services/area.ts`:

```ts
/**
 * area service.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::area.area');
```

- [ ] **Step 5: Create the `Categoria` schema**

`src/api/categoria/content-types/categoria/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "categorias",
  "info": {
    "singularName": "categoria",
    "pluralName": "categorias",
    "displayName": "Categoria",
    "description": "Catálogo de categorías editoriales de noticias/comunicados"
  },
  "options": {
    "draftAndPublish": false
  },
  "pluginOptions": {},
  "attributes": {
    "name": {
      "type": "string",
      "required": true
    },
    "slug": {
      "type": "uid",
      "targetField": "name"
    },
    "noticias": {
      "type": "relation",
      "relation": "oneToMany",
      "target": "api::noticia.noticia",
      "mappedBy": "categoria"
    }
  }
}
```

- [ ] **Step 6: Create the `Categoria` controller, route, service**

`src/api/categoria/controllers/categoria.ts`:

```ts
/**
 *  categoria controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::categoria.categoria');
```

`src/api/categoria/routes/categoria.ts`:

```ts
/**
 * categoria router.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::categoria.categoria');
```

`src/api/categoria/services/categoria.ts`:

```ts
/**
 * categoria service.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::categoria.categoria');
```

- [ ] **Step 7: Create the `Tag` schema**

`src/api/tag/content-types/tag/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "tags",
  "info": {
    "singularName": "tag",
    "pluralName": "tags",
    "displayName": "Tag",
    "description": "Catálogo de tags libres reutilizables entre noticias"
  },
  "options": {
    "draftAndPublish": false
  },
  "pluginOptions": {},
  "attributes": {
    "name": {
      "type": "string",
      "required": true
    },
    "slug": {
      "type": "uid",
      "targetField": "name"
    },
    "noticias": {
      "type": "relation",
      "relation": "manyToMany",
      "target": "api::noticia.noticia",
      "mappedBy": "tags"
    }
  }
}
```

- [ ] **Step 8: Create the `Tag` controller, route, service**

`src/api/tag/controllers/tag.ts`:

```ts
/**
 *  tag controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::tag.tag');
```

`src/api/tag/routes/tag.ts`:

```ts
/**
 * tag router.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::tag.tag');
```

`src/api/tag/services/tag.ts`:

```ts
/**
 * tag service.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::tag.tag');
```

- [ ] **Step 9: Validate all four schema.json files parse as valid JSON**

```powershell
node -e "['zona','area','categoria','tag'].forEach(n => { JSON.parse(require('fs').readFileSync(`src/api/${n}/content-types/${n}/schema.json`, 'utf8')); console.log(n, 'OK'); })"
```

Expected output: four lines, `zona OK`, `area OK`, `categoria OK`, `tag OK` — no thrown `SyntaxError`.

- [ ] **Step 10: Commit**

```powershell
git add -A
git commit -m "feat: add Zona, Area, Categoria, Tag catalog content-types"
```

---

### Task 3: Create the Noticia content-type and verify Strapi boots

**Files:**
- Create: `src/api/noticia/content-types/noticia/schema.json`
- Create: `src/api/noticia/controllers/noticia.ts`
- Create: `src/api/noticia/routes/noticia.ts`
- Create: `src/api/noticia/services/noticia.ts`

**Interfaces:**
- Consumes: `api::zona.zona`, `api::area.area`, `api::categoria.categoria`, `api::tag.tag` (from Task 2) as relation targets.
- Produces: content-type UID `api::noticia.noticia` with attributes `title`, `slug`, `excerpt`, `body` (Strapi `blocks` field), `tipo` (enum `noticia`/`comunicado`), `area`, `categoria`, `zona` (each many-to-one), `tags` (many-to-many), `coverImage` (single image media), `mandatory` (boolean), `pinned` (boolean), `readingTimeMin` (integer). Task 5's seed data and Task 6's seed script both write to these exact attribute names.

- [ ] **Step 1: Create the `Noticia` schema**

`src/api/noticia/content-types/noticia/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "noticias",
  "info": {
    "singularName": "noticia",
    "pluralName": "noticias",
    "displayName": "Noticia",
    "description": "Noticias y comunicados corporativos de la intranet"
  },
  "options": {
    "draftAndPublish": true
  },
  "pluginOptions": {},
  "attributes": {
    "title": {
      "type": "string",
      "required": true
    },
    "slug": {
      "type": "uid",
      "targetField": "title"
    },
    "excerpt": {
      "type": "text",
      "maxLength": 280
    },
    "body": {
      "type": "blocks"
    },
    "tipo": {
      "type": "enumeration",
      "enum": ["noticia", "comunicado"],
      "default": "noticia",
      "required": true
    },
    "area": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "api::area.area",
      "inversedBy": "noticias"
    },
    "categoria": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "api::categoria.categoria",
      "inversedBy": "noticias"
    },
    "zona": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "api::zona.zona",
      "inversedBy": "noticias"
    },
    "tags": {
      "type": "relation",
      "relation": "manyToMany",
      "target": "api::tag.tag",
      "inversedBy": "noticias"
    },
    "coverImage": {
      "type": "media",
      "multiple": false,
      "required": false,
      "allowedTypes": ["images"]
    },
    "mandatory": {
      "type": "boolean",
      "default": false
    },
    "pinned": {
      "type": "boolean",
      "default": false
    },
    "readingTimeMin": {
      "type": "integer"
    }
  }
}
```

- [ ] **Step 2: Create the `Noticia` controller, route, service**

`src/api/noticia/controllers/noticia.ts`:

```ts
/**
 *  noticia controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::noticia.noticia');
```

`src/api/noticia/routes/noticia.ts`:

```ts
/**
 * noticia router.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::noticia.noticia');
```

`src/api/noticia/services/noticia.ts`:

```ts
/**
 * noticia service.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreService('api::noticia.noticia');
```

- [ ] **Step 3: Validate the schema.json parses as valid JSON**

```powershell
node -e "JSON.parse(require('fs').readFileSync('src/api/noticia/content-types/noticia/schema.json', 'utf8')); console.log('noticia OK')"
```

Expected output: `noticia OK`.

- [ ] **Step 4: Boot Strapi against a throwaway local SQLite database to verify the full schema graph is valid**

This is the first point where all 5 content-types exist together, so it's the first point a real boot can validate the relation graph (wrong `target`, wrong `mappedBy`/`inversedBy` pairing, etc. only surface at boot, not from JSON.parse). The committed `.env` targets Docker Postgres — override to SQLite for this process only, without editing `.env`:

```powershell
Set-Location "C:\Users\daniel.osorio\Desktop\INTRANET-JDH\INTRANET-JDH-CMS"
$env:DATABASE_CLIENT = "sqlite"
$env:DATABASE_FILENAME = ".tmp/verify-boot.db"
if (Test-Path ".tmp") { Remove-Item -Recurse -Force ".tmp" }
Remove-Item -Force -ErrorAction SilentlyContinue "boot-log.txt","boot-log-err.txt"
$proc = Start-Process -FilePath "pnpm" -ArgumentList "run","develop" -RedirectStandardOutput "boot-log.txt" -RedirectStandardError "boot-log-err.txt" -PassThru -NoNewWindow
$deadline = (Get-Date).AddSeconds(150)
$ready = $false
$failed = $false
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 5
  $log = (Get-Content "boot-log.txt","boot-log-err.txt" -Raw -ErrorAction SilentlyContinue) -join "`n"
  if ($log -match "1337") { $ready = $true; break }
  if ($log -match "(?i)error") { $failed = $true; break }
}
Get-Content "boot-log.txt","boot-log-err.txt" -ErrorAction SilentlyContinue
Write-Output "ready=$ready failed=$failed"
Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 1337 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
```

Expected: `ready=True failed=False`, and the printed log contains a line referencing port `1337` (Strapi's HTTP server bound successfully) with no exception stack trace above it. If `failed=True`, the log will show the actual schema error (e.g. a typo in a `target`/`mappedBy` string in one of the 5 schema.json files from this task or Task 2) — fix it and re-run this step before moving on.

- [ ] **Step 5: Clean up the throwaway database and log files**

```powershell
Remove-Item -Recurse -Force ".tmp" -ErrorAction SilentlyContinue
Remove-Item -Force -ErrorAction SilentlyContinue "boot-log.txt","boot-log-err.txt"
```

- [ ] **Step 6: Commit**

```powershell
git add -A
git commit -m "feat: add Noticia content-type"
```

---

### Task 4: Generate the placeholder cover image

**Files:**
- Create: `data/uploads/noticia-placeholder.jpg`

**Interfaces:**
- Produces: a real JPEG file on disk that Task 6's seed script uploads once and attaches to all 18 seeded `Noticia` entries as `coverImage`. Using a real raster image (not the UI mock's inline SVG data-URI placeholder) avoids any ambiguity with the CMS's upload MIME allowlist (`config/plugins.ts` restricts uploads to `image/*` and a short allowlist of document types) and mirrors how the (now-deleted) stock template shipped real `.jpg` files for its own demo covers/avatars.

- [ ] **Step 1: Generate a flat-color placeholder JPEG via .NET (available in Windows PowerShell 5.1)**

```powershell
Set-Location "C:\Users\daniel.osorio\Desktop\INTRANET-JDH\INTRANET-JDH-CMS"
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap(1200, 630)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::FromArgb(217, 217, 217))
$bmp.Save("data\uploads\noticia-placeholder.jpg", [System.Drawing.Imaging.ImageFormat]::Jpeg)
$g.Dispose()
$bmp.Dispose()
```

- [ ] **Step 2: Verify the file exists and is a non-trivial size**

```powershell
(Get-Item "data\uploads\noticia-placeholder.jpg").Length
```

Expected: a positive byte count (a flat 1200×630 JPEG should be roughly 5–20 KB — not 0).

- [ ] **Step 3: Commit**

```powershell
git add -A
git commit -m "chore: add placeholder cover image for seeded noticias"
```

---

### Task 5: Write the seed data file

**Files:**
- Create: `data/noticias-seed.json`

**Interfaces:**
- Produces: a JSON file with two top-level arrays, `zonas` (8 objects: `{ code, label }`) and `noticias` (18 objects: `{ title, slug, excerpt, body, publishedAt, area, categoria, zona, tags, pinned, tipo, mandatory, readingTimeMin }`). `body` is an array of simple block objects (`{ "type": "paragraph"|"heading"|"quote", "text": string }` or `{ "type": "list", "items": string[] }`) — the same shape as `ArticleBlock` in `INTRANET-JDH-UI/src/modules/noticias/types.ts`. Task 6's `scripts/seed.js` reads this file and converts `body` into Strapi's native `blocks` field format; it also derives the `Area`/`Categoria`/`Tag` catalog entries from the unique `area`/`categoria`/`tags` values across the 18 `noticias` entries, and resolves `zona` by matching `code` against the `zonas` array.

Content transcribed 1:1 from `INTRANET-JDH-UI/src/modules/noticias/mock/noticias.mock.ts` (the reference dataset for this module) and zona labels from `INTRANET-JDH-UI/src/modules/noticias/noticias.config.ts`.

- [ ] **Step 1: Create the seed data file**

`data/noticias-seed.json`:

```json
{
  "zonas": [
    { "code": "nacional", "label": "Nacional" },
    { "code": "medellin", "label": "Medellín" },
    { "code": "bogota", "label": "Bogotá" },
    { "code": "armenia", "label": "Armenia" },
    { "code": "bucaramanga", "label": "Bucaramanga" },
    { "code": "uraba", "label": "Urabá" },
    { "code": "cartagena", "label": "Cartagena" },
    { "code": "barranquilla", "label": "Barranquilla" }
  ],
  "noticias": [
    {
      "title": "Nueva Política de Seguridad de la Información v2.4",
      "slug": "nueva-politica-seguridad-informacion-v24",
      "excerpt": "Entra en vigencia el 1 de agosto. Revisa los cambios en manejo de accesos y confirma tu lectura antes del cierre de julio.",
      "body": [
        { "type": "paragraph", "text": "A partir del 1 de agosto entra en vigencia la versión 2.4 de la Política de Seguridad de la Información, que actualiza el manejo de accesos, credenciales y dispositivos personales conectados a la red corporativa." },
        { "type": "heading", "text": "¿Qué cambia?" },
        { "type": "paragraph", "text": "Se incorporan tres ajustes principales, alineados con las recomendaciones de la auditoría de seguridad del segundo trimestre." },
        { "type": "list", "items": ["Doble factor de autenticación obligatorio para todos los sistemas corporativos.", "Renovación de contraseñas cada 90 días en lugar de 180.", "Registro formal de dispositivos personales antes de conectarse a la red Wi-Fi interna."] },
        { "type": "quote", "text": "La seguridad de la información es responsabilidad de cada persona en JDH, no solo del equipo de TI." },
        { "type": "heading", "text": "¿Qué debes hacer?" },
        { "type": "paragraph", "text": "Lee el documento completo, activa el doble factor desde el portal de identidad antes del 31 de julio y confirma tu lectura al final de esta página. Si tienes dudas, contacta a Mesa de ayuda TI o a Seguridad de la Información." }
      ],
      "publishedAt": "2026-07-16T09:00:00.000Z",
      "area": "Seguridad de la Información",
      "pinned": true,
      "tipo": "comunicado",
      "zona": "nacional",
      "categoria": "Seguridad",
      "readingTimeMin": 4,
      "tags": ["Seguridad", "Políticas", "Corporativo"],
      "mandatory": true
    },
    {
      "title": "Programa de bienestar 2026: inscripciones abiertas",
      "slug": "programa-bienestar-2026-inscripciones",
      "excerpt": "Actividades para ti y tu familia en las siete sedes.",
      "body": [
        { "type": "paragraph", "text": "Abrimos las inscripciones al programa de bienestar 2026, con actividades deportivas, culturales y familiares en las siete sedes de JDH." },
        { "type": "paragraph", "text": "Los cupos son limitados por sede y se asignan por orden de inscripción a través del portal de Talento Humano." }
      ],
      "publishedAt": "2026-07-09T09:00:00.000Z",
      "area": "Talento Humano",
      "pinned": false,
      "tipo": "noticia",
      "zona": "nacional",
      "categoria": "Bienestar",
      "readingTimeMin": 1,
      "tags": ["Bienestar", "Familia"],
      "mandatory": false
    },
    {
      "title": "Actualización del reglamento interno de trabajo",
      "slug": "actualizacion-reglamento-interno-trabajo",
      "excerpt": "Se ajustan los capítulos de jornada laboral y permisos. Vigente desde el 1 de septiembre.",
      "body": [
        { "type": "paragraph", "text": "El reglamento interno de trabajo se actualiza en sus capítulos de jornada laboral y permisos, incorporando los ajustes normativos del último semestre." },
        { "type": "paragraph", "text": "El documento completo está disponible en la biblioteca de Documentos y políticas." }
      ],
      "publishedAt": "2026-07-15T09:00:00.000Z",
      "area": "Gestión Humana",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "nacional",
      "categoria": "Políticas",
      "readingTimeMin": 3,
      "tags": ["Políticas", "Corporativo"],
      "mandatory": false
    },
    {
      "title": "Capacitación en liderazgo para jefes de bodega",
      "slug": "capacitacion-liderazgo-jefes-bodega-medellin",
      "excerpt": "Arranca el ciclo de formación en liderazgo operativo para la sede Medellín.",
      "body": [
        { "type": "paragraph", "text": "La sede Medellín inicia un ciclo de formación en liderazgo dirigido a jefes de bodega, con sesiones presenciales cada quince días." }
      ],
      "publishedAt": "2026-07-13T09:00:00.000Z",
      "area": "Talento Humano",
      "pinned": false,
      "tipo": "noticia",
      "zona": "medellin",
      "categoria": "Bienestar",
      "readingTimeMin": 2,
      "tags": ["Liderazgo", "Medellín"],
      "mandatory": false
    },
    {
      "title": "Mantenimiento de red eléctrica en sede Medellín",
      "slug": "mantenimiento-red-electrica-sede-medellin",
      "excerpt": "Corte programado el sábado 25 de julio de 6:00 a.m. a 2:00 p.m. Requiere lectura obligatoria del protocolo.",
      "body": [
        { "type": "paragraph", "text": "El sábado 25 de julio se realizará mantenimiento preventivo de la red eléctrica de la sede Medellín, con corte de energía programado de 6:00 a.m. a 2:00 p.m." },
        { "type": "heading", "text": "¿Qué debes hacer?" },
        { "type": "list", "items": ["Guardar y cerrar los sistemas antes de las 6:00 a.m.", "No ingresar a bodega durante la ventana de mantenimiento.", "Reportar cualquier equipo crítico que dependa de energía continua."] }
      ],
      "publishedAt": "2026-07-18T09:00:00.000Z",
      "area": "Infraestructura",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "medellin",
      "categoria": "Operación",
      "readingTimeMin": 2,
      "tags": ["Medellín", "Infraestructura"],
      "mandatory": true
    },
    {
      "title": "Simulacro de evacuación en sede Bogotá",
      "slug": "simulacro-evacuacion-sede-bogota",
      "excerpt": "Se realizará el próximo 28 de julio como parte del plan anual de gestión del riesgo.",
      "body": [
        { "type": "paragraph", "text": "Como parte del plan anual de gestión del riesgo, la sede Bogotá realizará un simulacro de evacuación el 28 de julio a las 10:00 a.m." }
      ],
      "publishedAt": "2026-07-08T09:00:00.000Z",
      "area": "Seguridad y Salud en el Trabajo",
      "pinned": false,
      "tipo": "noticia",
      "zona": "bogota",
      "categoria": "Seguridad",
      "readingTimeMin": 2,
      "tags": ["Seguridad", "Bogotá"],
      "mandatory": false
    },
    {
      "title": "Nuevo protocolo de recepción de visitantes",
      "slug": "nuevo-protocolo-recepcion-visitantes-bogota",
      "excerpt": "Todo visitante externo debe registrarse con anticipación desde el 1 de agosto.",
      "body": [
        { "type": "paragraph", "text": "A partir del 1 de agosto, la sede Bogotá exige registro previo de visitantes externos a través del portal de recepción." }
      ],
      "publishedAt": "2026-07-17T09:00:00.000Z",
      "area": "Seguridad Física",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "bogota",
      "categoria": "Seguridad",
      "readingTimeMin": 2,
      "tags": ["Seguridad", "Bogotá"],
      "mandatory": false
    },
    {
      "title": "Feria de proveedores Food Service en Armenia",
      "slug": "feria-proveedores-food-service-armenia",
      "excerpt": "Encuentro anual con proveedores del canal Food Service en el Eje Cafetero.",
      "body": [
        { "type": "paragraph", "text": "La sede Armenia fue sede del encuentro anual de proveedores del canal Food Service, con representantes de todo el Eje Cafetero." }
      ],
      "publishedAt": "2026-07-10T09:00:00.000Z",
      "area": "Comercial",
      "pinned": false,
      "tipo": "noticia",
      "zona": "armenia",
      "categoria": "Comercial",
      "readingTimeMin": 2,
      "tags": ["Comercial", "Armenia"],
      "mandatory": false
    },
    {
      "title": "Cambio de horario de atención en bodega Armenia",
      "slug": "cambio-horario-atencion-bodega-armenia",
      "excerpt": "Nuevo horario de despachos vigente desde el 1 de agosto.",
      "body": [
        { "type": "paragraph", "text": "La bodega de Armenia ajusta su horario de despachos a partir del 1 de agosto para optimizar la operación logística." }
      ],
      "publishedAt": "2026-07-12T09:00:00.000Z",
      "area": "Operaciones",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "armenia",
      "categoria": "Operación",
      "readingTimeMin": 1,
      "tags": ["Operación", "Armenia"],
      "mandatory": false
    },
    {
      "title": "Ampliación de la flota de transporte en Bucaramanga",
      "slug": "ampliacion-flota-transporte-bucaramanga",
      "excerpt": "Cinco vehículos nuevos se suman a la operación de distribución en Santander.",
      "body": [
        { "type": "paragraph", "text": "La sede Bucaramanga amplía su flota con cinco vehículos nuevos, reforzando la cobertura de distribución en Santander." }
      ],
      "publishedAt": "2026-07-07T09:00:00.000Z",
      "area": "Logística",
      "pinned": false,
      "tipo": "noticia",
      "zona": "bucaramanga",
      "categoria": "Operación",
      "readingTimeMin": 2,
      "tags": ["Operación", "Bucaramanga"],
      "mandatory": false
    },
    {
      "title": "Actualización de política de viáticos",
      "slug": "actualizacion-politica-viaticos-bucaramanga",
      "excerpt": "Nuevos topes de reembolso para desplazamientos desde la sede Bucaramanga.",
      "body": [
        { "type": "paragraph", "text": "Se actualizan los topes de reembolso de viáticos para desplazamientos que inicien desde la sede Bucaramanga." }
      ],
      "publishedAt": "2026-07-06T09:00:00.000Z",
      "area": "Gestión Humana",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "bucaramanga",
      "categoria": "Políticas",
      "readingTimeMin": 1,
      "tags": ["Políticas", "Bucaramanga"],
      "mandatory": false
    },
    {
      "title": "La operación de Urabá, referente en servicio",
      "slug": "operacion-uraba-referente-servicio",
      "excerpt": "Reconocemos al equipo por su nivel de cumplimiento en entregas.",
      "body": [
        { "type": "paragraph", "text": "El equipo de la operación de Urabá fue reconocido por su nivel de cumplimiento en entregas durante el segundo trimestre del año." }
      ],
      "publishedAt": "2026-07-11T09:00:00.000Z",
      "area": "Comunicaciones internas",
      "pinned": false,
      "tipo": "noticia",
      "zona": "uraba",
      "categoria": "Reconocimiento",
      "readingTimeMin": 3,
      "tags": ["Reconocimiento", "Urabá"],
      "mandatory": false
    },
    {
      "title": "Nuevo punto de control de calidad en Urabá",
      "slug": "nuevo-punto-control-calidad-uraba",
      "excerpt": "Se activa un punto de control adicional para inspección de producto perecedero.",
      "body": [
        { "type": "paragraph", "text": "La operación de Urabá activa un punto de control de calidad adicional, enfocado en la inspección de producto perecedero antes del despacho." }
      ],
      "publishedAt": "2026-07-05T09:00:00.000Z",
      "area": "Calidad",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "uraba",
      "categoria": "Operación",
      "readingTimeMin": 2,
      "tags": ["Calidad", "Urabá"],
      "mandatory": false
    },
    {
      "title": "Certificación ISO 9001 para la sede Cartagena",
      "slug": "certificacion-iso-9001-sede-cartagena",
      "excerpt": "La sede Cartagena renueva su certificación de gestión de calidad.",
      "body": [
        { "type": "paragraph", "text": "La sede Cartagena renovó exitosamente su certificación ISO 9001, tras la auditoría externa realizada en junio." }
      ],
      "publishedAt": "2026-07-04T09:00:00.000Z",
      "area": "Calidad",
      "pinned": false,
      "tipo": "noticia",
      "zona": "cartagena",
      "categoria": "Reconocimiento",
      "readingTimeMin": 2,
      "tags": ["Calidad", "Cartagena"],
      "mandatory": false
    },
    {
      "title": "Recordatorio: renovación de carné de acceso",
      "slug": "recordatorio-renovacion-carne-acceso-cartagena",
      "excerpt": "Los carnés vencidos antes del 31 de agosto deben renovarse en Recepción.",
      "body": [
        { "type": "paragraph", "text": "Todo colaborador de la sede Cartagena con carné de acceso vencido antes del 31 de agosto debe renovarlo en Recepción." }
      ],
      "publishedAt": "2026-07-03T09:00:00.000Z",
      "area": "Seguridad Física",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "cartagena",
      "categoria": "Seguridad",
      "readingTimeMin": 1,
      "tags": ["Seguridad", "Cartagena"],
      "mandatory": false
    },
    {
      "title": "Nuevo centro de distribución en Barranquilla",
      "slug": "nuevo-centro-distribucion-barranquilla",
      "excerpt": "Ampliamos cobertura en la costa con 4.200 m² de operación.",
      "body": [
        { "type": "paragraph", "text": "JDH amplía su cobertura en la costa Caribe con un nuevo centro de distribución de 4.200 m² en Barranquilla." },
        { "type": "paragraph", "text": "El centro entra en operación gradual durante agosto y permitirá reducir los tiempos de entrega en la región." }
      ],
      "publishedAt": "2026-07-14T09:00:00.000Z",
      "area": "Operaciones",
      "pinned": false,
      "tipo": "noticia",
      "zona": "barranquilla",
      "categoria": "Operación",
      "readingTimeMin": 2,
      "tags": ["Operación", "Barranquilla"],
      "mandatory": false
    },
    {
      "title": "Capacitación obligatoria: manejo de mercancías peligrosas",
      "slug": "capacitacion-obligatoria-mercancias-peligrosas-barranquilla",
      "excerpt": "Todo el personal de bodega de Barranquilla debe completarla antes del 15 de agosto.",
      "body": [
        { "type": "paragraph", "text": "Por requerimiento normativo, todo el personal de bodega de la sede Barranquilla debe completar la capacitación en manejo de mercancías peligrosas antes del 15 de agosto." },
        { "type": "heading", "text": "¿Qué debes hacer?" },
        { "type": "list", "items": ["Inscribirte en el módulo virtual desde el portal de Talento Humano.", "Completar la evaluación final con mínimo 80% de aprobación.", "Confirmar tu lectura de este comunicado al finalizar."] }
      ],
      "publishedAt": "2026-07-19T09:00:00.000Z",
      "area": "Seguridad y Salud en el Trabajo",
      "pinned": false,
      "tipo": "comunicado",
      "zona": "barranquilla",
      "categoria": "Seguridad",
      "readingTimeMin": 3,
      "tags": ["Seguridad", "Barranquilla"],
      "mandatory": true
    },
    {
      "title": "Resultados del segundo trimestre 2026",
      "slug": "resultados-segundo-trimestre-2026",
      "excerpt": "Crecimiento en las siete sedes y avance del plan de expansión en la costa.",
      "body": [
        { "type": "paragraph", "text": "JDH cierra el segundo trimestre de 2026 con crecimiento sostenido en las siete sedes y avances en el plan de expansión en la costa Caribe." },
        { "type": "quote", "text": "Los resultados reflejan el compromiso de cada equipo, en cada sede, con nuestros clientes." }
      ],
      "publishedAt": "2026-07-20T09:00:00.000Z",
      "area": "Gerencia General",
      "pinned": false,
      "tipo": "noticia",
      "zona": "nacional",
      "categoria": "Corporativo",
      "readingTimeMin": 3,
      "tags": ["Corporativo", "Resultados"],
      "mandatory": false
    }
  ]
}
```

- [ ] **Step 2: Validate the file parses as valid JSON and has 8 zonas + 18 noticias**

```powershell
node -e "const d = JSON.parse(require('fs').readFileSync('data/noticias-seed.json', 'utf8')); console.log('zonas:', d.zonas.length, 'noticias:', d.noticias.length)"
```

Expected: `zonas: 8 noticias: 18`.

- [ ] **Step 3: Commit**

```powershell
git add -A
git commit -m "feat: add noticias seed data (8 zonas, 18 noticias transcribed from UI mock)"
```

---

### Task 6: Rewrite the seed script, run it, and verify public read access

**Files:**
- Modify: `scripts/seed.js` (full rewrite — the stock version imports `article`/`author`/`category`/`global`/`about` from the now-deleted `data/data.json`)

**Interfaces:**
- Consumes: `data/noticias-seed.json` (Task 5), `data/uploads/noticia-placeholder.jpg` (Task 4), content-type UIDs `api::zona.zona`, `api::area.area`, `api::categoria.categoria`, `api::tag.tag`, `api::noticia.noticia` (Tasks 2–3) and their exact attribute names (`code`/`label` on Zona, `name` on Area/Categoria/Tag, and the full `Noticia` attribute list from Task 3 Step 1).
- Produces: on first run, 8 `Zona` rows, N deduplicated `Area`/`Categoria`/`Tag` rows, 18 published `Noticia` rows with resolved relations and a shared `coverImage`, plus `find`/`findOne` granted to the `Public` role for all 5 content-types. On any subsequent run, it must no-op (same `initHasRun` plugin-store guard already used by the pre-existing seed script in this repo).

- [ ] **Step 1: Rewrite `scripts/seed.js`**

```js
'use strict';

const path = require('path');
const fs = require('fs-extra');
const mime = require('mime-types');
const { zonas, noticias } = require('../data/noticias-seed.json');

const PLACEHOLDER_COVER_FILE = 'noticia-placeholder.jpg';

async function isFirstRun() {
  const pluginStore = strapi.store({
    environment: strapi.config.environment,
    type: 'type',
    name: 'setup',
  });
  const initHasRun = await pluginStore.get({ key: 'initHasRun' });
  await pluginStore.set({ key: 'initHasRun', value: true });
  return !initHasRun;
}

async function setPublicPermissions(newPermissions) {
  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
  });

  const allPermissionsToCreate = [];
  Object.keys(newPermissions).forEach((controller) => {
    const actions = newPermissions[controller];
    actions.forEach((action) => {
      allPermissionsToCreate.push(
        strapi.query('plugin::users-permissions.permission').create({
          data: {
            action: `api::${controller}.${controller}.${action}`,
            role: publicRole.id,
          },
        })
      );
    });
  });
  await Promise.all(allPermissionsToCreate);
}

function getFileData(fileName) {
  const filePath = path.join('data', 'uploads', fileName);
  const size = fs.statSync(filePath).size;
  const ext = fileName.split('.').pop();
  const mimetype = mime.lookup(ext || '') || '';
  return { filepath: filePath, originalFileName: fileName, size, mimetype };
}

async function uploadFile(file, name) {
  const [uploaded] = await strapi
    .plugin('upload')
    .service('upload')
    .upload({
      files: file,
      data: {
        fileInfo: {
          alternativeText: `Imagen de portada: ${name}`,
          caption: name,
          name,
        },
      },
    });
  return uploaded;
}

async function getOrUploadCoverImage() {
  const nameNoExt = PLACEHOLDER_COVER_FILE.replace(/\..*$/, '');
  const existing = await strapi.query('plugin::upload.file').findOne({
    where: { name: nameNoExt },
  });
  if (existing) return existing;

  const fileData = getFileData(PLACEHOLDER_COVER_FILE);
  return uploadFile(fileData, nameNoExt);
}

function toStrapiBlocks(blocks) {
  return blocks.map((block) => {
    if (block.type === 'heading') {
      return { type: 'heading', level: 2, children: [{ type: 'text', text: block.text }] };
    }
    if (block.type === 'quote') {
      return { type: 'quote', children: [{ type: 'text', text: block.text }] };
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

async function importZonas() {
  const idByCode = {};
  for (const zona of zonas) {
    const created = await strapi.documents('api::zona.zona').create({
      data: { code: zona.code, label: zona.label },
    });
    idByCode[zona.code] = created.id;
  }
  return idByCode;
}

async function importCatalog(uid, names) {
  const idByName = {};
  for (const name of names) {
    const created = await strapi.documents(uid).create({ data: { name } });
    idByName[name] = created.id;
  }
  return idByName;
}

async function importNoticias(zonaIdByCode) {
  const areaNames = [...new Set(noticias.map((n) => n.area))];
  const categoriaNames = [...new Set(noticias.map((n) => n.categoria))];
  const tagNames = [...new Set(noticias.flatMap((n) => n.tags))];

  const areaIdByName = await importCatalog('api::area.area', areaNames);
  const categoriaIdByName = await importCatalog('api::categoria.categoria', categoriaNames);
  const tagIdByName = await importCatalog('api::tag.tag', tagNames);
  const cover = await getOrUploadCoverImage();

  for (const noticia of noticias) {
    await strapi.documents('api::noticia.noticia').create({
      data: {
        title: noticia.title,
        slug: noticia.slug,
        excerpt: noticia.excerpt,
        body: toStrapiBlocks(noticia.body),
        tipo: noticia.tipo,
        area: areaIdByName[noticia.area],
        categoria: categoriaIdByName[noticia.categoria],
        zona: zonaIdByCode[noticia.zona],
        tags: noticia.tags.map((tag) => tagIdByName[tag]),
        coverImage: cover.id,
        mandatory: noticia.mandatory,
        pinned: noticia.pinned,
        readingTimeMin: noticia.readingTimeMin,
        publishedAt: noticia.publishedAt,
      },
    });
  }
}

async function importSeedData() {
  await setPublicPermissions({
    noticia: ['find', 'findOne'],
    zona: ['find', 'findOne'],
    area: ['find', 'findOne'],
    categoria: ['find', 'findOne'],
    tag: ['find', 'findOne'],
  });

  const zonaIdByCode = await importZonas();
  await importNoticias(zonaIdByCode);
}

async function seedExampleApp() {
  const shouldImportSeedData = await isFirstRun();

  if (shouldImportSeedData) {
    try {
      console.log('Sembrando zonas, catálogos y noticias...');
      await importSeedData();
      console.log('Listo.');
    } catch (error) {
      console.log('No se pudo importar la semilla de datos');
      console.error(error);
    }
  } else {
    console.log(
      'La semilla ya se importó antes. Limpia la base de datos si quieres reimportar.'
    );
  }
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await seedExampleApp();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

- [ ] **Step 2: Syntax-check the rewritten script without running it**

```powershell
node --check scripts/seed.js
```

Expected: no output, exit code 0 (a `SyntaxError` would print and exit non-zero).

- [ ] **Step 3: Run the seed against a fresh throwaway SQLite database**

```powershell
Set-Location "C:\Users\daniel.osorio\Desktop\INTRANET-JDH\INTRANET-JDH-CMS"
$env:DATABASE_CLIENT = "sqlite"
$env:DATABASE_FILENAME = ".tmp/verify-seed.db"
if (Test-Path ".tmp") { Remove-Item -Recurse -Force ".tmp" }
pnpm run seed:example
```

Expected: console output ending in `Sembrando zonas, catálogos y noticias...` then `Listo.`, with no stack trace printed in between.

- [ ] **Step 4: Run it again to verify the idempotency guard**

```powershell
pnpm run seed:example
```

Expected: console output is exactly `La semilla ya se importó antes. Limpia la base de datos si quieres reimportar.` — no duplicate rows created.

- [ ] **Step 5: Boot the server against that same seeded database and verify public REST reads work**

```powershell
Remove-Item -Force -ErrorAction SilentlyContinue "boot-log.txt","boot-log-err.txt"
$proc = Start-Process -FilePath "pnpm" -ArgumentList "run","develop" -RedirectStandardOutput "boot-log.txt" -RedirectStandardError "boot-log-err.txt" -PassThru -NoNewWindow
$deadline = (Get-Date).AddSeconds(150)
$ready = $false
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 5
  $log = (Get-Content "boot-log.txt","boot-log-err.txt" -Raw -ErrorAction SilentlyContinue) -join "`n"
  if ($log -match "1337") { $ready = $true; break }
  if ($log -match "(?i)error") { break }
}
Write-Output "ready=$ready"

Invoke-RestMethod -Uri "http://localhost:1337/api/zonas" -Method Get | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "http://localhost:1337/api/noticias?populate=area,categoria,zona,tags,coverImage&pagination[pageSize]=100" -Method Get | ConvertTo-Json -Depth 6

Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 1337 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
```

Expected: both `Invoke-RestMethod` calls return HTTP 200 (not 403/401 — confirming the `Public` role permissions from Step 3 took effect) with `data` arrays of length 8 (`zonas`) and 18 (`noticias`), and each `noticia` entry's `attributes.area`/`categoria`/`zona`/`tags`/`coverImage` populated (not `null`), confirming the relations were wired correctly. A 403 means the `setPublicPermissions` call in Step 1 didn't run or targeted the wrong `action` string — re-check the seed against a truly fresh database (delete `.tmp` and repeat from Step 3).

- [ ] **Step 6: Clean up the throwaway database and log files**

```powershell
Remove-Item -Recurse -Force ".tmp" -ErrorAction SilentlyContinue
Remove-Item -Force -ErrorAction SilentlyContinue "boot-log.txt","boot-log-err.txt"
```

- [ ] **Step 7: Commit**

```powershell
git add -A
git commit -m "feat: seed noticias domain data and grant public read access"
```

---

## Out of scope (confirmed with user, see spec)

- Editorial roles/permissions (who can create/publish) — deferred to future work.
- The other 6 UI modules (`documentos`, `directorio`, `eventos`, `solicitudes`, `marca`, `ayuda`) — no data model exists for them yet in the UI repo.
- Any change to `INTRANET-JDH-UI` itself (`STRAPI_URL`/`STRAPI_API_TOKEN`, rewriting `server/queries.ts`) — that's a follow-up in the UI repo, once this CMS is deployed somewhere reachable.
