# Monorepo layout: one app, rule and tooling packages

Status: accepted — 2026-12-15

## Context

Most of the code is the web app, but several parts have their own life: business rules worth testing
exhaustively without a database, a design system with its own gallery, the steering SQL and Metabase
scripts, and a one-off import of the legacy content that handles personal data.

## Decision

pnpm workspaces + Turborepo, packages named `@repo/*`, consumed as TypeScript sources (no build step):

- `apps/web` — the only application (ADR 0001).
- `packages/domain` — pure rules: no dependency, no I/O, time and randomness as parameters, one unit
  test file per module.
- `packages/ui` — design tokens and React primitives (ADR 0010).
- `packages/pilotage` — SQL views, read-only role, Metabase provisioning (ADR 0008).
- `packages/legacy-import` — restore, extract, fetch-media (ADR 0009).
- `packages/e2e` — Playwright tests over a production build.
- `packages/typescript-config` — `tsconfig` presets and the `tsc7` binary used by every `check-types`.

Shared versions live in the pnpm catalog (`pnpm-workspace.yaml`), `minimumReleaseAge` keeps day-old
versions out. Test tiers are vitest projects named `<tier>:<workspace>`, run from the root, never through
turbo. oxlint and oxfmt are the only linter and formatter.

## Consequences

- A rule that needs no database is written once in `@repo/domain` and reused by the server, the admin
  hooks and the jobs.
- `turbo prune @repo/web --docker` gives the image exactly the packages the app needs.
- No package publishes anything; changing a package's API is a same-commit change in the app.

## Alternatives rejected

- **Everything inside `apps/web`** — the import (personal data) and the SQL views would share the app's
  dependency graph and its review surface; the rules would be tested only through the app.
- **One repository per tool** — the three tools share one data model and one deployable.
