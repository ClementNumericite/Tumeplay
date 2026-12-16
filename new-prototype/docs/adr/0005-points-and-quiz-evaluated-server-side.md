# Points and quiz evaluation are server-side

Status: accepted — 2026-12-15

## Context

Points open the right to a free box. In the legacy app the client knew the right answers and computed
the points.

## Decision

- `startQuiz` draws the questions on the server (`@repo/domain` `drawQuestions`, active questions of the
  theme for the age band) and stores the run on the session (`quizEnCours`: question ids, index).
- The client receives a question **without** its right answer or explanation. `answerQuestion` accepts
  only the current question of the run, evaluates it (`evaluateAnswer`), credits the points with an
  atomic `UPDATE … SET points = points + $n` on the locked session row, and only then returns the right
  answer and the explanation.
- Points per outcome are settings (right 100, neutral 30, wrong 25 by default); participation is always
  rewarded. Answers are rate-limited per session.
- Spending happens at order confirmation, with `… WHERE points >= $n`, inside the confirmation
  transaction; a refund follows the state machine (ADR 0006).

## Consequences

- The quiz needs a server round trip per answer; the pages still work without JavaScript.
- Restarting a quiz or changing the age band earns nothing more than the normal points per answer.
- A perfect run gives 1,000 points with the defaults: the threshold is a product setting.

## Alternatives rejected

- **Client-side evaluation with a server check of the total** — the client would still know the answers.
- **Storing each person's answers** — not needed; aggregates come from anonymous events.
