# @repo/web

The TuMePlay Guyane application: Next.js 16 (App Router) with Payload CMS 3 embedded, on PostgreSQL 16.
It serves the site jeunes, the espace référent (`/referent`), the back-office (`/admin`, with the steering
view `/admin/pilotage`), Payload's REST API (`/api`, staff only), `/api/health` and `/api/cron/<job>`.
Setup, environment variables and deployment are in the root `README.md`.

## Layout

| Path | Content |
| --- | --- |
| `src/app/(frontend)/(jeunes)` | Site jeunes: accueil, `bienvenue`, `themes/[slug]`, `themes/[slug]/quiz`, `commande/*`, `c/[jeton]` (SMS link), annex pages |
| `src/app/(frontend)/referent` | Espace référent: `(auth)` login and password reset, `(espace)` dashboard, orders, hand-over, slots, stock, account |
| `src/app/(payload)` | Payload admin and REST routes (generated layout, `admin/importMap.js`) |
| `src/app/api` | `health`, `cron/[job]` |
| `src/proxy.ts` | Onboarding redirect and `?via=CODE` capture (Next 16 proxy, formerly middleware) |
| `src/server` | Server-only services: orders (`commandes/`), quiz, session, référent, rate limits, crypto, notifications, pilotage |
| `src/collections`, `src/globals` | Data model (French slugs); `access`, `fields`, `hooks` beside them |
| `src/jobs` | `rappels-veille`, `suivi-commandes`, `purge` on Payload's jobs queue |
| `src/lib` | Helpers shared by server and admin code (`texte-libre.ts`: personal data in free text) |
| `src/components` | `shell`, `contenus`, `quiz`, `commande`, `referent`, `admin` |
| `src/migrations` | Schema history (generated `*.json` snapshots, hand-written SQL where needed) |
| `src/seed` | `index.ts` (accounts, settings, legacy snapshot, network), `demo-activite.ts` |
| `tests/unit`, `tests/integration` | vitest projects `unit:web` and `integration:web` |

Server Actions and route handlers validate their input and call a service of `src/server`, which returns
`{ ok: true, … } | { ok: false, code, message }` with the French message shown to the user. Public pages
read through Payload's Local API, never REST.

## Scripts

Run from this folder (root equivalents in the root `README.md`):

| Script | Does |
| --- | --- |
| `pnpm dev` | `next dev --port 3000` |
| `pnpm build` | `next build` (standalone output; no database needed) |
| `pnpm check-types` | `next typegen` then `tsc7 --noEmit` |
| `pnpm db:migrate` | `payload migrate` |
| `pnpm db:migrate:create <name>` | New migration from the schema diff (asks before writing an empty one) |
| `pnpm generate:types` / `pnpm generate:importmap` | Regenerate `src/payload-types.ts` / the admin import map |
| `pnpm db:seed` / `pnpm db:seed:demo` | Idempotent seed / fictitious activity (refused in production) |
| `pnpm db:reset` | Drop schemas `public` and `pilotage` of a local `tumeplay*` database, empty the media folder |

Use the root `pnpm start` for production: `next start` (this package's `start`) warns with the standalone
output.

A second dev server from the same checkout needs its own build folder, port and URL:

```sh
NEXT_DIST_DIR=.next-mine APP_URL=http://localhost:3042 pnpm exec next dev --port 3042
```

`APP_URL` matters: Payload's CSRF/CORS allow-list is `[APP_URL]`, and référent Server Actions lose their
session on another origin.

## Tests

```sh
pnpm vitest run --project 'unit:web'                                     # from the repository root
TEST_DATABASE_URI=postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_test \
  pnpm vitest run --project 'integration:web'
```

The integration harness (`tests/integration/global-setup.ts`, `setup.ts`) refuses a database whose name
does not end with `_test`, drops its `public` schema at the start of the run and lets Payload push it;
files run one at a time on that database. Factories are in `tests/integration/factories.ts`.
