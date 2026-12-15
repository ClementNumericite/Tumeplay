import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/tokens.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing block ${selector}`);
  const body = css.slice(start + selector.length + 2, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    if (match[1] && match[2]) tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

const root = block(":root");
const lightSurface = block('[data-surface="light"]');
const pro = block('[data-theme="pro"]');
const proLightSurface = block('[data-theme="pro"] [data-surface="light"]');

const scopes = {
  dark: root,
  "dark, light surface": { ...root, ...lightSurface },
  pro: { ...root, ...pro },
  "pro, light surface": { ...root, ...pro, ...lightSurface, ...proLightSurface },
};

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

function color(tokens: Record<string, string>, name: string): string {
  const value = tokens[name];
  if (!value || !/^#[0-9a-f]{6}$/i.test(value))
    throw new Error(`${name} is not a hex colour: ${value}`);
  return value;
}

const textOnPage: Array<[string, string]> = [
  ["--c-text", "--c-bg"],
  ["--c-text-strong", "--c-bg"],
  ["--c-text-muted", "--c-bg"],
  ["--c-magenta-text", "--c-bg"],
  ["--c-danger-text", "--c-bg"],
  ["--c-text", "--c-header-bg"],
  ["--c-text", "--c-surface-raised"],
  ["--c-text-muted", "--c-surface-raised"],
  ["--c-magenta-text", "--c-surface-raised"],
];

const textOnFixedSurfaces: Array<[string, string]> = [
  ["--c-on-accent", "--c-magenta"],
  ["--c-on-accent", "--c-magenta-hover"],
  ["--c-magenta", "--c-surface-subtle"],
  ["--c-control-text", "--c-control-bg"],
  ["--c-placeholder", "--c-control-bg"],
  ["--c-control-text", "--c-danger-bg"],
  ["--c-danger-strong", "--c-danger-bg"],
  ["--c-info-text", "--c-info-bg"],
  ["--c-success-text", "--c-success-bg"],
  ["--c-warning-text", "--c-warning-bg"],
];

const textOnLightSurface: Array<[string, string]> = [
  ["--c-text", "--c-surface"],
  ["--c-text-strong", "--c-surface"],
  ["--c-text-muted", "--c-surface"],
  ["--c-magenta-text", "--c-surface"],
  ["--c-danger-text", "--c-surface"],
  ["--c-title-on-surface", "--c-surface"],
  ["--c-link-on-surface", "--c-surface"],
];

const nonText: Array<[string, string]> = [
  ["--c-border-input", "--c-bg"],
  ["--c-magenta-text", "--c-bg"],
  ["--c-focus-outside", "--c-bg"],
  ["--c-dot", "--c-bg"],
];

describe("token contrast (WCAG 2.x AA)", () => {
  for (const [scope, tokens] of Object.entries(scopes)) {
    const isLightSurface = scope.endsWith("light surface");
    const textPairs = [
      ...(isLightSurface ? textOnLightSurface : textOnPage),
      ...textOnFixedSurfaces,
      ...(scope === "pro" ? textOnLightSurface : []),
    ];
    it.each(textPairs)(`${scope}: %s on %s is at least 4.5:1`, (text, background) => {
      expect(contrast(color(tokens, text), color(tokens, background))).toBeGreaterThanOrEqual(4.5);
    });
    it(`${scope}: the focus ring is at least 3:1 on its background`, () => {
      const background = isLightSurface || scope === "pro" ? "--c-surface" : "--c-bg";
      expect(
        contrast(color(tokens, "--c-focus"), color(tokens, background)),
      ).toBeGreaterThanOrEqual(3);
    });
    if (!isLightSurface) {
      it.each(nonText)(`${scope}: %s against %s is at least 3:1`, (ui, background) => {
        expect(contrast(color(tokens, ui), color(tokens, background))).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
