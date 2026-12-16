# Legacy content through an allow-listed restore and a versioned snapshot

Status: accepted — 2026-12-15

## Context

The legacy service's contents, quizzes and boxes must be carried over. They live in a full production
backup (Strapi v3, PostgreSQL custom-format dump) that also holds orders, contacts and accounts of
minors.

## Decision

- `@repo/legacy-import restore` restores the backup with an **allow-list**: it filters `pg_restore
  --list` so that only the data of editorial tables (themes, contents, questions and answers, products,
  boxes, settings, upload metadata) is restored; every other table is created empty. It refuses a
  non-empty target and detects truncated archives.
- `extract` reads the published Guyane rows and writes `packages/legacy-import/data/guyane.snapshot.json`:
  a deterministic, zod-validated snapshot (plain text, merged booklet languages, remapped related
  contents) with a privacy lint listing every e-mail address and phone-like number for human review.
- The snapshot is **committed**. The web seed reads only the snapshot, idempotently (`legacyId` / `slug`
  as keys); it never connects to the legacy database. Référents and every personal table are never
  imported.
- `fetch-media` downloads the media files the snapshot references from the legacy host into a
  git-ignored folder, which the seed picks up when present.

## Consequences

- Any developer, CI and the e2e suite seed real content without the backup.
- The backup stays on the machine that restores it and is deleted afterwards.
- Media files are not in the repository; without them contents show a designed fallback.
- A re-extraction is a reviewed diff of the snapshot.

## Alternatives rejected

- **Restoring the whole backup and selecting from it** — personal data would sit in a developer
  database.
- **Importing straight from the legacy database at seed time** — every environment would need the
  backup.
- **Re-typing the content in the new back-office** — 333 contents and 227 questions.
