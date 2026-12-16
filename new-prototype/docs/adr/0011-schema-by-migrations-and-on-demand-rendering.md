# Schema by migrations everywhere, frontend rendered on demand

Status: accepted — 2026-12-15

## Context

Payload can push the schema to the database in development. Push silently drops objects it does not know
in `public` (hand-made indexes, views), and a pushed database refuses migrations afterwards (interactive
prompt, exit 13 without a terminal). Separately, `next build` tried to pre-render pages that read the
database, so the build hung or failed without one.

## Decision

- **`DATABASE_PUSH=false` is the default everywhere.** Every database, including developer databases,
  receives the schema through the committed migrations (`pnpm db:migrate`); production also applies
  pending migrations at start-up (`prodMigrations`). A schema change ships with `db:migrate:create` and
  regenerated types. Partial unique indexes go through `afterSchemaInit` (known to the migration
  generator); views go in hand-written migrations in schema `pilotage`.
- The integration harness is the only pusher, on a database whose name must end with `_test`, re-created
  at each run.
- **The whole frontend is rendered on demand** (`dynamic = "force-dynamic"` in the `(frontend)` root
  layout). Public content is cached in the server with `unstable_cache` and tags invalidated by the
  collections' hooks. `next build` needs no reachable database, only syntactically valid secrets.
- Production runs the **standalone** output (`node apps/web/server.js`), started by `pnpm start` locally
  and by the image.

## Consequences

- A developer who enabled push must `db:reset` before migrating again.
- The image and CI build without a database service; secrets are injected at run time only.
- Every request renders on the server; caching is per data set, not per page.

## Alternatives rejected

- **Push in development, migrations in production** — the two paths diverged (dropped views and indexes)
  and a developer database could not follow the migration history.
- **Static generation with revalidation** — needs the database at build time.
