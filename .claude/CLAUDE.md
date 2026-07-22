# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Strapi 5 headless CMS backing JDH's intranet. Custom domain model — not the stock "blog" quick-start template (that was deleted in commit `3d2ae2c`; the compiled `dist/` may still contain traces of it, but it's excluded from the image and from TS compilation, so it's inert). Backs two frontend modules: **noticias** (news/comms, regionalized by `zona`) and **documentos** (downloadable corporate documents/policies, not regionalized).

## Commands

Package manager is **pnpm** (`pnpm-lock.yaml`, `pnpm-workspace.yaml` present) even though `package.json` scripts are written as bare `strapi`/`node` calls — run them via `pnpm run <script>`, not `npm`.

- `pnpm run develop` — start Strapi with autoReload (admin panel rebuilds on schema changes)
- `pnpm run start` — start without autoReload (production-like)
- `pnpm run build` — build the admin panel
- `pnpm run console` — open the Strapi REPL console
- `pnpm run deploy` — deploy via `strapi deploy` (Strapi Cloud)
- `pnpm run seed:example` — run `scripts/seed.js`: seeds `zona`/`area`/`categoria`/`tag` catalogs + `noticia` entries from `data/noticias-seed.json`, and grants public `find`/`findOne` on all of them. Gated by a **global** `initHasRun` flag in the plugin store (skips silently once it has run — not a DB flag you can easily reset).
- `pnpm run seed:documentos` — run `scripts/seed-documentos.js`: seeds `categoria-documento` + ~12 demo `documento` entries, and grants public `find`/`findOne`/`download` on `documento` + `categoria-documento`. **Idempotent permissions** (checks before creating, unlike `seed:example`'s `setPublicPermissions`) and its own separate latch (`documentosSeedHasRun`) — safe to re-run, and independent of whether `seed:example` already ran.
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
- **`noticia`** (collection, `draftAndPublish: true`) — news/comms. Relations: `area` (author-like, m2o), `categoria` (editorial taxonomy, m2o), `zona` (region, m2o), `tags` (m2m).
- **`documento`** (collection, `draftAndPublish: true`) — downloadable documents/policies. Relations: `categoria` → `categoria-documento` (its own catalog, **not** `noticia`'s `categoria` — different taxonomies), `area` → the **same** `Area` catalog noticias uses. Has a `file` media attribute (`allowedTypes: ["files", "images"]`) and a custom `download` route/action.
- **`area`, `categoria`, `categoria-documento`, `tag`, `zona`** (collections, `draftAndPublish: false`) — small catalogs. `area` is shared between `noticia` and `documento` (two separate relation attributes, `noticias` and `documentos`, both `mappedBy` back to their owning content type).

No `dynamiczone`/shared components are in use — that was part of the deleted blog template.

### Configuration (`config/*.ts`)

- `database.ts` — driven by `DATABASE_CLIENT` env var (`sqlite` default locally, `postgres` in Docker/compose, `mysql` also supported). Throws at boot on an unrecognized client.
- `server.ts` — host/port/app keys from env; `env('APP_KEYS')` is required (no default) and must be set or Strapi won't boot.
- `admin.ts` — admin JWT/API-token/transfer-token secrets, all required from env (no defaults) — same for `ENCRYPTION_KEY`.
- `plugins.ts` — `users-permissions` configured with refresh-token JWT management and httpOnly sessions; `upload` plugin restricts allowed MIME types to images/video/audio/pdf/office docs/text and explicitly denies executable types (`.exe`, `.sh`, Mach-O, etc.) — this is a deliberate security control, preserve it when touching upload config.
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
