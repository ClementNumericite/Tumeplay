// Usage: node gallery/screenshot.cjs [outDir] — needs `playwright` resolvable (global install).
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const outDir = path.resolve(process.argv[2] ?? path.join(__dirname, "dist", "shots"));
const url = pathToFileURL(path.join(__dirname, "dist", "index.html")).href;

async function main() {
  const browser = await chromium.launch();
  let problems = 0;
  for (const width of [390, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      deviceScaleFactor: 1,
      locale: "fr-FR",
    });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && (rect.right > window.innerWidth + 0.5 || rect.left < -0.5);
        })
        .filter((element) => !element.closest(".tmp-visually-hidden"))
        .map((element) => `${element.tagName.toLowerCase()}.${element.className}`),
    );
    if (overflowing.length > 0) {
      problems += overflowing.length;
      console.error(
        `${width}px: ${overflowing.length} element(s) overflow`,
        overflowing.slice(0, 10),
      );
    }
    for (const theme of ["dark", "pro"]) {
      const section = page.locator(".gallery-theme").nth(theme === "dark" ? 0 : 1);
      const file = path.join(outDir, `gallery-${theme}-${width}.png`);
      await section.screenshot({ path: file });
      console.log(file);
    }
    await page.close();
  }
  await browser.close();
  if (problems > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
