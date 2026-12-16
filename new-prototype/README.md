# TuMePlay Guyane

TuMePlay Guyane is a sexual-health prevention service for 11–24 year-olds in western French Guiana
(Saint-Laurent-du-Maroni, Mana, Apatou). A young person reads short contents per theme, answers quizzes,
earns points and orders a free **box** that they pick up from a **référent** (school nurse, health
centre, association…). The box is a pretext for the meeting: the exchange at pick-up matters more than
its contents.

This monorepo is the rebuild of the service. One application serves three tools:

- **Site jeunes** — public, mobile first, no account and no password. Themes, contents, quizzes, points
  and the order tunnel, confirmed by a link sent by SMS.
- **Espace référent** (`/referent`) — a référent logs in, sets weekly pick-up slots, sees incoming
  orders, hands boxes over, records the exchange anonymously and declares stock.
- **Pilotage** — the Payload back-office (`/admin`: contents, network, supervision), the steering view
  `/admin/pilotage` with its alerts, and Metabase on the same anonymous SQL views.

The domain vocabulary (box, référent, relais, créneau, remise, statuses…) is defined in
[GLOSSARY.md](GLOSSARY.md). Architecture decisions live in [docs/adr/](docs/adr), the test tiers and
quality gates in [QUALITY.md](QUALITY.md), and the agent guide in [CLAUDE.md](CLAUDE.md).

## The validated journey

1. **Se connecte** — alone, with a peer educator or through a partner; a relay link `/?via=CODE` records
   the origin on the anonymous session.
2. **Fait les quiz** — every answer earns points (right 100, "je ne sais pas" 30, wrong 25 by default).
3. **Commande sa box** — box, référent and slot, then first name, mobile number, commune and quartier
   (never an address).
4. **Le site prévient** — an SMS carries a confirmation link; the young person opens it and presses
   "Confirmer ma commande". The référent is alerted.
5. **Le référent reçoit l'alerte** — by SMS or e-mail, and prepares the box.
6. **Rappel** — an SMS the day before the slot.
7. **Le jeune se présente** — and shows the order code (`TMP-7K3F`).
8. **Le référent échange** — a few questions, the box adapted to the person.
9. **Remise** — recorded without any name: stock decremented, first name and phone number erased.

An order that is not collected becomes `non_venu`, shows up in "À rappeler" for the référent, and expires
after a configurable number of days.

## Monorepo structure

[Turborepo](https://turborepo.com/) + pnpm workspaces: one Next.js application on top, shared packages
below. Arrows read "depends on".

```mermaid
graph LR
    web["<b>apps/web</b><br/><small>Next.js 16 · Payload 3</small>"]
    domain["<b>@repo/domain</b><br/><small>business rules</small>"]
    ui["<b>@repo/ui</b><br/><small>tokens · primitives</small>"]
    pilotage["<b>@repo/pilotage</b><br/><small>SQL views · Metabase</small>"]
    legacy["<b>@repo/legacy-import</b><br/><small>Strapi dump → snapshot</small>"]
    e2e["<b>@repo/e2e</b><br/><small>Playwright</small>"]
    pg[("PostgreSQL 16")]

    web --> domain & ui & pilotage & legacy
    web --> pg
    e2e -. drives .-> web
```

| Path | Name | Description |
| --- | --- | --- |
| [apps/web](apps/web) | `@repo/web` | Next.js 16 (App Router) + Payload 3: site jeunes, espace référent, back-office `/admin`, REST `/api`, cron endpoints, seeds and migrations. |
| [packages/domain](packages/domain) | `@repo/domain` | Pure business rules (phone numbers, slots, order states, quiz, points, boxes, Guyane time), no I/O. |
| [packages/ui](packages/ui) | `@repo/ui` | Design tokens (CSS) and accessible React primitives, dark site jeunes theme and light `pro` theme, `typo()`. |
| [packages/pilotage](packages/pilotage) | `@repo/pilotage` | SQL views of schema `pilotage`, the read-only role, query helpers and the Metabase provisioning script. |
| [packages/legacy-import](packages/legacy-import) | `@repo/legacy-import` | Allow-listed restore of the legacy backup, extraction of the versioned Guyane snapshot, media download. |
| [packages/e2e](packages/e2e) | `@repo/e2e` | Playwright end-to-end tests over a production build. |
| [packages/typescript-config](packages/typescript-config) | `@repo/typescript-config` | Shared `tsconfig` presets and the `tsc7` binary. |

## Runtime

```mermaid
graph LR
    browser(["Browser"]):::ext
    sms(["SMS provider"]):::ext
    cron(["Platform cron"]):::ext
    web["apps/web<br/>Next.js + Payload"]:::app
    pg[("PostgreSQL 16<br/>public · pilotage")]:::store
    media[("MEDIA_DIR<br/>uploads")]:::store
    mb["Metabase"]:::app

    browser --> web
    cron -- "POST /api/cron/&lt;job&gt;" --> web
    web --> pg & media
    web -. SMS .-> sms
    mb -- "read-only role,<br/>schema pilotage" --> pg

    classDef ext fill:#e2e8f0,stroke:#64748b,color:#1e293b
    classDef app fill:#1e293b,stroke:#94a3b8,color:#f8fafc,font-weight:bold
    classDef store fill:#fef3c7,stroke:#d97706,color:#78350f
```

One Node.js process serves everything. The frontend is rendered on demand, so `next build` needs no
database. Scheduled work runs on Payload's jobs queue and is triggered by the platform's cron through
`/api/cron/<job>`.

## Prerequisites

- Node.js 22 (`>=22.23.5`) and pnpm 10 (any pnpm 10 switches itself to the `pnpm@10.32.0` pinned in
  `package.json`).
- PostgreSQL 16, either from `docker compose` or installed locally. The PostgreSQL client tools
  (`psql`, `pg_dump`, `pg_restore` 16) are needed by the legacy import and its tests.
- Optional: Docker (Metabase, the production image), Chromium for the e2e tier.

## Getting started

### 1. Install dependencies and the Git hooks

```sh
pnpm install
pnpm exec lefthook install
```

`pnpm install` does not run lefthook's install script, so the second command is needed once per clone.
It wires the [pre-commit hook](lefthook.yaml): `oxlint --fix` and `oxfmt` on the staged files.

### 2. Create the environment file

```sh
pnpm setup:env
```

Copies `apps/web/.env.example` to `apps/web/.env`; an existing `.env` is never overwritten. The defaults
work with the PostgreSQL of step 3 and with `DEMO_MODE=true` (the simulated SMS link is shown on screen).

### 3. Start PostgreSQL

With Docker (not run in the build environment):

```sh
docker compose up -d postgres
```

This starts PostgreSQL 16 on port 5432 with the role `tumeplay` / `tumeplay`, the databases `tumeplay`
and `tumeplay_test`, and the database used by Metabase
([scripts/postgres-init](scripts/postgres-init/01-databases.sql)).

Without Docker, create a role allowed to create databases (the integration tests create theirs), then
the database:

```sh
sudo -u postgres psql -c "CREATE ROLE tumeplay LOGIN PASSWORD 'tumeplay' CREATEDB"   # not run here: the role existed
psql postgresql://tumeplay:tumeplay@127.0.0.1:5432/postgres -c 'create database tumeplay'
```

### 4. Create the schema

```sh
pnpm db:migrate
```

Applies the committed migrations of `apps/web/src/migrations`, including the views of schema `pilotage`.
The schema never comes from Payload's push in this project: see [Database](#database-and-migrations).

### 5. Seed

```sh
pnpm db:seed
pnpm db:seed:demo   # optional
```

`db:seed` is idempotent. It creates the three staff accounts, the settings, the home page, the legacy
Guyane content from the committed snapshot (4 themes, 333 contenus, 227 questions, 34 produits, 4 boxes),
the legal pages, the 3 communes and 18 quartiers, 2 relais, 5 lieux utiles and 5 demonstration référents
with their stock. Without the legacy media files (see [Legacy content](#legacy-content-import)) the
contenus show a designed fallback instead of a picture.

`db:seed:demo` adds fictitious activity for the dashboards: 90 anonymous sessions, 48 orders in every
status and their events. It refuses `NODE_ENV=production` and does nothing when orders already exist.

### 6. Start the dev server

```sh
pnpm dev
```

The site answers on <http://localhost:3000> (the first visit lands on `/bienvenue`).

### Demo accounts and URLs

Every seeded account uses the password `tumeplay-demo-2026` (`SEED_PASSWORD` at seed time).

| URL | Account | Role |
| --- | --- | --- |
| <http://localhost:3000> | none | Site jeunes (`/?via=PAIRSLM` or `/?via=ASSOMANA` to arrive through a relais) |
| <http://localhost:3000/referent> | `centre.sante@referents.tumeplay.test` | Référent (also `infirmerie.lycee@`, `maison.ados@`, `association.mana@`, `sante.apatou@` on the same domain) |
| <http://localhost:3000/admin> | `admin@tumeplay.example.org` | Back-office, everything |
| <http://localhost:3000/admin> | `contenu@tumeplay.example.org` | Editorial collections |
| <http://localhost:3000/admin/pilotage> | `pilotage@tumeplay.example.org` | Read-only supervision and the steering view |

A threshold of 1,000 points needs a perfect quiz; for a demonstration, lower "Points nécessaires pour
commander" in Paramètres. The French walkthrough for the product owner is
[docs/guides/demo.md](docs/guides/demo.md).

## Environment variables

The web app reads `apps/web/.env` (validated at boot by `apps/web/src/env.ts`; values in the shell win).

| Variable | Default (`.env.example`) | Meaning |
| --- | --- | --- |
| `DATABASE_URI` | `postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay` | PostgreSQL connection; `POSTGRESQL_ADDON_URI` (Clever Cloud add-on) is used when it is empty |
| `DATABASE_PUSH` | `false` | `true` lets Payload push the schema while prototyping; such a database must be reset before it takes migrations again |
| `MEDIA_DIR` | empty (`apps/web/media`) | Folder of uploaded images and audio; an absolute path on persistent storage in production |
| `PAYLOAD_SECRET` | `dev-only-…` | Signs staff and référent sessions, ≥ 32 characters |
| `APP_URL` | `http://localhost:3000` | Public base URL: SMS links, CSRF/CORS allow-list, media URLs. A dev server on another port needs its own value, or référent Server Actions lose the session |
| `PHONE_HASH_SECRET` | `dev-only-…` | HMAC key of phone, IP, session and SMS-link fingerprints, ≥ 32 characters; changing it orphans every stored fingerprint |
| `SMS_DRIVER` | `console` | `console` writes simulated messages to the outbox; `http` posts JSON to `SMS_HTTP_URL` with `SMS_HTTP_TOKEN` (both required then) |
| `SMS_SENDER` | `TuMePlay` | Sender name passed to the SMS provider |
| `EMAIL_FROM`, `SMTP_URL` | `TuMePlay Guyane <…>`, empty | Référent e-mail alerts; without `SMTP_URL` e-mails are only logged |
| `DEMO_MODE` | `true` | Shows the simulated SMS link on screen; refused with `NODE_ENV=production` unless `ALLOW_DEMO_IN_PRODUCTION=true` |
| `TRUST_PROXY` | `false` | `true` only behind exactly one reverse proxy: the last `X-Forwarded-For` hop is read as the client address |
| `CRON_SECRET` | `dev-only-…` | Bearer of `/api/cron/<job>`, ≥ 32 characters; empty disables the endpoint (503) |
| `METABASE_SITE_URL`, `METABASE_EMBED_SECRET`, `METABASE_DASHBOARD_ID` | empty | Optional signed embedding of the Metabase dashboard in `/admin/pilotage` |
| `SEED_PASSWORD` | `tumeplay-demo-2026` | Password given to every account `db:seed` creates |
| `PORT`, `NEXT_DIST_DIR` | `3000`, `.next` | Port of `pnpm start`; build folder, to run several servers from one checkout |

With `NODE_ENV=production` the app refuses the `dev-only-` secrets of `.env.example` and `DEMO_MODE`.

Read from the shell by other tools, never from `apps/web/.env`:

| Variable | Used by |
| --- | --- |
| `TEST_DATABASE_URI` | Integration tests (default `postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_test`; the name must end with `_test`) |
| `E2E_DATABASE_URI`, `E2E_PORT`, `E2E_SKIP_BUILD` | The e2e tier (`packages/e2e`; defaults `…/tumeplay_e2e`, 3041) |
| `PILOTAGE_DB_PASSWORD`, `PILOTAGE_DB_USER`, `PILOTAGE_ADMIN_DATABASE_URI`, `PILOTAGE_VIEWS_OWNER` | `pnpm --filter @repo/pilotage role:create` (read-only role) |
| `METABASE_URL`, `METABASE_ADMIN_EMAIL`, `METABASE_ADMIN_PASSWORD`, `METABASE_SITE_NAME`, `PILOTAGE_DB_HOST`, `PILOTAGE_DB_PORT`, `PILOTAGE_DB_NAME`, `PILOTAGE_DB_SSL`, `METABASE_WAIT_SECONDS` | `pnpm --filter @repo/pilotage metabase:provision` |
| `LEGACY_DATABASE_URI` | `@repo/legacy-import` restore and extract |

Details: [packages/pilotage/README.md](packages/pilotage/README.md),
[packages/legacy-import/README.md](packages/legacy-import/README.md).

## Daily commands

| Command | Does |
| --- | --- |
| `pnpm dev` | Dev server on :3000 |
| `pnpm test:unit` | Unit tier: pure logic, no infrastructure |
| `pnpm test:integration` | Integration tier: real PostgreSQL on `TEST_DATABASE_URI` |
| `pnpm test` | Both vitest tiers |
| `pnpm test:e2e` | End-to-end tier (Playwright, Chromium) |
| `pnpm lint` / `pnpm format` / `pnpm format:check` | oxlint / oxfmt write / oxfmt check |
| `pnpm check-types` | `tsc` on every package (turbo, cached) |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm db:seed` / `pnpm db:seed:demo` | Seed (idempotent) / demo activity |
| `pnpm db:reset` | Drop schemas `public` and `pilotage` of a local `tumeplay*` database and empty the media folder |
| `pnpm generate:types` / `pnpm generate:importmap` | Regenerate `payload-types.ts` / the admin import map |
| `pnpm build` then `pnpm start` | Production build, then the standalone server the image runs |

Always run test tiers through these root scripts, not through turbo.

## Database and migrations

The schema comes from migrations everywhere: `DATABASE_PUSH=false` is the default and production applies
the committed migrations (Payload's `prodMigrations` also runs pending ones when the server starts).
A schema change ships with its migration, written from `apps/web`:

```sh
cd apps/web
pnpm db:migrate:create <name>      # writes src/migrations/<timestamp>_<name>.{ts,json} and index.ts
pnpm generate:types                # and generate:importmap when admin components change
```

Without a schema change `db:migrate:create` asks whether to write an empty migration (exit 13 without a
terminal); an empty one is the place for hand-written SQL.

Push and migrate never alternate on one database: a database that was pushed refuses migrations (Payload
asks for an interactive confirmation and stops). Reset it and migrate again:

```sh
pnpm db:reset && pnpm db:migrate && pnpm db:seed
```

`db:reset` only accepts a local host and a database whose name starts with `tumeplay`, and it empties the
media folder (`MEDIA_DIR`, or `apps/web/media`): set your own `MEDIA_DIR` when that folder is shared.

The views of schema `pilotage` depend on application columns. A migration that drops or retypes such a
column must drop the schema and re-create the views; see
[packages/pilotage/README.md](packages/pilotage/README.md).

## Testing

Tests are organised in tiers: tier name = vitest project prefix = folder = CI job = root script.

| Tier | Command | What it covers |
| --- | --- | --- |
| `unit` | `pnpm test:unit` | `@repo/domain`, `@repo/ui`, `@repo/pilotage`, `@repo/legacy-import` helpers, pure helpers of the app |
| `integration` | `pnpm test:integration` | Services through the Payload Local API on a real database, the legacy restore and extraction, SQL views |
| `e2e` | `pnpm test:e2e` | A browser over a production build: young person's journey, référent hand-over, back-office |

Integration suites never touch the development database: they use `TEST_DATABASE_URI`, whose name must end
with `_test`. The web harness drops and re-creates its schema at every run (creating the database if
needed). The `@repo/legacy-import` suites skip themselves when that database does not exist yet, so create
it first (or run the tier twice); CI fails on any skipped test. What each tier proves is in
[QUALITY.md](QUALITY.md).

```sh
TEST_DATABASE_URI=postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_test pnpm test:integration
```

## Legacy content import

The content of the new service comes from the legacy Strapi backup, which holds personal data of minors.
[packages/legacy-import](packages/legacy-import/README.md) restores it **with an allow-list** (only
editorial tables get their rows), extracts the published Guyane content into the versioned, validated
snapshot `packages/legacy-import/data/guyane.snapshot.json`, and downloads the media files that snapshot
references. The web seed reads only the snapshot.

1. Restore a backup into an empty local database: `pnpm --filter @repo/legacy-import restore -- --dump
   <file> --database "$LEGACY_DATABASE_URI"`. Keep the backup on the machine that restores it and delete it
   afterwards.
2. Extract: `LEGACY_DATABASE_URI=… pnpm --filter @repo/legacy-import extract` rewrites the snapshot
   (byte-identical on the same data); review its privacy-lint findings before committing it.
3. Fetch the media: `pnpm --filter @repo/legacy-import fetch-media -- --base-url https://<legacy backend>
   --out data/media`, **before** seeding: the seed attaches a file only when it creates the record, so a
   database seeded without media needs `pnpm db:reset && pnpm db:migrate && pnpm db:seed`.

These three commands were not run in this session (no backup is needed to work on the app, and the legacy
host is not reachable from the build environment); their integration tests ran. The full procedure,
including a restore through `docker compose`, is in the package README.

## Pilotage and Metabase

The anonymous SQL views (`pilotage.v_sessions`, `v_quiz`, `v_questions`, `v_commandes`, `v_remises`,
`v_stocks`, `v_referents`, `v_alertes`) are installed by a migration and read by `/admin/pilotage`.
Metabase reads the same views through a read-only role that has no access to `public`. Not run in this
session (creating a role needs `CREATEROLE`, which the local `tumeplay` role lacks, and Docker images are
not available here):

```sh
docker compose up -d metabase                                   # http://localhost:3001
PILOTAGE_DB_PASSWORD='<secret>' pnpm --filter @repo/pilotage role:create
METABASE_ADMIN_EMAIL=… METABASE_ADMIN_PASSWORD='<secret>' PILOTAGE_DB_HOST=postgres \
  PILOTAGE_DB_NAME=tumeplay PILOTAGE_DB_PASSWORD='<secret>' \
  pnpm --filter @repo/pilotage metabase:provision --verify
```

`DATABASE_URI=… pnpm --filter @repo/pilotage views:install` re-creates the views (ran here). The
provisioning script, its variables and the signed embedding are described in
[packages/pilotage/README.md](packages/pilotage/README.md).

## Scheduled jobs

| Job | When (UTC) | Does |
| --- | --- | --- |
| `rappels-veille` | hourly at :05 | From 9 h Guyane time, SMS reminder the day before a confirmed slot |
| `suivi-commandes` | hourly at :15 | Cancels unconfirmed orders whose link expired, marks no-shows, expires them |
| `purge` | daily at 03:30 | Idle sessions, old rate limits, phone fingerprints past retention, SMS bodies, outbox rows older than 90 days |

Payload's scheduler is not enabled: the platform cron calls each job, which runs at once on the jobs queue.

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3042/api/cron/suivi-commandes
# {"tache":"suivi-commandes","statut":"termine","ok":true,"expirees":0,"nonVenus":1,"liensExpires":0}
```

Without the bearer the endpoint answers 401, without `CRON_SECRET` 503.

## Production build and deployment

`apps/web` builds with `output: "standalone"`. `pnpm start` runs that standalone server the way the image
does (it copies `.next/static` and `public/` next to `server.js`); `next start` warns with this output and
is not the supported start. The build needs no database, but `apps/web/.env` (or the shell) must hold
syntactically valid `PAYLOAD_SECRET`, `PHONE_HASH_SECRET` and `DATABASE_URI`.

```sh
pnpm build
PAYLOAD_SECRET="$(openssl rand -base64 32)" PHONE_HASH_SECRET="$(openssl rand -base64 32)" \
  CRON_SECRET="$(openssl rand -base64 32)" DEMO_MODE=false APP_URL=http://localhost:3042 PORT=3042 \
  pnpm start
```

With the development secrets of `.env.example` the production server answers 500 and logs which
variables to change. The standalone build also copies `apps/web/.env` into its folder: never build an
artefact for deployment from a checkout whose `.env` holds real secrets.

### Production image

[apps/web/Dockerfile](apps/web/Dockerfile) prunes the workspace (`turbo prune @repo/web --docker`),
installs with the frozen lockfile, builds with throwaway placeholder secrets, and copies the standalone
output, static and public files into a `node:22-alpine` image that runs as `node`. Uploaded media go to
the `/data/media` volume (`MEDIA_DIR`); no `.env` file enters the image. Every secret is passed at run
time.

```sh
docker build -f apps/web/Dockerfile -t tumeplay-web .
docker run --rm -p 3000:3000 -v tumeplay-media:/data/media \
  -e DATABASE_URI=… -e APP_URL=https://… -e PAYLOAD_SECRET=… -e PHONE_HASH_SECRET=… -e CRON_SECRET=… \
  tumeplay-web
```

```sh
export PAYLOAD_SECRET="$(openssl rand -base64 32)" PHONE_HASH_SECRET="$(openssl rand -base64 32)"
docker compose --profile app up -d --build   # postgres + the image on :3000
```

Docker is not available in the build environment: neither command was run. Each stage was reproduced
by hand instead: `turbo prune`, `pnpm install --frozen-lockfile` on the pruned lockfile, the build with
placeholders and no reachable database, then `node apps/web/server.js` from a folder holding only the
standalone output, static and public files, with `MEDIA_DIR` outside it (pages, admin, health, media and
cron answered). `docker compose config` validates the compose file.

Pending migrations are applied when the server first initialises Payload. Seeding (`pnpm db:seed`) needs
the sources and is run from a checkout against the target database; it creates demonstration référents
and staff accounts that must be replaced before a launch. Everything else to settle before going live is
in [docs/guides/production-checklist.md](docs/guides/production-checklist.md).

## CI

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every pull request: `lint` (oxlint, oxfmt
check), `check-types`, `unit`, `integration` (PostgreSQL 16 service; fails when a test was skipped,
through [scripts/assert-no-skipped-tests.mjs](scripts/assert-no-skipped-tests.mjs)), `build` (no database)
and `e2e` (PostgreSQL service, Chromium, report uploaded). GitHub only reads workflows from the
repository root: the file becomes active when this folder becomes its own repository. Until then it is
inert, and its commands are run by hand.

Renovate ([renovate.json](renovate.json)) groups minor and patch updates weekly and opens one PR per
major; `minimumReleaseAge` in `pnpm-workspace.yaml` keeps versions younger than a day out of the lockfile.

## Documentation

- [GLOSSARY.md](GLOSSARY.md) — the domain language.
- [QUALITY.md](QUALITY.md) — test tiers, quality gates, accessibility target.
- [docs/adr/](docs/adr) — architecture decision records.
- [docs/guides/demo.md](docs/guides/demo.md) — five-minute demonstration (French).
- [docs/guides/production-checklist.md](docs/guides/production-checklist.md) — before a real launch.
- [apps/web/README.md](apps/web/README.md) and each `packages/*/README.md` — per-workspace details.
