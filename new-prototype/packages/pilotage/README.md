# @repo/pilotage

Anonymous steering data for TuMePlay Guyane: SQL views, a read-only PostgreSQL role, typed query
helpers for the `/admin/pilotage` view, and the Metabase provisioning script.

## SQL views (schema `pilotage`)

| View          | One row per                                    |
| ------------- | ---------------------------------------------- |
| `v_sessions`  | anonymous young person session (no identifier) |
| `v_quiz`      | day × theme × age band (started / finished)    |
| `v_questions` | quiz question (answers, success rate, ratings) |
| `v_commandes` | order (status, dates, commune, référent, delays, flags, SMS counts) |
| `v_remises`   | fact recorded at a box hand-over (duration, topic, orientation…) |
| `v_stocks`    | référent × product                             |
| `v_referents` | référent (last login, slots, hand-overs, low stock) |
| `v_alertes`   | alert (unanswered order, low stock, inactive référent, flagged order) |

No view exposes a first name, phone number, fingerprint, token, e-mail, SMS body or free-text note
(`FORBIDDEN_COLUMN_PATTERNS`, checked by `apps/web/tests/integration/pilotage-views.test.ts`). Dates
are `timestamptz`; the `jour_*` columns are local days in Guyane time (`America/Cayenne`).

The views live in their own schema because the Payload dev schema push drops unknown objects in
`public`.

- **Installed by** the Payload migration `apps/web/src/migrations/20261215_220000_pilotage_views.ts`
  (`pnpm db:migrate` from the repository root).
- **Re-created by** `DATABASE_URI=… pnpm --filter @repo/pilotage views:install` (idempotent; existing
  grants to the read-only role are kept by the default privileges).

> A migration that drops or retypes a column read by a view fails with “cannot alter type of a column
> used by a view”. Drop the views first (`drop schema pilotage cascade`) in that migration, then run
> `views:install` (or re-run `installViewsSql()` at the end of the migration). With `DATABASE_PUSH=true`
> (development) the same applies: re-run `views:install` after a schema change.

## Read-only role

```sh
PILOTAGE_DB_PASSWORD='<at least 16 characters, from your secret store>' \
DATABASE_URI=postgresql://owner@host:5432/tumeplay \
pnpm --filter @repo/pilotage role:create
```

| Variable                      | Meaning                                                        |
| ----------------------------- | -------------------------------------------------------------- |
| `PILOTAGE_DB_PASSWORD`        | password of the role (required, never stored in the repository) |
| `PILOTAGE_DB_USER`            | role name, default `pilotage_lecture`                          |
| `PILOTAGE_ADMIN_DATABASE_URI` | connection allowed to create roles (default `DATABASE_URI`)    |
| `PILOTAGE_VIEWS_OWNER`        | owner of the views (default: user of `DATABASE_URI`)           |

`PILOTAGE_ADMIN_DATABASE_URI` must be allowed to create roles (`CREATEROLE` or superuser); the
application's own role usually is not. When PostgreSQL refuses a statement, the printed error includes
the SQL, password included: run the script where its output is not logged.

The role can log in and connect, has `default_transaction_read_only`, a 30 s statement timeout,
`search_path=pilotage`, `SELECT` on the `pilotage` schema only, and no privilege on `public`.
Re-running the script updates the password and grants.

## Metabase

`docker-compose.yml` pins `metabase/metabase:v0.66.1` with anonymous tracking and update checks off
(`docker compose up -d metabase`, then http://localhost:3001).

`metabase/provision.ts` waits for `/api/health`, completes the first-run setup with the setup token
(or logs in), connects the database with the read-only role, then creates or updates the collection
“Pilotage TuMePlay Guyane”, one native SQL question per view (`metabase/questions.ts`) and the
dashboard “Tableau de pilotage TuMePlay Guyane”. A second run changes nothing.

```sh
METABASE_URL=http://localhost:3001 \
METABASE_ADMIN_EMAIL=pilotage@example.org METABASE_ADMIN_PASSWORD='<secret>' \
PILOTAGE_DB_HOST=postgres PILOTAGE_DB_PORT=5432 PILOTAGE_DB_NAME=tumeplay \
PILOTAGE_DB_USER=pilotage_lecture PILOTAGE_DB_PASSWORD='<secret>' \
pnpm --filter @repo/pilotage metabase:provision --verify
```

| Variable                   | Meaning                                                                   |
| -------------------------- | ------------------------------------------------------------------------- |
| `METABASE_URL`             | default `http://localhost:3001`                                           |
| `METABASE_ADMIN_EMAIL` / `METABASE_ADMIN_PASSWORD` | admin account (created on the first run)          |
| `METABASE_SITE_NAME`       | default “TuMePlay Guyane – pilotage”                                      |
| `PILOTAGE_DB_*`            | connection **as seen from Metabase** (`HOST` is `postgres` inside compose); `PILOTAGE_DB_SSL=true` for TLS |
| `METABASE_EMBED_SECRET`    | optional, 64 hex characters: enables static embedding and the dashboard's embedding |
| `METABASE_WAIT_SECONDS`    | how long to wait for `/api/health`, default 300                           |

`--verify` runs every question (each must return rows) and checks that the read-only role is refused
on `public.commandes`. The script prints `METABASE_DASHBOARD_ID`.

### Embedding in `/admin/pilotage`

Set `METABASE_SITE_URL`, `METABASE_EMBED_SECRET` (same value as above) and `METABASE_DASHBOARD_ID` in
the web app's environment. The view then signs a 10-minute token and shows the dashboard in an
iframe; without these variables the section is hidden.

## Scheduled jobs

The web app runs three tasks on Payload's jobs queue (`apps/web/src/jobs`):

| Task              | Schedule (UTC)  | Does                                                                 |
| ----------------- | --------------- | -------------------------------------------------------------------- |
| `rappels-veille`  | hourly at :05   | from 9 h (Guyane time), SMS reminder the day before a confirmed slot |
| `suivi-commandes` | hourly at :15   | cancels unconfirmed orders whose link expired, marks no-shows, expires them |
| `purge`           | daily at 03:30  | deletes idle sessions, old rate limits and outbox rows older than 90 days, erases old fingerprints and SMS bodies |

The schedules only enqueue jobs when Payload's scheduler runs (`/api/payload-jobs/handle-schedules`
then `/api/payload-jobs/run`, or `jobs.autoRun` on a long-lived server; neither is enabled here). In
production, call the cron endpoint from the platform scheduler (Clever Cloud cron, GitHub Actions…)
at the times above; each call queues the task on the same jobs queue and runs it at once:

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<app>/api/cron/suivi-commandes
```

The answer is `{ "tache": …, "statut": "termine" | "echec", …counters }`. Without `CRON_SECRET` the
endpoint answers 503.

## Demo activity

`pnpm db:seed:demo` (after `db:seed`) adds deterministic fictitious sessions, quiz
activity and orders in every status so that the dashboard and Metabase have something to show. It
refuses to run with `NODE_ENV=production` and does nothing when orders already exist.
