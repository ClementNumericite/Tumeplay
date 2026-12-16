# No account for young people: an anonymous server-side session

Status: accepted — 2026-12-15

## Context

The audience is 11–24 years old, often on a shared or prepaid phone. An account with a password is a
barrier and a store of personal data; the legacy app kept per-person quiz answers that nobody needed.
Points still have to persist across visits and must not be forgeable.

## Decision

- A young person never creates an account. The first action that needs state (age band, quiz) creates
  an **anonymous session**: a random 32-byte token in the `tmp_session` cookie (httpOnly, SameSite=Lax,
  Secure in production, 180 days). The database stores only the token's HMAC fingerprint
  (`PHONE_HASH_SECRET`), never the token.
- The session holds the points balance, the age band, the origin (`seul`, `pair`, `partenaire` and the
  relais from `/?via=CODE`), the finished themes and the quiz run in progress. Points change only through
  SQL increments on that row (ADR 0005).
- Quiz answers are recorded as anonymous events without the session; feedback (`avis`) is anonymous.
- Sessions idle for 180 days are purged.

## Consequences

- Losing the cookie (other browser, cleared data) loses the points; accepted for a free box.
- The only personal data ever entered is on an order (ADR 0004), and it is erased.
- Points farming with fresh sessions is possible; it is bounded by the order rules (one active order and
  the delay per phone number, per-IP limits behind a trusted proxy, the daily SMS budget).

## Alternatives rejected

- **Accounts with phone number + code** — every visit would need an SMS, costs and friction for reading
  content.
- **Points in a client-side cookie or local storage** — forgeable.
- **A signed stateless cookie (JWT) holding the balance** — a replayed older cookie would restore spent
  points.
