# Design system from the legacy look, with normalised tokens

Status: accepted — 2026-12-15

## Context

Young people know the legacy app's look (near-black page, white rounded display titles, magenta pills).
The product owner asked to keep it. The legacy styles had no tokens, uneven sizes and contrast failures.
Référents need a quieter, light interface.

## Decision

- `@repo/ui` holds CSS custom properties measured from the legacy screens and normalised: a colour set
  with accessible variants (magenta text #FF5C93 on dark, darkened orange on white), three fonts from the
  legacy app (Carter One, Chivo, Abel), a 4 px space scale, three radii, 44–48 px controls.
- Two themes on the same tokens: the dark site jeunes (default) and `data-theme="pro"` for the espace
  référent. A unit test checks every text/background pair of each scope at WCAG AA.
- Primitives are React Server-compatible components without business logic (`Button`, fields,
  `RadioCards`, `Modal` on native `<dialog>`, `Alert`, `EmptyState`…), plus `typo()` for French
  typography. Tailwind 4 utilities map onto the same tokens.
- A static gallery renders every component and state in both themes and screenshots it at 390 and
  1280 px.

## Consequences

- The site keeps its identity while meeting the accessibility target (`QUALITY.md`).
- Payload's admin keeps Payload's own look, with the TuMePlay logo and icon.
- A new visual component goes into `@repo/ui` with its gallery panel and unit test.

## Alternatives rejected

- **A generic component library (DSFR, MUI…)** — would replace the look young people recognise.
- **Copying the legacy CSS as is** — would copy its contrast failures and inconsistencies.
