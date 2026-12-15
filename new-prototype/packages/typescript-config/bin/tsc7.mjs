#!/usr/bin/env node
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

// `lib/tsc.js` is not in TypeScript's `exports`, so it is reached by absolute path.
const dir = dirname(createRequire(import.meta.url).resolve("typescript/package.json"));
await import(pathToFileURL(join(dir, "lib/tsc.js")).href);
