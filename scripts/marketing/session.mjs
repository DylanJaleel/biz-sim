// Gemeinsame Hilfen der Marketing-Skripte: Pfade, Server-Adresse, Playwright, Anmeldung des Demo-Nutzers.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const MARKETING = resolve(ROOT, "marketing");
export const BASE_URL = process.env.MARKETING_BASE_URL ?? `http://localhost:${process.env.MARKETING_WEB_PORT ?? 3200}`;

// Playwright liegt global (NODE_PATH=/opt/node-tools/node_modules), nicht im Projekt.
const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");

/** Liest AUTH_SECRET aus der Umgebung oder aus .env.local (gleiche Quelle wie der lokale Server). */
function authSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const env = readFileSync(resolve(ROOT, ".env.local"), "utf8");
  const line = env.split("\n").find((l) => l.startsWith("AUTH_SECRET="));
  if (!line) throw new Error("AUTH_SECRET fehlt (Umgebung oder .env.local).");
  return line.slice("AUTH_SECRET=".length).trim().replace(/^["']|["']$/g, "");
}

/** Ids des Showcase-Spielstands (von `npm run marketing:showcase` geschrieben). */
export function showcaseIds() {
  try {
    return JSON.parse(readFileSync(resolve(MARKETING, ".cache/showcase.json"), "utf8"));
  } catch {
    throw new Error("marketing/.cache/showcase.json fehlt: erst `npm run marketing:showcase` ausführen.");
  }
}

/** Session-Cookie des Demo-Nutzers: dasselbe JWT, das Auth.js nach einem Login ausstellt. */
export async function sessionCookie(ids) {
  const { encode } = await import("next-auth/jwt");
  const name = "authjs.session-token";
  const value = await encode({ token: { sub: ids.userId, email: ids.email, name: "Demo" }, secret: authSecret(), salt: name, maxAge: 60 * 60 });
  return { name, value, url: BASE_URL };
}
