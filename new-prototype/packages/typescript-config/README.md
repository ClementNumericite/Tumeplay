# @repo/typescript-config

Shared `tsconfig` presets and the `tsc7` command every package uses for `check-types`.

| File | Use |
| --- | --- |
| `base.json` | Node and library code: `ESNext`, bundler resolution, `strict`, `noUncheckedIndexedAccess`, `noUnused*`, `verbatimModuleSyntax`, `noEmit`. Extended by `domain`, `legacy-import`, `pilotage`, `e2e`. |
| `react-library.json` | `base.json` plus the DOM libraries and `jsx: react-jsx`. Extended by `apps/web` and `ui`. |
| `bin/tsc7.mjs` | The `tsc7` bin: runs the compiler of this package's TypeScript 7 dependency; the workspace catalog keeps TypeScript 6 as the `typescript` that other tools import. |

A package extends a preset and calls the bin:

```jsonc
// tsconfig.json
{ "extends": "@repo/typescript-config/base.json", "include": ["src", "tests"] }
```

```jsonc
// package.json
{ "scripts": { "check-types": "tsc7 --noEmit" } }
```

`apps/web` runs `next typegen` before `tsc7`. Run every package from the root with `pnpm check-types`.
