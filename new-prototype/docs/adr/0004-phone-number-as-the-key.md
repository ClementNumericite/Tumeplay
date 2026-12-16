# The phone number is the key: fingerprint, delay rule, SMS-link confirmation, budget, erasure

Status: accepted — 2026-12-15

## Context

Without accounts, something must limit abuse (one box at a time, a minimum delay between two boxes) and
prove that the person ordering can be reached. The validated rules: one active order per number, a
configurable delay between two boxes, confirmation by an SMS link, erasure of the number after the
hand-over.

## Decision

- **Normalised mobile number.** `@repo/domain` normalises French mobile numbers, including the overseas
  prefixes (`0694` → `+594`…), so variants of one number collapse to one E.164 value.
- **Fingerprint.** Every order stores `telephoneHash`, an HMAC-SHA-256 keyed with `PHONE_HASH_SECRET`.
  A partial unique index allows one order per fingerprint in `a_confirmer`, `confirmee` or `non_venu`.
- **Delay rule.** Inside the order transaction, after locking that number's active orders (`FOR
  UPDATE`), the last hand-over for the fingerprint is read; an order before `delaiEntreCommandesJours`
  is refused with the date it becomes possible.
- **SMS-link confirmation.** An order starts `a_confirmer`; an SMS carries `/c/<token>` (32 random bytes,
  only its fingerprint stored, valid `validiteLienSmsMinutes`). Opening the link only shows the order:
  the young person presses "Confirmer ma commande", an explicit POST that works without JavaScript.
  Points are spent and the référent is alerted at that moment. An unconfirmed order whose link expired is
  cancelled by the hourly job. The link page uses the `same-origin` referrer policy so that the form's
  POST carries an `Origin` Next accepts, while the link never leaves the site in a `Referer`.
- **Limits.** Confirmation SMS per number per day, a 60 s resend cool-down, orders per IP fingerprint per
  day (behind a trusted proxy), and a **service-wide daily SMS budget** (`plafondSmsParJour`) counted
  inside the order transaction; past it, new orders and resends are refused before anything is created.
- **Erasure.** On `remise`, `expiree` and `annulee` the first name, phone number, IP fingerprint and token
  are set to null. Only the phone fingerprint stays, for the delay rule and the "boxes already handed over
  to this number" count, until `dureeConservationEmpreinteJours`, which may not be shorter than the delay.
- Unconfirmed orders are invisible to référents: nobody sees a number before its owner proved it.

## Consequences

- Rotating `PHONE_HASH_SECRET` orphans every fingerprint: the delay rule and counts restart.
- A young person without a mobile phone cannot order online.
- Suriname numbers are refused (out of scope of the first version).
- SMS costs are bounded by the daily budget, which also caps a denial-of-wallet attack.

## Alternatives rejected

- **Confirm on GET of the link** — link previewers and security scanners open URLs: an order would be
  confirmed without its owner (this was the first implementation, replaced).
- **A code typed back on the site** — one more screen, and the young person may read the SMS on another
  device.
- **Keeping the clear phone number** — unnecessary after the hand-over; the fingerprint answers every
  later question.
