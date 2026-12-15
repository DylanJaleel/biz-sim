// Logo-Paket: rendert marketing/templates/brand.html nach marketing/brand/*.png
//   npm run marketing:brand
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MARKETING, chromium } from "./session.mjs";

const JOBS = [
  { file: "wortmarke-dunkel.png", hash: "dunkel,wortmarke", scale: 2 },
  { file: "wortmarke-weiss.png", hash: "weiss,wortmarke", scale: 2 },
  { file: "wortmarke-schwarz.png", hash: "schwarz,wortmarke", scale: 2, transparent: true },
  { file: "zeichen-1024.png", hash: "dunkel,zeichen", scale: 1, transparent: true },
  { file: "app-icon-1024.png", hash: "icon,icon", scale: 1 },
];

const out = resolve(MARKETING, "brand");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  for (const job of JOBS) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: job.scale });
    await page.goto(`${pathToFileURL(resolve(MARKETING, "templates/brand.html"))}#${job.hash}`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator("#stage").screenshot({ path: resolve(out, job.file), omitBackground: Boolean(job.transparent) });
    await page.close();
    console.log(`ok   brand/${job.file}`);
  }
} finally {
  await browser.close();
}
