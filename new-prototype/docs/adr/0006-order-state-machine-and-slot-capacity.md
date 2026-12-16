# Order state machine and slot capacity under concurrency

Status: accepted — 2026-12-15

## Context

An order moves through the hands of the young person, the référent, the team (back-office) and the
system (jobs). Slots have a limited number of places and orders arrive concurrently.

## Decision

- **Statuses and transitions** are defined once in `@repo/domain` (`canTransition`):
  `a_confirmer` → `confirmee` | `annulee`; `confirmee` → `remise` | `non_venu` | `annulee`;
  `non_venu` → `confirmee` (reschedule) | `remise` | `expiree` | `annulee`; `remise`, `expiree`,
  `annulee` are final.
- **One state core** (`apps/web/src/server/commandes/etat.ts`, `applyStatusChange`) applies every
  change: it locks the row (`FOR UPDATE`), checks the transition, stamps the date, records who acted
  (`jeune`, `referent`, `equipe`, `systeme`) in the history, refunds points when the rule says so (never
  for the system), erases personal data on final statuses and logs the event. Services, jobs and the
  back-office edit hook all go through it.
- **Slot capacity**: an order takes a transaction-scoped advisory lock on (référent, slot start), counts
  the orders holding a place (`a_confirmer` with a live link, `confirmee`) and inserts only if one is
  free. Slots themselves are computed from weekly rules and closures (`upcomingSlots`), not stored.
- **Time**: everything is computed in Guyane time (`America/Cayenne`, UTC−3, no DST) and stored in UTC.
- **Jobs** move orders on time: expired links → `annulee`, slot passed → `non_venu`, `non_venu` past
  `delaiExpirationJours` → `expiree`.

## Consequences

- Two concurrent transitions on one order: one wins, the other sees the new status and is refused.
- Two orders for the last place: one gets it, the other gets "Ce créneau vient d'être complet".
- Changing a weekly slot does not move existing orders; it only changes what is offered.

## Alternatives rejected

- **Stored slot occurrences with a counter column** — one more thing to keep in sync with weekly rules
  and closures; the advisory lock gives the same guarantee.
- **Status changes written directly by each caller** — the back-office path once bypassed the refund and
  erasure rules; one core removes that class of bug.
