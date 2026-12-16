import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Pages are rendered on the server: a click that lands before React has hydrated reaches a node
 * without its handler, with neither error nor effect. Controls that only work with JavaScript
 * (dialogs, client-side choices) are therefore clicked until their effect shows.
 */
export async function clickUntilVisible(
  trigger: Locator,
  effect: Locator,
  label: string,
): Promise<void> {
  for (let attempt = 1; attempt <= 6; attempt++) {
    await trigger.click();
    const appeared = await effect
      .waitFor({ state: "visible", timeout: 2_500 })
      .then(() => true)
      .catch(() => false);
    if (appeared) return;
  }
  throw new Error(`[e2e] ${label}: no effect after 6 clicks`);
}

/** RadioCards and checkboxes hide the native input behind its label: the label takes the click. */
export function labelFor(page: Page, inputId: string): Locator {
  return page.locator(`label[for="${inputId}"]`);
}

/** Checks a visually hidden checkbox or radio through its label. */
export async function tick(page: Page, input: Locator): Promise<void> {
  const id = await input.getAttribute("id");
  if (!id) throw new Error("[e2e] the input has no id, so no label to click");
  await labelFor(page, id).click();
  await expect(input).toBeChecked();
}

/** "1 025 points" with a narrow no-break space, or "+ 100": the integer it shows. */
export function parseCount(text: string | null): number {
  const digits = (text ?? "").replace(/\D/g, "");
  if (digits === "") throw new Error(`[e2e] no number in "${text}"`);
  return Number(digits);
}

/**
 * On-screen text goes through typo() (curly apostrophes, no-break spaces, a word joiner after a
 * range dash): the pattern of a plain French sentence as it is displayed.
 */
export function shown(text: string): RegExp {
  const pattern = text
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/'/g, "['’]")
    .replace(/–/g, "–\\u2060?")
    .replace(/\s+/g, "\\s*");
  return new RegExp(pattern);
}
