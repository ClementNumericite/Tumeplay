# QUALITY — TuMePlay Guyane

What "good enough to ship" means for this monorepo: the test tiers and what each one proves, the gates a
change must pass, and the accessibility target. The commands are in `README.md`.

## Quality gates

| Gate | Where | Fails when |
| --- | --- | --- |
| Pre-commit | lefthook (`pnpm exec lefthook install`) | `oxlint --fix` cannot fix a staged file; `oxfmt` reformats and restages |
| `lint` | CI | `pnpm lint` reports a diagnostic, `pnpm format:check` finds an unformatted file |
| `check-types` | CI | `tsc` (strict) fails in any package |
| `unit` | CI | a unit test fails |
| `integration` | CI, PostgreSQL 16 service | a test fails, **or any test was skipped** (`scripts/assert-no-skipped-tests.mjs`) |
| `build` | CI, no database | `next build` fails or the standalone `server.js` is missing |
| `e2e` | CI, PostgreSQL 16 service, Chromium | a browser scenario fails (report and failure screenshots uploaded) |

A schema change ships with its migration and regenerated types (`CLAUDE.md`). A change of behaviour ships
with the test that would have caught its absence; a bug fix comes with a test that fails without it.

The CI workflow becomes active when this folder becomes its own repository; until then the same commands
are run by hand before a commit.

## Test tiers

Tier name = vitest project prefix = folder = CI job = root script.

### `unit` — `pnpm test:unit`

Pure logic, no database, no network, deterministic (time and randomness are parameters).

- `@repo/domain`: every business rule, exhaustively — phone normalisation (overseas prefixes),
  first names, order codes, Guyane time and French date formats, weekly slots and closures, order state
  transitions and refunds, the delay between two boxes, no-show and expiry dates, quiz draw and answer
  evaluation, points, box lines per booklet language and the sur-mesure selection, stock and alert
  thresholds.
- `@repo/ui`: every primitive renders with its labels, ARIA wiring and states; `typo()`; colour
  contrast of every token pair of the four theme scopes at WCAG AA; the modal's behaviour in a DOM.
- `@repo/pilotage`: view and role SQL, the Metabase question set and dashboard layout, configuration.
- `@repo/legacy-import`: restore allow-list filtering, text conversion, question and box mapping, the
  privacy lint, the media downloader (against a local server), the snapshot schema.
- `apps/web`: environment validation, SMS templates (GSM-7, one segment), rich-text conversion.

Proves that the rules are right in isolation. Does not prove that the app applies them.

### `integration` — `pnpm test:integration`

A real PostgreSQL database (`TEST_DATABASE_URI`, name ending in `_test`), the Payload Local API and the
server services, no browser.

- Orders: one active order per number (unique index), the delay rule inside the order transaction
  (including a race against a concurrent hand-over), slot capacity under concurrent orders, points spent
  once, the SMS link (hashed token, expiry, explicit confirmation), the daily SMS budget, erasure after
  hand-over, expiry and cancellation.
- Quiz: no right answer before answering, only the current question accepted, points credited
  atomically, anonymous answer events.
- Espace référent: isolation (a référent never reads another référent's order), unconfirmed orders
  invisible, hand-over with every field error at once, free text refusing phone numbers and e-mails,
  login throttling without account enumeration, REST login and password reset closed.
- Access: no collection is readable anonymously; the `pilotage` role never receives personal fields.
- Back-office status changes go through the same state core as the services.
- Jobs: reminders, no-shows, expiry, purge and retention periods; the cron endpoint's authentication.
- Pilotage: the SQL views expose no personal column and count what they should.
- Legacy import: restore with an allow-list from a real `pg_dump` archive, truncated archives, extraction
  on invented legacy rows (needs `pg_dump` / `pg_restore` 16 and `CREATEDB`).

Proves that the services enforce the rules against the real schema, including under concurrency.

### `e2e` — `pnpm test:e2e`

`packages/e2e` (Playwright, Chromium) builds the app, migrates and seeds its own database
(`tumeplay_e2e`), starts the production server and drives it as a user: the young person's journey to a
confirmed order through the demonstration SMS link, the référent's hand-over, the back-office. A
`data-testid` used by a spec is a contract.

Proves that the screens, the server and the database work together as the product owner described.

## Accessibility target

**RGAA 4.1 / WCAG 2.1 level AA** on the site jeunes and the espace référent, mobile first (390 px
reference) up to desktop (1280 px). The Payload back-office is a third-party UI and outside this target.

- Every form control has a bound label; descriptions and errors are linked with `aria-describedby` and
  `aria-invalid`; on a failed submit the first error is focused.
- Text contrast ≥ 4.5:1 (checked by unit test for every token pair), visible focus on every
  interactive element, touch targets ≥ 44 px.
- `lang="fr"`, one `h1` per page, landmarks, `aria-live` status messages, dialogs that trap and restore
  focus, `prefers-reduced-motion` honoured.
- The main paths work without JavaScript where they can (quiz steps, order confirmation from the SMS
  link); where they cannot (box details dialog, feedback dialog) it is a known gap.
- French typography through `typo()` so screen readers and line breaks behave (no-break spaces before
  `? ! : ;`, ranges kept on one line).

Checked with axe-core (WCAG 2.1 A/AA rules) on the main screens at 390 and 1280 px, and by keyboard and
screenshot review. No full RGAA audit by an accredited auditor has been done: it belongs on the
production checklist.

## Privacy as a quality attribute

The privacy rules of `CLAUDE.md` are tested, not only stated: integration tests check erasure, the
absence of personal columns in the `pilotage` views and REST responses, the free-text filters, and that
quiz answers are stored without a session. The legacy import refuses to read personal tables.
