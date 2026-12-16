# Pilotage through SQL views in a dedicated schema, Metabase read-only

Status: accepted — 2026-12-15

## Context

The team, the CeGIDD and the ARS must steer the service (orders by commune and age band, came / no-show
rate, exchanges and orientations, stock, alerts) without ever seeing who ordered.

## Decision

- The steering data are SQL views in schema **`pilotage`**: `v_sessions`, `v_quiz`, `v_questions`,
  `v_commandes`, `v_remises`, `v_stocks`, `v_referents`, `v_alertes`. None exposes a first name, phone
  number, fingerprint, token, e-mail, SMS body or free-text note; an integration test checks the columns.
- The views are installed by a hand-written migration and can be re-created with
  `pnpm --filter @repo/pilotage views:install`. Their own schema keeps them out of the way of Payload's
  schema management of `public`.
- The back-office view `/admin/pilotage` (roles `admin` and `pilotage`) reads the same views: KPI tiles,
  bars with their numbers written, tables and alerts, over 7 / 30 / 90 days.
- **Metabase** (`metabase/metabase:v0.66.1`, tracking and update checks off) connects with a role created
  by `role:create`: read-only transactions, 30 s statement timeout, `SELECT` on schema `pilotage` only, no
  privilege on `public`. `metabase:provision` creates the collection, one native question per view and the
  dashboard idempotently; the dashboard can be embedded, signed, in `/admin/pilotage`.

## Consequences

- A migration that drops or retypes a column read by a view must drop schema `pilotage` and re-create the
  views.
- Order codes of active orders are visible to the `pilotage` role and Metabase; a code is what the young
  person shows at pick-up, so it partly acts as a pick-up credential (open point).
- Metabase is optional: the app's own view covers the validated indicators.

## Alternatives rejected

- **Metabase on the application tables** — one wrong question would expose personal columns.
- **A separate analytics database fed by ETL** — more moving parts for the volume of the service.
- **Views in `public`** — Payload's dev schema push drops unknown objects there.
