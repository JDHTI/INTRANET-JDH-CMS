# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Strapi 5 headless CMS backing JDH's intranet. The content-type shape (`article`, `author`, `category`, `about`, `global` + `shared.*` components) is Strapi's stock "blog" quick-start template, rebranded/repurposed for the intranet — not a custom domain model, so don't assume content types map to intranet-specific concepts beyond their literal names.

## Commands

Package manager is **pnpm** (`pnpm-lock.yaml`, `pnpm-workspace.yaml` present) even though `package.json` scripts are written as bare `strapi`/`node` calls — run them via `pnpm run <script>`, not `npm`.

- `pnpm run develop` — start Strapi with autoReload (admin panel rebuilds on schema changes)
- `pnpm run start` — start without autoReload (production-like)
- `pnpm run build` — build the admin panel
- `pnpm run console` — open the Strapi REPL console
- `pnpm run deploy` — deploy via `strapi deploy` (Strapi Cloud)
- `pnpm run seed:example` — run `scripts/seed.js` to import `data/data.json` seed content and set public-role permissions (skips silently if already run once; tracked via plugin store, not a DB flag you can easily reset)
- `pnpm run upgrade` / `pnpm run upgrade:dry` — run `@strapi/upgrade latest` (dry-run first to preview)

There is no test suite and no lint script configured in this repo.

## Architecture

### Content-type structure

Every content type under `src/api/<name>/` follows the same four-folder Strapi convention, and **all of them are currently unmodified factory defaults**:
- `content-types/<name>/schema.json` — the actual data model (attributes, relations, dynamiczone component lists)
- `controllers/<name>.ts` — `factories.createCoreController(...)`
- `routes/<name>.ts` — `factories.createCoreRouter(...)`
- `services/<name>.ts` — `factories.createCoreService(...)`

When adding custom business logic (custom routes, lifecycle hooks, controller overrides), it goes in these same files using Strapi's factory override patterns — do not bypass the factory pattern for consistency with the rest of the codebase, unless there's a specific reason to.

Current content types: `about` (single type), `global` (single type), `article` (collection type), `author` (collection type), `category` (collection type). Shared reusable components live in `src/components/shared/` (`media`, `quote`, `rich-text`, `seo`, `slider`) and are referenced from `dynamiczone` attributes (e.g. `article.blocks`, `about.blocks`) and from `global.defaultSeo`.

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
