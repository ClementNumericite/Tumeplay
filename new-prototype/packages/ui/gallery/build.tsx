import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { Gallery } from "./Gallery";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "gallery", "dist");

function inlineCss(file: string): string {
  const css = readFileSync(file, "utf8");
  const dir = path.dirname(file);
  return css
    .replace(/@import "(.+?)";/g, (_, target: string) => inlineCss(path.resolve(dir, target)))
    .replace(/url\("(\.\/fonts\/.+?\.woff2)"\)/g, (_, font: string) => {
      const data = readFileSync(path.resolve(dir, font)).toString("base64");
      return `url("data:font/woff2;base64,${data}")`;
    });
}

function dataUri(asset: string): string {
  const data = readFileSync(path.join(root, "assets", asset)).toString("base64");
  return `data:image/png;base64,${data}`;
}

const galleryCss = `
.gallery { margin: 0; }
.gallery-theme { background: var(--c-bg); color: var(--c-text); padding: 0 0 48px; }
.gallery-theme > h1 { margin: 0; padding: 24px 16px 8px; font: 700 1rem/1.5 var(--ff-body); color: var(--c-text-muted); text-transform: uppercase; letter-spacing: .08em; }
.gallery-shells { display: flex; flex-wrap: wrap; gap: 24px; padding: 0 0 24px; }
.gallery-screen { width: 100%; max-width: 390px; min-height: 640px; background: var(--c-bg); outline: 1px dashed color-mix(in srgb, var(--c-text) 25%, transparent); }
.gallery-header { position: relative; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; height: var(--header-h); padding: 0 var(--gutter); background: var(--c-header-bg); border-bottom: 2px solid var(--c-header-rule); }
.gallery-header img { display: block; width: 140px; height: auto; }
.gallery-page { display: flex; flex-direction: column; gap: 16px; padding: 8px var(--gutter) 24px; }
.gallery-page > .tmp-back-link { align-self: flex-start; }
.gallery-form { display: flex; flex-direction: column; gap: 20px; margin-top: 8px; }
.gallery-inline-icon { display: inline-flex; vertical-align: middle; margin-left: 10px; width: 28px; height: 28px; }
.gallery-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 16px; padding: 0 var(--gutter); }
.gallery-panel { display: flex; flex-direction: column; gap: 16px; min-width: 0; padding: 16px; border: 1px solid color-mix(in srgb, var(--c-text) 18%, transparent); border-radius: var(--r-m); }
.gallery-panel > h2 { margin: 0; font: 700 .8125rem/1.25rem var(--ff-body); color: var(--c-text-muted); text-transform: uppercase; letter-spacing: .06em; }
.gallery-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.gallery-media { width: 100%; height: 100%; background: linear-gradient(135deg, #f1732c, #c80652 60%, #3d1d0b); }
.gallery-modal-frame { position: relative; display: flex; justify-content: center; padding: 16px 0; border-radius: var(--r-m); background: var(--c-veil); }
.gallery-modal-frame .tmp-modal { position: static; display: block; max-height: none; animation: none; }
.gallery-modal-frame .tmp-modal__sheet { max-height: none; }
.gallery-icons { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; font-size: 32px; color: var(--c-text); }
`;

const body = renderToStaticMarkup(
  <Gallery logo={dataUri("logo-tumeplay.png")} logoPro={dataUri("logo-tumeplay-pro.png")} />,
).replaceAll('<dialog class="tmp-modal', '<dialog open="" class="tmp-modal');

const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>@repo/ui — galerie</title>
<style>${inlineCss(path.join(root, "src", "styles.css"))}</style>
<style>${galleryCss}</style>
</head>
<body class="gallery">${body}</body>
</html>
`;

mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, "index.html"), html);
console.log(
  `Gallery written to ${path.join(outDir, "index.html")} (${Math.round(html.length / 1024)} KB)`,
);
