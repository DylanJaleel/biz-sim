// Screenshot-Pipeline: fotografiert die Schlüsselseiten des Showcase-Spielstands.
//   npm run marketing:capture     (Server und Showcase-Spielstand müssen laufen)
// Ausgabe: marketing/.cache/shots/<format>-<seite>.png
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { BASE_URL, MARKETING, chromium, sessionCookie, showcaseIds } from "./session.mjs";

// Formate: Fenstergröße in CSS-Pixeln und Pixeldichte. Ergebnis = Fenster × Dichte.
const FORMATS = {
  desktop: { viewport: { width: 1440, height: 900 }, scale: 2, hasTouch: false }, // Blog, Presse
  tablet: { viewport: { width: 1366, height: 1024 }, scale: 2, hasTouch: true }, // iPad quer
  phone: { viewport: { width: 956, height: 440 }, scale: 3, hasTouch: true, isMobile: true }, // iPhone quer
};

const ids = showcaseIds();
// Seiten: Name, Pfad, optional `focus` (Selektor, der oben im Bild stehen soll).
const PAGES = [
  { name: "buero", path: "/" },
  { name: "sitzung", path: ids.itemId && `/sitzung/${ids.itemId}` },
  { name: "tisch", path: `/uebernahme/${ids.dealId}`, focus: ".tko" },
  { name: "pruefung", path: `/pruefung/${ids.dealId}` },
  { name: "portfolio", path: "/portfolio" },
  { name: "immobilien", path: "/immobilien" },
  { name: "fuhrpark", path: "/fuhrpark" },
];

const only = process.argv[2]; // optional: nur ein Format
const outDir = resolve(MARKETING, ".cache/shots");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
let failed = 0;
try {
  for (const [format, f] of Object.entries(FORMATS)) {
    if (only && only !== format) continue;
    const context = await browser.newContext({ viewport: f.viewport, deviceScaleFactor: f.scale, hasTouch: f.hasTouch, isMobile: f.isMobile ?? false, locale: "de-DE", timezoneId: "Europe/Berlin", reducedMotion: "reduce" });
    await context.addCookies([await sessionCookie(ids)]);
    for (const p of PAGES) {
      if (!p.path) continue;
      let lastError;
      for (let attempt = 1; attempt <= 6; attempt++) {
        const page = await context.newPage();
        try {
          const res = await page.goto(BASE_URL + p.path, { waitUntil: "networkidle", timeout: 120_000 });
          if (!res?.ok()) throw new Error(`HTTP ${res?.status()}`);
          if (new URL(page.url()).pathname.startsWith("/login")) throw new Error("Weiterleitung auf die Anmeldung: Session ungültig");
          // Fehlerseiten (z. B. kurz nach dem Schreiben des Spielstands) kommen mit Status 200.
          if (await page.getByText(/This page couldn.t load|Application error|Runtime \w*Error/).count()) throw new Error("Fehlerseite statt Spiel");
          // Entwicklungs-Anzeige von Next.js ausblenden
          await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
          await page.evaluate(() => document.fonts.ready);
          if (p.focus) {
            // Unter die feste Kopfzeile scrollen, damit der Bereich oben im Bild beginnt.
            await page.locator(p.focus).first().evaluate((el) => {
              const head = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
              window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - head - 12);
            });
          }
          await page.waitForTimeout(600);
          await page.screenshot({ path: resolve(outDir, `${format}-${p.name}.png`) });
          console.log(`ok   ${format}-${p.name}`);
          lastError = undefined;
          break;
        } catch (error) {
          lastError = error;
          await new Promise((r) => setTimeout(r, 2000));
        } finally {
          await page.close();
        }
      }
      if (lastError) {
        failed++;
        console.error(`FEHL ${format}-${p.name}: ${lastError.message}`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
