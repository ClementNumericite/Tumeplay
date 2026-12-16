# Espace référent on a second Payload auth collection

Status: accepted — 2026-12-15

## Context

Référents are external professionals (school nurses, associations, health centres). They must see only
their own orders and must never reach the back-office, where staff manage content and supervise every
order.

## Decision

- Référents are a second auth collection, `referents`, next to the staff collection `users`. The
  back-office admits only `users` (`admin.user`); `referents` has `access.admin: () => false`.
- The espace référent (`/referent/*`) is a set of Next.js pages and Server Actions. Login goes through
  the Local API from the connexion form, which sets Payload's auth cookie; the REST endpoints
  `/api/referents/login` and `/api/referents/forgot-password` answer 403, so the form's own limits
  (per address fingerprint, per IP) cannot be bypassed.
- Failed logins are counted per address fingerprint, unknown addresses included, so the answer after the
  lock threshold is the same whether the account exists or not. Password reset always answers the same
  sentence.
- Every query of `apps/web/src/server/referent.ts` filters on the order code **and** the logged-in
  référent; orders still `a_confirmer` read as not found. Référents never use REST for data.
- Sessions last 12 h (staff 8 h); 5 failures lock an account for 15 minutes; logout revokes the session.

## Consequences

- One user table per audience; a référent account cannot be promoted to staff by a role change.
- Staff and référents share Payload's cookie name: one browser holds one of the two sessions at a time.
- The référent UI is ours (light `pro` theme, mobile first), not Payload's admin.

## Alternatives rejected

- **Référents as a role of `users` inside the Payload admin** — the admin is built for staff, would need
  per-row filters on every collection, and exposes far more surface to external accounts.
- **Magic links by e-mail** — référents often share a workstation and a mailbox; a password with lockout
  is simpler to operate.
