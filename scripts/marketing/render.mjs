// Rahmen-Vorlagen: setzt Überschrift, Unterzeile und Screenshot in marketing/templates/*.html
// und schreibt JPEGs (Qualität 90) nach marketing/out/ samt Übersicht marketing/out/index.html.
//   npm run marketing:render      (braucht die Screenshots aus `npm run marketing:capture`)
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MARKETING, chromium } from "./session.mjs";

const { images } = JSON.parse(readFileSync(resolve(MARKETING, "manifest.json"), "utf8"));
const OUT = resolve(MARKETING, "out");
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const done = [];
let failed = 0;
try {
  for (const img of images) {
    const shotFile = resolve(MARKETING, ".cache/shots", `${img.shot}.png`);
    if (!existsSync(shotFile)) {
      failed++;
      console.error(`FEHL ${img.file}: Screenshot ${img.shot}.png fehlt (npm run marketing:capture)`);
      continue;
    }
    const page = await browser.newPage({ viewport: { width: img.w, height: img.h }, deviceScaleFactor: 1 });
    try {
      const query = new URLSearchParams({ t: img.t, s: img.s, img: pathToFileURL(shotFile).href });
      await page.goto(`${pathToFileURL(resolve(MARKETING, "templates", `${img.template}.html`))}?${query}`);
      await page.waitForSelector("body[data-ready]", { timeout: 30_000 });
      const target = resolve(OUT, `${img.file}.jpg`);
      mkdirSync(dirname(target), { recursive: true });
      await page.screenshot({ path: target, type: "jpeg", quality: 90 });
      done.push({ ...img, path: `${img.file}.jpg`, kb: Math.round(statSync(target).size / 1024) });
      console.log(`ok   out/${img.file}.jpg`);
    } catch (error) {
      failed++;
      console.error(`FEHL ${img.file}: ${error.message}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const groups = [
  ["Blog und Presse", (i) => i.path.startsWith("blog/")],
  ["App Store · iPad 13\" quer", (i) => i.path.startsWith("store/ipad/")],
  ["App Store · iPhone 6,9\" quer", (i) => i.path.startsWith("store/iphone/")],
];
const total = done.reduce((a, i) => a + i.kb, 0);
writeFileSync(
  resolve(OUT, "index.html"),
  `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Boardroom Marketing-Bilder</title>
<style>body{margin:0;background:#eef2f3;color:#0d1f24;font:16px/1.45 system-ui,sans-serif}main{max-width:1500px;margin:0 auto;padding:32px 20px 64px}h1{font-size:28px;margin:0 0 4px}h2{margin:40px 0 14px;font-size:20px}p.m{color:#566a70;margin:0}
.g{display:grid;gap:22px;grid-template-columns:repeat(auto-fill,minmax(420px,1fr))}figure{margin:0;background:#fff;border-radius:18px;padding:12px;box-shadow:0 1px 2px rgba(13,31,36,.05),0 10px 28px rgba(13,31,36,.07)}
figure img{display:block;width:100%;height:auto;border-radius:10px}figcaption{padding:10px 4px 2px;font-size:14px;color:#566a70}figcaption b{color:#0d1f24}a{color:#0f5a6b}</style></head><body><main>
<h1>Boardroom · Marketing-Bilder</h1><p class="m">${done.length} Bilder, ${(total / 1024).toFixed(1)} MB. Erzeugt mit <code>npm run marketing</code>.</p>
${groups
  .map(([title, test]) => {
    const items = done.filter(test);
    return `<h2>${esc(title)}</h2><div class="g">${items
      .map((i) => `<figure><a href="${i.path}"><img src="${i.path}" alt="${esc(i.t)}" loading="lazy"></a><figcaption><b>${esc(i.t)}</b><br>${esc(i.s)}<br>${i.w} × ${i.h} · ${i.kb} KB · <a href="${i.path}">${esc(i.path)}</a></figcaption></figure>`)
      .join("")}</div>`;
  })
  .join("\n")}
</main></body></html>`,
);
console.log(`${done.length} Bilder, ${(total / 1024).toFixed(1)} MB, Übersicht: marketing/out/index.html`);
if (failed) process.exit(1);
