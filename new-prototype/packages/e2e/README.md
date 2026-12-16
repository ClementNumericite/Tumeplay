# @repo/e2e

End-to-end tests of TuMePlay Guyane with Playwright, over a **production build** of `apps/web`.

## Run

```sh
pnpm --filter @repo/e2e exec playwright install chromium   # once per machine
pnpm test:e2e                                               # from the repository root
pnpm --filter @repo/e2e test:e2e:report                     # open the last HTML report
```

PostgreSQL must be reachable with a role allowed to create a database (the local `tumeplay` role of
`docker-compose.yml` is). Nothing else is needed: no `.env`, no running server.

## What a run does

The global setup (`src/global-setup.ts`) prepares a world of its own and never touches a developer's
data:

1. creates the database `tumeplay_e2e` if needed, then `db:reset`, `db:migrate` (never a schema push)
   and `db:seed`, with uploads in `packages/e2e/.run/media`;
2. generates throwaway secrets (`PAYLOAD_SECRET`, `PHONE_HASH_SECRET`, `CRON_SECRET`, the seeded
   accounts' password);
3. builds the application (`next build` into `apps/web/.next-e2e-prod`, `next-env.d.ts` put back
   afterwards) and starts it with `next start` on port 3041: `DEMO_MODE=true`,
   `ALLOW_DEMO_IN_PRODUCTION=true`, console SMS driver;
4. signs in once to the back-office REST API and hands the token to the workers.

The server is stopped at the end of the run. Its log and the command logs are in `.run/logs/`.

| Variable | Default | Use |
| --- | --- | --- |
| `E2E_DATABASE_URI` | `postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_e2e` | The suite's database (local host, name starting with `tumeplay`: `db:reset` refuses anything else) |
| `E2E_PORT` | `3041` | Port of the production server |
| `E2E_SKIP_BUILD` | unset | `true` reuses the previous build: local iterations only |
| `E2E_TRACE` | unset | `on` keeps a trace of every failed test (off by default: tens of MB per test) |

## Projects

| Project | Device | Specs |
| --- | --- | --- |
| `mobile` (default) | Pixel 7 at 390 × 844 | `specs/jeunes/**`, `specs/a11y/jeunes.spec.ts` |
| `desktop` | Desktop Chrome at 1280 × 800 | `specs/referent/**`, `specs/back-office/**`, `specs/a11y/pro.spec.ts` |

Times are Guyane time (`timezoneId: America/Cayenne`), the locale is `fr-FR`.

## Isolation

No test depends on another and the suite runs fully parallel. Each test creates what it needs:

- **a référent of its own** (`newReferent`), through the back-office REST API, open every day from 8 h
  to 20 h with 10 of every product: no other test books its slots or moves its stock;
- **a young person's session** (`seedSession`, `newYoungPerson`): a random cookie token whose HMAC
  fingerprint is inserted with the points and age band the test needs, so only the journey spec plays
  quizzes to reach the threshold;
- **a phone number** (`newPhone`) of the fiction range `06 39 98 10 00`–`06 39 98 49 99`, from a database
  sequence: never twice in a run, so the per-number limits (3 SMS a day, one active order) hold
  without being relaxed.

The rate limits of the application are left as they are. The only shared state a test changes is the
"délai entre deux box" setting (back-office spec), put back in a `finally`; the delay spec of the young
person checks only the hand-over date while that setting may differ.

Payload keeps an account's sessions in one array, so two logins of the same account at the same moment
can drop each other's session. The admin account therefore signs in once (global setup); specs that
need it in a browser set the `payload-token` cookie (`BackOffice.useToken`). The back-office login form
is exercised once per account.

## Layout

- `src/fixtures.ts` — the `test` to import in specs, with the fixtures above and the page objects.
- `src/quiz-page.ts`, `src/commande-tunnel.ts`, `src/referent-space.ts`, `src/back-office.ts` — page
  objects: every selector of a screen lives in one place.
- `src/scenario.ts` — small seeding helpers (référent, session, phone number, hand-over from the
  back-office, slot moved into the past for the no-show path).
- `src/a11y.ts` — `expectAccessible`: axe-core with the WCAG 2.1 A/AA rules; serious and critical
  violations fail the test, the full report is attached.
- `src/interactions.ts` — clicks that need hydration, visually hidden inputs, `shown()` for text that
  went through `typo()` (curly apostrophes, no-break spaces, a word joiner after a range dash).

Selectors are `data-testid` values (`<zone>-<element>`). Payload's own screens are reached through its
stable ids (`#field-<name>`, `#action-save`).

## Accessibility rules disabled

| Screen | Rules | Why |
| --- | --- | --- |
| `/admin` (Payload dashboard) | `label`, `aria-hidden-focus` | Payload's dashboard renders a react-select without a label whose chevron is a focusable button under `aria-hidden`; this markup belongs to Payload. The pilotage widget and view, which are the application's, are checked with every rule. |
| `/admin/collections/commandes` (Payload list view) | `label`, `color-contrast` | Payload's list view gives its row-selection checkboxes no label and draws sortable column headers in a grey below 4.5:1. Both are Payload's default styles; fixing them means overriding Payload's admin CSS and markup, which is a product decision. |
