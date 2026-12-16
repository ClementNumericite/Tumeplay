# One application: Next.js + Payload CMS + PostgreSQL

Status: accepted — 2026-12-15

The legacy service was a Strapi v3 back-end, a separate React front-end and no tool at all for référents
or for steering. The rebuild needs three tools (site jeunes, espace référent, pilotage) for a small team,
hosted on a PaaS (Clever Cloud is anticipated: `POSTGRESQL_ADDON_URI` is read), with editorial content managed by non-developers and strict
privacy rules on minors' data.

## Decision

- **One Next.js 16 application (App Router)** serves the site jeunes, the espace référent, the
  back-office, the REST API and the cron endpoints from one Node.js process (`apps/web`).
- **Payload CMS 3 is embedded in that application**: it provides the data model (collections, globals,
  access control), the French back-office at `/admin`, authentication for staff and référents, uploads,
  migrations and a jobs queue. The public pages never call REST: server code reads through Payload's
  Local API, and every rule lives in `apps/web/src/server`.
- **PostgreSQL 16** is the only store, through `@payloadcms/db-postgres` (Drizzle). Atomicity rules
  (slot capacity, one active order per number, points) use transactions, row locks, advisory locks and
  partial unique indexes in raw SQL where Payload has no primitive.
- Business rules that need no I/O live in `@repo/domain` (ADR 0002).

## Consequences

- One deployable, one database, one set of secrets; a référent action and a young person's order share
  the same transaction semantics.
- Payload's admin is a third-party UI: its look and accessibility are only partly under our control, and
  its upgrades are pinned together in the pnpm catalog (`payload`, `@payloadcms/*` at the same version).
- Payload's dev-mode schema push is not used (ADR 0011).
- The SMS provider is behind a driver interface (`console`, `http`); the provider is a later choice.

## Alternatives rejected

- **Keep Strapi and add front-ends** — Strapi v3 is end of life; the data model needed a full redesign
  anyway (phone fingerprints, state machine, hand-over facts).
- **Separate API service and front-ends** — more deployables and an HTTP boundary to secure, for a team
  and a load that do not need it.
- **A headless SaaS CMS** — content and personal data would live with a non-European processor, and the
  order rules would still need their own back-end.
