# @repo/domain

Pure business rules of TuMePlay Guyane: plain TypeScript, no dependency, no I/O. Every function
takes its inputs explicitly (current time, random source, settings), so it is deterministic and
unit-tested. The package is consumed as TypeScript source (no build step).

```ts
import { normalizePhone, upcomingSlots } from "@repo/domain";
```

## Modules

| Module          | Rules                                                                                  |
| --------------- | -------------------------------------------------------------------------------------- |
| `age.ts`        | Age bands and which ones may order a box                                               |
| `phone.ts`      | French mobile numbers: normalisation to E.164 (overseas prefixes), masking, formatting |
| `prenom.ts`     | First name or nickname validation                                                      |
| `order-code.ts` | Order codes `TMP-XXXX`: generation and normalisation of typed codes                    |
| `time.ts`       | Cayenne time (UTC−3, no DST): local dates, wall-clock times, French formatting         |
| `slots.ts`      | Weekly pick-up slots and closures: validation, upcoming occurrences                    |
| `orders.ts`     | Order statuses, transitions, delay between two boxes, no-show and expiry, refunds      |
| `quiz.ts`       | Question draw, answer options, answer evaluation                                       |
| `points.ts`     | Points earned per answer outcome, points still missing                                 |
| `boxes.ts`      | Box contents per booklet language, "sur mesure" selection rules                        |
| `stock.ts`      | Low-stock threshold                                                                    |
| `alerts.ts`     | Overdue orders, inactive référents                                                     |

User-facing messages are French ("tu" for young people, "vous" for référents).

Date convention: `formatDateLong` and `formatSlot` return lowercase text for use inside a sentence
("prochain créneau : mercredi 16 décembre…"); wrap them in `capitalizeFirst` where a date starts a line
or a label. `formatClock("17:00")` gives "17 h 00". SMS bodies keep their own unaccented wording.

## Tests

From the repository root:

```sh
pnpm --filter @repo/domain check-types
pnpm vitest run --project 'unit:domain'
pnpm exec oxlint packages/domain
pnpm exec oxfmt --check packages/domain
```

One test file per module in `tests/unit/`.
