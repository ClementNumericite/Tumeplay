# Production checklist

Everything to settle before real young people use the service. Each item says who decides and where it
is configured. Variables are described in `README.md`; the reasons behind the rules are in `docs/adr/`.

## SMS

- [ ] **Provider and contract.** Choose a provider able to deliver to the Guyane mobile prefixes (0694,
      0690/0691, 0696/0697, 0692/0693/0639 are mapped). Finish the `http` driver adapter
      (`apps/web/src/server/notifications/drivers.ts`) to its API: it posts generic JSON today.
- [ ] `SMS_DRIVER=http`, `SMS_HTTP_URL`, `SMS_HTTP_TOKEN` (the app refuses to start the driver when one is
      missing).
- [ ] **Sender** `SMS_SENDER`: an alphanumeric sender registered with the provider; check that replies
      are not expected.
- [ ] Check the bodies render on real handsets (GSM-7, no accents, one segment for the link SMS).
- [ ] Set **Paramètres → SMS et sécurité**: link validity, SMS per number per day, orders per IP per day,
      and the **daily SMS budget** `plafondSmsParJour` (default 300) from the contract's volume.
- [ ] Decide whether the reminder SMS may replace the confirmation link (today it issues a new link;
      the first one then reads "Ce lien n'est plus valable").

## Secrets and modes

- [ ] Generate `PAYLOAD_SECRET`, `PHONE_HASH_SECRET`, `CRON_SECRET` (`openssl rand -base64 32`), store
      them in the platform's secret store, never in a file of the repository or the image.
- [ ] `PHONE_HASH_SECRET` is permanent: rotating it orphans every phone fingerprint (delay rule, counts).
      Keep it in the backup of secrets.
- [ ] `DEMO_MODE=false`, `ALLOW_DEMO_IN_PRODUCTION` unset. The app refuses `DEMO_MODE` and the
      `dev-only-` secrets of `.env.example` with `NODE_ENV=production`.
- [ ] `APP_URL` = the public HTTPS origin (SMS links, CSRF/CORS allow-list).
- [ ] `SMTP_URL` and `EMAIL_FROM`: without `SMTP_URL` no e-mail leaves the server (référent alerts by
      e-mail, password-reset links); only the recipient and subject are logged.
- [ ] Do not build the deployed artefact from a checkout whose `apps/web/.env` holds real secrets: the
      standalone output copies that file. The image (`apps/web/Dockerfile`) contains none.

## Network, proxy and headers

- [ ] Run behind **exactly one** reverse proxy that writes `X-Forwarded-For`, with `TRUST_PROXY=true`:
      the last hop is read as the client address. Without it there is no per-IP limit at all. Behind two
      proxies (CDN + load balancer) every client would share one address: that needs a configurable
      number of trusted hops first.
- [ ] HTTPS only, with **HSTS** at the platform.
- [ ] A **Content-Security-Policy** at the platform or in `next.config.ts` (none today; React blocks
      `javascript:` links and uploads exclude SVG/HTML, but a CSP adds defence in depth). The app already
      sends `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and
      `Permissions-Policy`; the SMS-link page uses `same-origin`.
- [ ] `/api/health` for the platform's health check (200 when the database answers, 503 otherwise).

## Storage and backups

- [ ] `MEDIA_DIR` on persistent storage (the image declares the `/data/media` volume): uploads must
      survive a redeployment.
- [ ] Database backups (daily, retained per the data-protection policy) and a tested restore.
- [ ] Backups of `MEDIA_DIR`.
- [ ] Migrations: pending migrations run at start-up; run `pnpm db:migrate` from a checkout first when a
      release carries a migration, to see it succeed before the new code serves traffic.

## Scheduled jobs

- [ ] Platform cron calling, with `Authorization: Bearer $CRON_SECRET`:
      `POST /api/cron/rappels-veille` hourly at :05, `POST /api/cron/suivi-commandes` hourly at :15,
      `POST /api/cron/purge` daily at 03:30 UTC. Alert on a non-200 answer (`"statut": "echec"`).

## Accounts and data

- [ ] Seed the production database from a checkout (`pnpm db:seed` with a strong `SEED_PASSWORD`), then
      **delete the five demonstration référents** ("(démonstration)") and their stock, and replace the
      three demonstration staff accounts with named accounts. Never run `db:seed:demo` there (it refuses
      `NODE_ENV=production`).
- [ ] Create the real référents, their slots, closures and stock; train them on the espace référent.
- [ ] Real relais codes (peer educator groups, partners) and their QR codes.
- [ ] **Quartier lists** of Saint-Laurent-du-Maroni, Mana and Apatou to be confirmed with the mairies
      (the seed holds a provisional list).
- [ ] **Lieux utiles**: replace the demonstration entries; check phone numbers and opening hours.
- [ ] Review the legacy content flagged by the snapshot's privacy lint (association phone numbers, one
      contact e-mail) and the editorial findings (wrong answers flagged neutral, questions without their
      related content) before publishing.
- [ ] **Media import**: run `fetch-media` against the legacy host, then seed a fresh database (the seed
      attaches files only when it creates records), or upload the media in the back-office.
- [ ] **Suriname numbers** (+597): refused today; decide whether the service must accept them.
- [ ] `emailContact` and the contact page.

## Retention and legal

- [ ] **Legal texts** to validate (DPO, legal): mentions légales, charte (privacy notice written for the
      new data handling: no account, phone number erased at hand-over, fingerprint kept
      `dureeConservationEmpreinteJours`), the SMS consent sentence of the order recap.
- [ ] Retention settings in **Paramètres**: `dureeConservationEmpreinteJours` (default 365, never shorter
      than the delay between two boxes), `delaiExpirationJours`; fixed in code: idle sessions 180 days,
      outbox rows 90 days, SMS bodies 7 days.
- [ ] Record of processing (RGPD) and the data processing agreements with the host, the SMS provider and
      the e-mail provider.
- [ ] An RGAA audit of the site jeunes and the espace référent, and the accessibility statement.

## Pilotage and Metabase

- [ ] Create the read-only role with a generated `PILOTAGE_DB_PASSWORD`
      (`pnpm --filter @repo/pilotage role:create`, from a connection allowed to create roles).
- [ ] Metabase with its own application database, an admin account with a strong password
      (`METABASE_ADMIN_*`, not a shared mailbox), tracking and update checks off, then
      `metabase:provision --verify`. Metabase users get viewer access to the collection only.
- [ ] Optional embedding: `METABASE_SITE_URL`, `METABASE_EMBED_SECRET`, `METABASE_DASHBOARD_ID`.
- [ ] Decide whether the `pilotage` role and Metabase may see the codes of active orders (a code is what
      the young person shows at pick-up).

## Monitoring

- [ ] Uptime check on `/api/health`, error tracking on the server logs (they carry message ids, never
      numbers).
- [ ] Watch the outbox (**Suivi → Messages envoyés**) for `echec` statuses and the warning logged when
      the daily SMS budget is reached.
- [ ] Watch the steering alerts (orders without response, low stock, inactive référents, flagged orders).

## Open security points

Still true after the hardening pass; each needs a decision or a change before or soon after launch.

- [ ] Anonymous sessions are free to create: a script can farm points and trigger confirmation SMS to
      many numbers. Limits: 3 SMS per number per day, the daily budget, per-IP limits only with
      `TRUST_PROXY=true`. A CAPTCHA on the order recap is the next step if abuse appears.
- [ ] Staff login (`/api/users/login`, Payload's stock admin login) answers "locked" only for existing
      accounts after 5 failures: staff addresses can be enumerated. Référent login does not have this
      problem.
- [ ] Référent password reset: same answer for every address, but its response time may still reveal
      whether an account exists.
- [ ] The `?erreur=` and `?annulee=` parameters of the SMS-link page change the displayed message
      (cosmetic spoofing only).
- [ ] `pnpm --filter @repo/pilotage role:create`: when PostgreSQL refuses the statement, the error
      printed includes the SQL with the password. Run it in a terminal whose output is not logged, and
      fix the script before automating it.
- [ ] Order codes of active orders are visible to the `pilotage` role (REST) and in Metabase.
