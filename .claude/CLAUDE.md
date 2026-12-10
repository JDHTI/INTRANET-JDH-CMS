# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Strapi 5 headless CMS backing JDH's intranet. Custom domain model — not the stock "blog" quick-start template (that was deleted in commit `3d2ae2c`; the compiled `dist/` may still contain traces of it, but it's excluded from the image and from TS compilation, so it's inert). Backs three frontend modules: **noticias** (news/comms, regionalized by `zona`), **documentos** (downloadable corporate documents/policies, not regionalized) and **inicio** (the intranet homepage — three CMS-backed blocks, `contenido-semanal`, `frase-motivacional` and the `quinquenio` section). The old **eventos** module (`evento` content type, its seed script and its notification adapter) was removed on purpose — do not bring it back without being asked.

## Commands

Package manager is **pnpm** (`pnpm-lock.yaml`, `pnpm-workspace.yaml` present) even though `package.json` scripts are written as bare `strapi`/`node` calls — run them via `pnpm run <script>`, not `npm`.

- `pnpm run develop` — start Strapi with autoReload (admin panel rebuilds on schema changes)
- `pnpm run start` — start without autoReload (production-like)
- `pnpm run build` — build the admin panel
- `pnpm run console` — open the Strapi REPL console
- `pnpm run deploy` — deploy via `strapi deploy` (Strapi Cloud)
- `pnpm run seed:example` — run `scripts/seed.js`: seeds `zona`/`area`/`categoria`/`tag` catalogs + `noticia` entries from `data/noticias-seed.json`, and grants public `find`/`findOne` on all of them. Gated by a **global** `initHasRun` flag in the plugin store (skips silently once it has run — not a DB flag you can easily reset).
- `pnpm run seed:documentos` — run `scripts/seed-documentos.js`: seeds `categoria-documento` + ~12 demo `documento` entries, and grants public `find`/`findOne`/`download` on `documento` + `categoria-documento`. **Idempotent permissions** (checks before creating, unlike `seed:example`'s `setPublicPermissions`) and its own separate latch (`documentosSeedHasRun`) — safe to re-run, and independent of whether `seed:example` already ran.
- `pnpm run seed:contenido-semanal` — run `scripts/seed-contenido-semanal.js`: seeds 3 demo `contenido-semanal` entries (the JDH intranet homepage's weekly editorial block) and grants public `find`/`findOne` on `contenido-semanal`. Same idempotent-permissions + own-latch (`contenidoSemanalSeedHasRun`) pattern.
- `pnpm run seed:frases-motivacionales` — run `scripts/seed-frases-motivacionales.js`: seeds ~15 demo `frase-motivacional` entries (short encouragement lines shown next to the homepage greeting) and grants public `find`/`findOne` on `frase-motivacional`. Same idempotent-permissions + own-latch (`frasesMotivacionalesSeedHasRun`) pattern. Unlike `contenido-semanal` (one "current" entry at a time), every seeded entry stays active — the frontend picks one at random from the whole pool on each visit.
- `pnpm run upgrade` / `pnpm run upgrade:dry` — run `@strapi/upgrade latest` (dry-run first to preview)

There is no test suite and no lint script configured in this repo.

## Architecture

### Content-type structure

Every content type under `src/api/<name>/` follows the same four-folder Strapi convention:
- `content-types/<name>/schema.json` — the actual data model (attributes, relations)
- `controllers/<name>.ts` — `factories.createCoreController(...)`
- `routes/<name>.ts` — `factories.createCoreRouter(...)`
- `services/<name>.ts` — `factories.createCoreService(...)`

**Most are unmodified factory defaults.** The one exception: `documento`'s controller overrides `factories.createCoreController('api::documento.documento', ({ strapi }) => ({ ... }))` to add a custom `download` action (streams the attached file with `Content-Disposition: attachment` and the real filename — needed because `<a download>` is ignored cross-origin), paired with a second router file `routes/documento-download.ts` that Strapi auto-loads alongside the factory router. When adding custom business logic (custom routes, lifecycle hooks, controller overrides), follow this same factory-override pattern — do not bypass it for consistency with the rest of the codebase, unless there's a specific reason to.

Current content types:
- **`noticia`** (collection, `draftAndPublish: true`) — news/comms. Relations: `area` (author-like, m2o), `categoria` (editorial taxonomy, m2o), `zona` (region, m2o), `tags` (m2m). **Only one noticia can be pinned** (`pinned`, "Fijada"; the homepage shows a single featured one), enforced in two layers: `src/noticias/fijada-unica.ts` (Document Service middleware: whenever a noticia ends up published with `pinned: true`, every other noticia — draft and published rows — is unpinned via `db.query().updateMany`, so it also covers REST, bulk publish and the admin keyboard shortcut) and `src/admin/noticia-fijada.tsx` (wraps the Content Manager's Publish action through `addDocumentAction` in `src/admin/app.tsx`: if another published noticia is pinned it shows a confirm dialog naming it; confirm publishes and the server unpins the old one, cancel publishes nothing and switches "Fijada" back off in the form).
- **`documento`** (collection, `draftAndPublish: true`) — downloadable documents/policies. Relations: `categoria` → `categoria-documento` (its own catalog, **not** `noticia`'s `categoria` — different taxonomies), `area` → the **same** `Area` catalog noticias uses. Has a `file` media attribute (`allowedTypes: ["files", "images"]`) and a custom `download` route/action.
- **`contenido-semanal`** (collection, `draftAndPublish: true`) — the JDH intranet homepage's weekly editorial block (e.g. a short mental-health/wellness text). No relations; optional `image`. Has its own `fechaPublicacion` (`date`, required) instead of relying on `publishedAt` — same reasoning as `noticia`'s seed script (`filterDataPublishedAt` silently discards a manual `publishedAt` on create). The frontend (`INTRANET-JDH-UI/src/modules/inicio/`) shows whichever entry has the most recent `fechaPublicacion` that has already passed. Its body is `secciones`, a **repeatable component** (`contenido.seccion`, one field `texto`: Blocks — deliberately no per-section title) with `min: 3` on the field — the CMS itself refuses to publish an entry with fewer than 3 sections, so the block can't ship as a single throwaway sentence.
- **`frase-motivacional`** (collection, `draftAndPublish: true`) — a pool of short encouragement phrases (`texto`, `maxLength: 140`) shown next to the homepage greeting. No relations, no media, no "current entry" field like `contenido-semanal` — every published entry is equally eligible, and the frontend (`INTRANET-JDH-UI/src/modules/inicio/`) picks one at random per visit.
- **`quinquenio`** (collection, `draftAndPublish: true`) — years-of-service recognition (5, 10, 15… years) for the homepage. Three required fields: `nombre` (the person's full name), `anios` (integer, years in the company, `min: 1` — the frontend builds the "15 años" text) and `foto` (single image, the person's photo). The frontend builds the card itself from components with these three fields; the CMS no longer stores a pre-rendered card image, title or order. Public `find`/`findOne` come from `src/bootstrap/production-access.ts`; there is no seed script — entries are loaded by hand.
- **`area`, `categoria`, `categoria-documento`, `tag`, `zona`** (collections, `draftAndPublish: false`) — small catalogs. `area` is shared between `noticia` and `documento` (two separate relation attributes, `noticias` and `documentos`, both `mappedBy` back to their owning content type).

Long-form rich text uses the native `blocks` field (`noticia.body`, `contenido-semanal.secciones[].texto`). **Components are back** as of `contenido.seccion` (`src/components/contenido/seccion.json`) — the original blog template's shared components were deleted, and noticias/documentos never needed them since Blocks covers unstructured long text, but `contenido-semanal` genuinely needs a *repeatable* sub-structure with a real minimum count, which only a component field (`repeatable: true, min: 3`) can enforce in Strapi — a single Blocks field can't set a "must contain at least N sections" constraint. Follow this same escape hatch (a component, not a bigger Blocks field) the next time a content type needs a repeatable, countable sub-structure.

There is still no `singleType` anywhere in this repo — every content type, including one-off editorial blocks like `contenido-semanal`, is modeled as a `collectionType` so multiple entries (past weeks, drafts) coexist and the frontend just picks the most recent published one. Follow this precedent rather than introducing the first single type unless there's a concrete reason a collection doesn't fit.

### Configuration (`config/*.ts`)

- `database.ts` — driven by `DATABASE_CLIENT` env var (`sqlite` default locally, `postgres` in Docker/compose, `mysql` also supported). Throws at boot on an unrecognized client.
- `server.ts` — host/port/app keys from env; `env('APP_KEYS')` is required (no default) and must be set or Strapi won't boot.
- `admin.ts` — admin JWT/API-token/transfer-token secrets, all required from env (no defaults) — same for `ENCRYPTION_KEY`.
- `plugins.ts` — `users-permissions` configured with refresh-token JWT management and httpOnly sessions. The plugin stays only because its **Public** role is what lets the UI read without a token; its `User` content type is unused (login is Entra ID in the UI) and is hidden from the Content Manager and Content-Type Builder by `src/extensions/users-permissions/strapi-server.ts`. Do not remove the plugin without moving the UI to an API token first. `upload` plugin restricts allowed MIME types to images/video/audio/pdf/office docs/text and explicitly denies executable types (`.exe`, `.sh`, Mach-O, etc.) — this is a deliberate security control, preserve it when touching upload config.
- `api.ts` — REST defaults: page size 25 (max 100), `withCount: true`, `strictParams: true` on both REST and Documents Service.
- `middlewares.ts` — the standard Strapi middleware stack, unmodified.

Required env vars (see `.env.example`): `HOST`, `PORT`, `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY`, plus `DATABASE_*` when not using sqlite.

### Docker

`Dockerfile` builds on `node:20-slim` (Debian, not Alpine) specifically because `sharp` needs prebuilt glibc binaries — Alpine/musl forces a from-source compile that fails without `node-addon-api`. The image installs full (non-`--prod`) dependencies via pnpm because Strapi v5 transpiles `config/` and `src/` TypeScript at runtime with SWC. `compose.yaml` wires up a `postgres:16-alpine` service plus the Strapi service, injecting `DATABASE_HOST=postgres` and `DATABASE_SSL=false` for the internal Docker network (overriding whatever `.env` says for those two keys).

### TypeScript

`tsconfig.json` excludes `src/admin/`, `**/*.test.*`, and `src/plugins/**` from the server-side compilation — the admin panel has its own build (Vite, see `src/admin/vite.config.example.ts`) and is not part of the Strapi server TS project.

## graphify

This project has a knowledge graph at `graphify-out/` (nodes/edges/communities derived from the code — generated code-only, no LLM, via `graphify extract . --code-only` + `graphify cluster-only . --no-label`; see `.claude/skills/graphify/SKILL.md`). Community names are unlabeled (`Community N`) since no LLM backend ran.

- For codebase questions, run `graphify query "<question>"` first when `graphify-out/graph.json` exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts — these return a scoped subgraph, usually much smaller than `GRAPH_REPORT.md` or raw grep output.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review, or when query/path/explain don't surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost, no LLM key required).
