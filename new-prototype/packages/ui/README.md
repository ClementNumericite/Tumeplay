# @repo/ui

Design tokens (CSS custom properties) and accessible React 19 primitives for TuMePlay: the dark "site
jeunes" look of the legacy app (near-black page, white rounded Carter One titles, magenta pills) and a
light `pro` theme for the espace référent. No Next.js dependency: every component renders in Server
Components except `Modal` (`"use client"`).

## Use it in the app

```tsx
// app/(frontend)/layout.tsx — import the stylesheet once, from JS (its font URLs are relative)
import "@repo/ui/styles.css";
import { Button, TextField } from "@repo/ui";

<html lang="fr">…</html>                       // dark theme by default
<div data-theme="pro">…</div>                  // espace référent
```

With Tailwind 4, add the theme mapping to `globals.css` so that utilities follow the same tokens and
switch with `data-theme` (`bg-bg`, `text-magenta-text`, `font-display`, `text-display-l`, `rounded-m`,
`p-gutter`, `max-w-col`…):

```css
@import "tailwindcss";
@import "@repo/ui/theme.css";
```

Keep importing `styles.css` from JS: Tailwind's CLI inlines `@import`ed files without rebasing their
`url()`s, which would break the font paths.

Router links: `LinkButton`, `BackLink` and `PointsPill` take `linkComponent={Link}` (e.g. `next/link`);
`buttonClassName()` and `chipClassName()` give the classes for any other element.

Assets: `@repo/ui/assets/logo-tumeplay.png` (dark backgrounds, 420 x 80, display at 140 px wide) and
`@repo/ui/assets/logo-tumeplay-pro.png` (light backgrounds, 420 x 92). Icons are inline SVG components.

## CSS entry points

| Export | Content |
|---|---|
| `@repo/ui/styles.css` | fonts + tokens + base (`@layer base`) + component classes (`@layer components`) |
| `@repo/ui/tokens.css` | tokens only (`:root`, `[data-surface="light"]`, `[data-theme="pro"]`) |
| `@repo/ui/theme.css` | Tailwind 4 `@theme inline` mapping onto the tokens |

Class names are stable and prefixed `tmp-`. Utilities (`@layer utilities`) override component styles.

## Tokens (`src/tokens.css`)

Measured on the legacy screens, with the accessibility fixes built in:

- Colour: `--c-magenta` #C80652 (fills, borders, pills), `--c-magenta-text` #FF5C93 (magenta text on
  dark, 6.8:1), `--c-bg` #11070B, `--c-header-bg` #000, `--c-surface` #FFF, `--c-text` #F6F6F6,
  `--c-text-muted`, `--c-title-on-surface` #C2410C (darkened legacy orange), `--c-danger-*`, `--c-right`,
  `--c-wrong`, status pairs `--c-info|success|warning-text/-bg`, `--c-focus` #FFD166 (blue #0B57D0 on
  light surfaces), `--c-focus-outside` (ring drawn outside a white card, on the page).
- Type: `--ff-display` Carter One (titles), `--ff-body` Chivo 400/700, `--ff-card` Abel (card titles);
  sizes `--fs-display-xl|l|m`, `--fs-card-title(-s)`, `--fs-body-l|body|body-s|small` with matching `--lh-*`.
  Font tokens are `--ff-*` and radii `--r-*` so that they do not collide with Tailwind's `--font-*` and
  `--radius-*` namespaces.
- Space: `--space-1…12` (4 px scale), `--gutter` 16 px. Radii `--r-s` 6, `--r-m` 12, `--r-pill`.
- Controls: `--control-h-lg` 48 (44 in pro), `--control-h-md` 44, `--hit-min` 44, `--header-h` 56.
- Layout: `--col-max` 480, `--page-max` 1120, `--dialog-max` 480.

Scopes: `[data-surface="light"]` re-maps text, magenta text, danger and focus for white surfaces inside the
dark theme (`Card`, light `Modal`, card-style `RadioCards` set it themselves). `[data-theme="pro"]` is the
light référent theme (Chivo everywhere except the H1 classes, denser controls, no glow).
`tests/unit/contrast.test.ts` checks every text/background pair of the four scopes at WCAG AA.

Helper classes: `tmp-title-xl|l|m` (display titles), `tmp-mention` (small bold magenta notes),
`tmp-text-muted`, `tmp-visually-hidden`.

## Components

| Component | Notes |
|---|---|
| `Button` | pill; `variant` primary / secondary / ghost, `size` md (44) / lg (48), `block`, `loading` (disabled + `aria-busy` + announced label), `icon` |
| `LinkButton` | same look on `<a>`; no `href` = disabled link |
| `TextField`, `SelectField`, `TextareaField` | `label` bound with `for`, `description` and `error` linked with `aria-describedby`, `aria-invalid`, required `*` hidden from screen readers (native `required`) |
| `Checkbox` | 24 px box, 44 px row, same label/description/error wiring |
| `RadioCards` | fieldset + legend; `variant` pill (quiz answers) or card (slots, référents) with `description` and `meta` per option; controlled (`value` + `onChange`) or not (`defaultValue`) |
| `Card` | white surface, optional `media` (360/250), `title` (Abel, `tone` brand / accent), `footer` |
| `Modal` | native `<dialog>` + `showModal()`: `aria-modal`, labelled by its title, Tab trap, Escape and veil click call `onClose`, focus restored, scroll locked; `tone` light / dark, `role` dialog / alertdialog, `footer` |
| `Chip`, `ToggleChip` | status chips (tones) and filter chips (`aria-pressed`) |
| `PointsPill` | white pill + peach icon; `sm` (header, number only) / `lg` ("880 points"); optional `href` and `hint` |
| `Underline` | decorative 32 x 4 magenta bar |
| `BackLink` | 44 px arrow link, label "Retour" read by screen readers (or shown) |
| `Alert` | info / success / warning / danger; `announce` sets `role="status"` or `"alert"` |
| `Spinner` | `role="status"` + label, or `decorative` |
| `Stepper` | "Étape n sur N" + segmented bar, `aria-current="step"` |
| `EmptyState` | `variant` page (icon, title, text, action; whole-page empty screens) or compact (left-aligned paragraph in a dashed box, inside a list section) |
| `VisuallyHidden` | screen-reader-only text |
| `Icon*` | `IconBack`, `IconArrowRight`, `IconClose`, `IconSound`, `IconPoints`, `IconCheck`, `IconChevronDown`, `IconAlert`, `IconInfo`; decorative unless `title` is given |

Reduced motion: `prefers-reduced-motion` stops transitions and animations (base layer).

## French typography: `typo()`

Every on-screen string is written with plain spaces and straight apostrophes and passed through
`typo()`: a narrow no-break space before `? ! ;`, a no-break space before `:` and inside `« »` (straight
double quotes become `« »`), no-break spaces in times (`14 h 00`) and before units (`ans`, `points`,
`min`…), a typographic apostrophe, and a word joiner after the dash of a numeric range so that
`9 h 00 – 11 h 00` never breaks at the dash (exact-text assertions must expect it or use a regex).
Never type the invisible characters in source, and never use `typo()` for SMS bodies.

## Gallery

`gallery/build.tsx` renders every component and state of both themes with `react-dom/server` into
`gallery/dist/index.html` (stylesheet, fonts and logos inlined); `gallery/screenshot.cjs` takes
screenshots at 390 and 1280 px for each theme and fails when an element overflows the viewport.

```sh
pnpm --filter @repo/ui gallery                           # build + screenshots in gallery/dist/shots
node packages/ui/gallery/screenshot.cjs <directory>      # screenshots elsewhere
```

The screenshot script needs `playwright` resolvable by Node (installed globally here, not a dependency).

## Tests

```sh
pnpm vitest run --project 'unit:ui'     # from the repository root
pnpm --filter @repo/ui check-types
```

Fonts: Carter One, Chivo and Abel from the legacy app, converted to WOFF2; licence in `src/fonts/OFL.txt`.
