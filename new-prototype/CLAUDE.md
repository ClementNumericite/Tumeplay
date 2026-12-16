# CLAUDE.md

Guidance for AI agents working in the TuMePlay Guyane monorepo. See `README.md` for human-oriented setup
and `GLOSSARY.md` for the domain language. Decisions and their reasons are in `docs/adr/`.

## Commands

Run everything from the repository root unless stated.

| Need | Command |
| --- | --- |
| Install | `pnpm install` (then `pnpm exec lefthook install` once per clone) |
| Dev server | `pnpm dev` (:3000; another port: `cd apps/web && PORT=… APP_URL=http://localhost:… NEXT_DIST_DIR=.next-<name> pnpm exec next dev --port …`) |
| Unit / integration / e2e | `pnpm test:unit` / `TEST_DATABASE_URI=…_test pnpm test:integration` / `pnpm test:e2e` |
| One project or file | `pnpm vitest run --project 'unit:domain'`, `pnpm vitest run apps/web/tests/integration/quiz.test.ts` |
| Lint, format, types | `pnpm lint`, `pnpm format:check` (`pnpm format` writes), `pnpm check-types` |
| Schema | `pnpm db:migrate`; new migration: `cd apps/web && pnpm db:migrate:create <name>` then `pnpm generate:types` |
| Data | `pnpm db:seed`, `pnpm db:seed:demo`, `pnpm db:reset` (local `tumeplay*` databases only) |
| Production run | `pnpm build` then `pnpm start` with real secrets on the command line |

Run test tiers through the root scripts or `pnpm vitest`, never through turbo.

## Where things live

- `apps/web/src/app/(frontend)/(jeunes)` — site jeunes pages; `(frontend)/referent` — espace référent;
  `(payload)` — Payload admin and REST; `app/api/cron/[job]`, `app/api/health`.
- `apps/web/src/server/**` — every server rule: `commandes/` (order service, state core `etat.ts`),
  `quiz.ts`, `session.ts`, `referent.ts`, `rate-limit.ts`, `crypto.ts`, `notifications/` (SMS drivers,
  templates, outbox), `pilotage.ts`. Server Actions and route handlers stay thin and call these.
- `apps/web/src/collections`, `globals`, `access`, `fields`, `hooks` — the Payload data model.
- `apps/web/src/jobs` — `rappels-veille`, `suivi-commandes`, `purge`.
- `apps/web/src/migrations` — the schema history. `apps/web/src/seed` — seeds.
- `packages/domain` — pure rules (no I/O); a rule that needs no database belongs here, with its unit test.
- `packages/ui` — tokens, primitives, `typo()`. `packages/pilotage` — SQL views, read-only role,
  Metabase. `packages/legacy-import` — legacy backup restore and snapshot. `packages/e2e` — Playwright.

## Rules that are easy to break

### The schema comes from migrations

`DATABASE_PUSH=false` everywhere; CI, production and every developer database receive the schema through
`apps/web/src/migrations`. A change to a collection, a field or `afterSchemaInit` ships with
`pnpm db:migrate:create <name>` and regenerated types in the same change. Push and migrate never
alternate on one database: a database that was pushed (by `DATABASE_PUSH=true` or by the integration
harness) refuses migrations with an interactive prompt (exit 13 without a terminal). The way out is
`pnpm db:reset && pnpm db:migrate && pnpm db:seed`, with your own `MEDIA_DIR`, since `db:reset` empties the
media folder. Hand-written SQL (partial unique index, views of schema `pilotage`) goes in a migration,
never in application code. A migration that drops or retypes a column read by a `pilotage` view drops that
schema and re-creates the views.

### Tests use their own databases

Integration tests read `TEST_DATABASE_URI`, whose database name must end with `_test`; the harness drops
its schema at every run and pushes it. Never point it at a development database. The e2e suite owns
`tumeplay_e2e` (or `E2E_DATABASE_URI`). Two agents never share a test database. Test data uses invented
first names, the fictional phone range `06 39 98 xx xx` and `example.org` / `.test` addresses.

### Privacy

- Young people have no account. A phone number and a first name exist only on an active order and are
  erased on `remise`, `expiree` and `annulee`; only an HMAC fingerprint stays (`PHONE_HASH_SECRET`).
- Never log, persist or put in an SMS a first name, phone number or SMS link outside the fields that
  hold them. Référent alerts carry no personal detail. Quiz answers are never stored per person.
- Free text written by référents or young people goes through `src/lib/texte-libre.ts`, which refuses
  phone numbers and e-mail addresses.
- The views of schema `pilotage` and the `pilotage` staff role never see `prenom`, `telephone`,
  fingerprints or tokens.
- The legacy production backup never enters the repository; only the allow-listed restore reads it.
  Never read, copy or print personal data.

### No state change on GET

Opening a page never changes data: the SMS link `/c/[jeton]` only shows the order, and confirming is an
explicit POST (Server Action form that also works without JavaScript). Link previewers open URLs.

### Server-side authority

Points, quiz evaluation, slot capacity, the delay between two boxes, the one-active-order rule and the
SMS budget are decided on the server, in a transaction where concurrency matters. The client never
receives a right answer before answering and never sends a point balance.

### Generated files

`apps/web/src/payload-types.ts` (`pnpm generate:types`), `apps/web/src/app/(payload)/admin/importMap.js`
(`pnpm generate:importmap`), `apps/web/src/migrations/*.json` and `index.ts` (`db:migrate:create`) and
`packages/legacy-import/data/guyane.snapshot.json` (`extract`) are generated: regenerate them, never edit
them by hand. `apps/web/next-env.d.ts` is git-ignored: `next dev`, `next build` and `next typegen` (run by
`check-types`) write it for their own build folder.

### French typography and copy

On-screen strings are written with plain spaces and straight apostrophes and passed through `typo()` from
`@repo/ui`, which adds the no-break spaces and typographic apostrophes. Never type invisible no-break
characters in source. Never use `typo()` for SMS bodies (GSM-7, no accents). Young people are addressed
with "tu", référents and staff with "vous". Times are Guyane time (`America/Cayenne`, UTC−3, no DST),
formatted through `@repo/domain` (`formatDateLong`, `formatSlot`, `capitalizeFirst` at the start of a line).

### Rendering and environment

The whole frontend is rendered on demand (`dynamic = "force-dynamic"` in the `(frontend)` root layout):
`next build` must pass with no reachable database. `src/env.ts` validates the environment; production
refuses the `dev-only-` secrets and `DEMO_MODE`. Secrets never go into a tracked file.

## Code conventions

- English code, comments and docs; French domain terms, Payload slugs, field names, enum values and UI
  strings kept verbatim (`commande`, `référent`, `a_confirmer`).
- Comment only what a reader cannot infer from the code (one line, two at most); no rulers, no
  narration, no commented-out code; code never cites docs or ADRs.
- oxfmt (2 spaces, double quotes, width 100) and oxlint clean; `tsc` strict.
- `data-testid` = `<zone>-<element>`, kebab-case, English, on anything an acceptance criterion could
  name. A `data-testid` used by an e2e spec is a contract: renaming it breaks tests.
- Accessibility: RGAA / WCAG 2.1 AA (labels, focus, 44 px targets, contrast); see `QUALITY.md`.
