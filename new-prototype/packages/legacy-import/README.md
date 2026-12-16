# @repo/legacy-import

Imports the editorial content of the legacy TuMePlay service (Strapi v3, PostgreSQL) for the
**Guyane** zone into a validated, deterministic snapshot, `data/guyane.snapshot.json`. The web
app's seed loads that snapshot (`loadSnapshot()`); it never touches the legacy database.

```
legacy backup (custom-format dump)
  -> restore   (allow-list: editorial tables only, every other table restored empty)
  -> extract   (zone "guyane", published rows only)  -> data/guyane.snapshot.json
  -> fetch-media (optional, from the legacy site)    -> data/media/<legacyId><ext>
```

## Privacy rules

The production backup holds personal data of minors. These rules are not negotiable:

- The backup file itself never enters the repository and is never copied anywhere else than the
  machine that restores it. Delete it once the snapshot is generated.
- `restore` only restores **data** of the allow-listed editorial tables (`ALLOW_LIST` in
  `src/restore/toc.ts`): `environnements`, `themes`, `contents`, `questions`,
  `questions_components`, `responses`, `AnswerTexts`, `answer`, `produits`, `box`,
  `box_components`, `components_stocks_box_produits`, `box-dynamic`, `box-dynamic_components`,
  `components_stocks_box_produit_sur_mesures`, `settings`, `upload_file`, `upload_file_morph`.
  The structure of every other table is restored, empty.
- Personal or secret tables are never read and never exported: `order`, `order_components`,
  `components_commandes_*`, `contact`, `Feedback`, `users-permissions_user`,
  `strapi_administrator`, `strapi_users_roles`, `utilisateurs_mobiles`, `referents*`,
  `referent_surveys`, `quiz_first_tries`, `quiz_times`, `responses_mobiles`, `reponses`,
  `sextus_histories`, `core_store`, `strapi_webhooks`, `strapi_permission`, `strapi_role`,
  `users-permissions_*`. Référents are not imported: they are created in the new back-office.
- The snapshot holds editorial content only. The extractor runs a privacy lint over every text it
  writes and lists each e-mail address and phone-like number (8+ digits). Public helplines and
  association numbers are legitimate but must be reviewed by a human; `--strict` refuses to write
  the snapshot when an e-mail address is found.
- Test fixtures (`tests/fixtures/legacy-sample.sql`) are invented rows.

## Restore a backup

The target must be an existing **empty** database (the command refuses a non-empty one unless
`--force-clean`, which drops and recreates the dump's objects before restoring them).

```sh
createdb -h 127.0.0.1 -U legacy legacy_full
export LEGACY_DATABASE_URI=postgresql://legacy:<password>@127.0.0.1:5432/legacy_full
pnpm --filter @repo/legacy-import restore -- --dump /path/to/dump-tumeplay.sql --database "$LEGACY_DATABASE_URI"
```

It runs `pg_restore --list`, comments out the `TABLE DATA` entries of tables outside the
allow-list (allow-listed names match the `public` schema only; large objects, other data entries
and any line carrying a dump id that is not a well-formed entry are commented out too), then `pg_restore --no-owner --no-privileges --use-list` (no shell, the password goes
through `PGPASSWORD`, never on the command line). It prints the row count of every allow-listed
table, names the empty ones and exits 1 when `pg_restore` failed. A truncated archive (an
interrupted download) is reported as `ERROR: the archive is truncated (unexpected end of file)`:
get a complete backup, a partial one silently loses whole tables.

`pnpm` echoes the arguments of a script: pass the URI through `LEGACY_DATABASE_URI` (or run
`pnpm exec tsx src/cli.ts ...` from this directory) to keep a password out of your terminal log.
The CLI itself never prints a password.

### Through `docker compose` (no PostgreSQL client on the host)

```sh
docker compose cp /path/to/dump-tumeplay.sql postgres:/tmp/legacy.dump
docker compose exec -T postgres pg_restore --list /tmp/legacy.dump \
  | pnpm --filter @repo/legacy-import exec tsx src/cli.ts filter-toc > /tmp/allow.toc
docker compose cp /tmp/allow.toc postgres:/tmp/allow.toc
docker compose exec -T postgres createdb -U tumeplay legacy
docker compose exec -T postgres pg_restore --no-owner --no-privileges -U tumeplay -d legacy \
  --use-list /tmp/allow.toc /tmp/legacy.dump
docker compose exec -T postgres rm /tmp/legacy.dump /tmp/allow.toc
rm /tmp/allow.toc
```

Then extract with `--database postgresql://tumeplay:<password>@127.0.0.1:5432/legacy` (the port
published by the compose file). The extractor fails, naming the tables, if the restore was partial.

## Extract the snapshot

```sh
LEGACY_DATABASE_URI=postgresql://legacy:<password>@127.0.0.1:5432/legacy_full \
  pnpm --filter @repo/legacy-import extract
# options: --out <file> (default data/guyane.snapshot.json), --zone guyane, --strict
```

Relative `--out` paths are resolved from this package directory when run through `pnpm --filter`.
The report lists the counts, every skipped row with its reason, warnings (dropped external links,
related contents remapped or dropped, neutral flags ignored...) and the privacy-lint findings.
Running it twice on the same database produces a byte-identical file.

Rules applied (zone `environnements.slug = 'guyane'`, published rows only):

- **themes**: `ordre` follows the live home page ("Découvre ton corps", "Explore ta sexualité",
  "Les premières fois", others by id, "SOS à qui t'adresser" last); `quizActif` = `display_quiz`.
- **contenus**: Markdown/HTML converted to plain text (a blank line separates paragraphs, a
  single newline is a line break; lists become `• `, links become `text (url)`); rows empty after
  conversion are skipped; `lienExterne` kept only when it is an http(s) URL; `ordre` = legacy id
  order within the theme (the legacy front does not sort otherwise).
- **questions**: one `responses` component with a right answer among the non-empty answers, else
  skipped. "Oui" / "Non" (+ "Je ne sais pas") becomes `oui_non` with `bonneReponse`; everything
  else (including "Vrai" / "Faux") becomes `choix` with `reponses` in A, B, C order. `neutre`
  comes from the legacy `*_neutral` flags; a "Je ne sais pas" answer is always neutral and the
  right answer never is. `contenuLieLegacyId` is kept when the related content is in the snapshot;
  a related content of another zone is remapped to the unique Guyane contenu with the same theme
  and title (reported).
- **boxes**: published, available Guyane boxes titled "La box : <Famille> (version
  française|nenge)" are merged per family: `languesLivret` lists the versions, a (produit,
  quantité) pair present in every version has `langue: null`, a pair present in one version only
  carries that version's language. Other titles stay their own box. The sur-mesure box
  (`box-dynamic`) comes last: slug `sur-mesure`, 4 products to choose, at most 2 of each.
- **produits**: only those used by a kept box or offered by the sur-mesure box
  (`disponibleSurMesure`).
- No fallback: if a required table has no row the extraction fails and names it.

## Fetch the media files

```sh
pnpm --filter @repo/legacy-import fetch-media -- --base-url https://<legacy backend origin> --out data/media
```

Downloads every media file referenced by the snapshot (`url` is relative, `/uploads/...`) to
`<out>/<legacyId><ext>`, skips files already present, runs 4 downloads at a time
(`--concurrency`) and lists the failures (exit 1 if any). `data/media/` is git-ignored. This
command is unit-tested against a local HTTP server only: the legacy host was not reachable from
the machine that built it, so it has **not** been run against the real host.

The app's seed (`pnpm db:seed`) attaches a file from `data/media/` only when it creates the record
and skips files that are absent, so fetch the media **before** the first seed; on a database that
was already seeded, `pnpm db:reset && pnpm db:migrate && pnpm db:seed` (with your own `MEDIA_DIR`).

## Snapshot format (version 1)

Validated by `legacySnapshotSchema` (zod, exported with the TypeScript types). French field names
are those of the new data model.

```ts
type MediaRef = { legacyId: number; url: string; nom: string; alt: string | null; mime: string | null; largeur: number | null; hauteur: number | null };
type LegacySnapshot = {
  version: 1;
  parametres: { pointsBonneReponse: number; pointsMauvaiseReponse: number; pointsReponseNeutre: number };
  themes: { legacyId; titre; slug; ordre; quizActif; image: MediaRef | null; audio: MediaRef | null }[];
  contenus: { legacyId; themeLegacyId; titre; texte; lienExterne: string | null; image; audio; ordre }[];
  questions: { legacyId; themeLegacyId; enonce; type: "oui_non" | "choix"; bonneReponse: "oui" | "non" | null;
               reponses: { libelle; correcte; neutre }[]; explication; contenuLieLegacyId: number | null;
               image; audioQuestion; audioReponse }[];
  produits: { legacyId; nom; description: string | null; image; disponibleSurMesure }[];
  boxes: { legacyIds: number[]; titre; slug; description: string | null; type: "thematique" | "sur_mesure";
           themeLegacyId: number | null; languesLivret: ("fr" | "nenge")[]; nbProduitsAuChoix: number | null;
           maxParProduit: number | null; contenu: { produitLegacyId; quantite; langue: "fr" | "nenge" | null }[];
           image; ordre }[];
};
```

```ts
import { loadSnapshot } from "@repo/legacy-import";
const snapshot = loadSnapshot(); // the committed data/guyane.snapshot.json, validated
```

## Producing a small content-only backup

Ask whoever holds the production database for a dump without personal data instead of a full one:

```sh
pg_dump --format=custom --no-owner --no-privileges \
  --exclude-table-data='public.mots' \
  --exclude-table-data='public."order"' --exclude-table-data='public.order_components' \
  --exclude-table-data='public.components_commandes_*' --exclude-table-data='public.contact' \
  --exclude-table-data='public."Feedback"' --exclude-table-data='public.users-permissions_*' \
  --exclude-table-data='public.strapi_administrator' --exclude-table-data='public.strapi_users_roles' \
  --exclude-table-data='public.strapi_permission' --exclude-table-data='public.strapi_role' \
  --exclude-table-data='public.strapi_webhooks' --exclude-table-data='public.core_store' \
  --exclude-table-data='public.utilisateurs_mobiles' --exclude-table-data='public.referent*' \
  --exclude-table-data='public.components_referents_*' --exclude-table-data='public.quiz_first_tries' \
  --exclude-table-data='public.quiz_times' --exclude-table-data='public.responses_mobiles' \
  --exclude-table-data='public.reponses' --exclude-table-data='public.sextus_histories' \
  --file tumeplay-contenus.dump "$PRODUCTION_DATABASE_URI"
```

The restore allow-list still applies to such a dump.

## Development

```sh
pnpm --filter @repo/legacy-import check-types
pnpm vitest run --project 'unit:legacy-import'
pnpm vitest run --project 'integration:legacy-import'   # needs TEST_DATABASE_URI (default postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_test)
```

The integration tests create a uniquely named schema (extractor) and temporary databases
(restore: needs `pg_dump`, `pg_restore` and the CREATEDB privilege), load
`tests/fixtures/legacy-schema.sql` (DDL from `pg_dump --schema-only` of the real tables) and the
invented rows, and drop everything afterwards. They are skipped with a console message when the
database is unreachable.
