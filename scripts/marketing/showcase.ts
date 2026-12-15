// Showcase-Spielstand für die Marketing-Bilder (nur lokal).
//   npm run marketing:showcase
// Ein Bot spielt deterministisch rund neun Jahre (Seed fest), danach werden
// Fuhrpark, Immobilien, eine Übernahme am Tisch und die Due Diligence
// vorbereitet. Das Ergebnis liegt als Spielstand eines Demo-Nutzers in der
// lokalen Datenbank; die Ids der Schlüsselseiten stehen in marketing/.cache/showcase.json.
// Schreibt NIE in eine fremde Datenbank: nur 127.0.0.1 / localhost.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { getDb } from "../../lib/db";
import { LATEST_RELEASE_ID } from "../../lib/changelog";
import { ctxOf, applyAction, daysLeft, GameRuleError, netWorth, newGame, planAgenda, randomFor } from "../../lib/game/engine";
import { reachedUnlocks } from "../../lib/game/onboarding";
import { peBot } from "../../lib/game/bots";
import { targetDeal, targetEv } from "../../lib/game/lbo";
import { estateRead, kindBlocker, maxLtv } from "../../lib/game/estate";
import { askNow } from "../../lib/game/takeover";
import { packState } from "../../lib/repository/codec";
import type { GameAction, GameState } from "../../lib/game/types";

const DEMO_USER_ID = "showcase-demo-user";
const DEMO_EMAIL = "demo@boardroom.local";
const SEED = 7;
const MONTHS = 100;

const url = process.env.DATABASE_URL ?? `postgresql://postgres:postgres@127.0.0.1:${process.env.MARKETING_PG_PORT ?? 5435}/postgres?sslmode=disable`;
process.env.DATABASE_URL = url;
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  console.error("Abbruch: DATABASE_URL zeigt nicht auf eine lokale Datenbank (127.0.0.1 / localhost).");
  process.exit(1);
}

// PGlite bedient alle Verbindungen in einer Sitzung: ohne benannte Prepared Statements, sonst stößt das mit dem laufenden Server zusammen.
if (!url.includes("pgbouncer=true")) process.env.DATABASE_URL = `${url}${url.includes("?") ? "&" : "?"}pgbouncer=true`;

let state: GameState = newGame(SEED);
planAgenda(state);

/** Spielt Aktionen der Reihe nach; Regelverstöße werden übersprungen wie in runBot. */
function play(actions: GameAction[], stopWhenBusy = false): void {
  for (const action of actions) {
    try {
      state = applyAction(state, action).state;
    } catch (error) {
      if (!(error instanceof GameRuleError)) throw error;
    }
    if (stopWhenBusy && daysLeft(state) <= 0) break;
  }
}

// 1. Neun Jahre Spiel: der Mittelstands-Bot investiert, kauft, baut Plattform und Fonds.
const bot = peBot("pendelwerk");
for (let m = 0; m < MONTHS; m++) {
  play(bot.month(state, randomFor(SEED, `bot|${m}`)), true);
  if (bot.end) play(bot.end(state));
  state = applyAction(state, { type: "closeMonth" }).state;
}

// 2. Fuhrpark und Immobilien: was der Bot nicht kauft, kommt von Hand dazu.
state.cash = Math.max(state.cash, 9_000_000);
for (const id of ["suv", "coupe", "cabrio", "fahrer", "jetkarte", "jet"]) play([{ type: "buyVehicle", vehicleId: id }]);
for (const kind of ["penthouse", "gewerbe", "mfh", "wohnung"] as const) {
  const offer = estateRead(state).offers.find((o) => o.kind === kind && kindBlocker(state, kind, netWorth(state)) === null);
  if (offer) play([{ type: "estate", move: "buy", offerId: offer.id, ltv: Math.min(0.6, maxLtv(kind)), binding: 10 }]);
}

// 3. Ein Familienbetrieb steht zum Verkauf, die erste Runde am Tisch ist gespielt.
const random = randomFor(SEED, "showcase|deal");
const deal = targetDeal(ctxOf(state), random, { ev: targetEv(netWorth(state), random), source: "market" });
play([{ type: "takeover", startupId: deal.id, move: "offer", price: Math.round((askNow(deal) * 0.9) / 10_000) * 10_000, vendor: 0.1, earnout: 0, pledge: false }]);

// 4. Ruhige Oberfläche: Einführung erledigt, Neuigkeiten gesehen.
state.onboarding = { ...state.onboarding, done: true, seen: reachedUnlocks(state.reputation).map((u) => u.id) };
play([{ type: "seenTrophies" }]);
state.whatsNew = { seen: LATEST_RELEASE_ID };

async function main(): Promise<void> {
  // 5. Schreiben: Demo-Nutzer und sein Spielstand (ein bestehender wird ersetzt).
  const db = getDb();
  await db.user.upsert({ where: { id: DEMO_USER_ID }, update: {}, create: { id: DEMO_USER_ID, email: DEMO_EMAIL, name: "Demo", emailVerified: new Date() } });
  await db.game.upsert({
    where: { userId: DEMO_USER_ID },
    update: { state: packState(state), month: state.month, revision: { increment: 1 } },
    create: { userId: DEMO_USER_ID, state: packState(state), month: state.month },
  });

  // Sitzung mit Entscheidung: die jüngste, die der Beirat wirklich getroffen hat (Abstimmung und Urteil sind dort zu sehen).
  const decided = [...state.items].reverse().find((i) => i.decision && !i.decision.lapsed && i.decision.ballots?.length);
  const ids = {
    userId: DEMO_USER_ID,
    email: DEMO_EMAIL,
    month: state.month,
    itemId: decided?.id ?? null,
    dealId: deal.id,
    platformId: state.startups.find((s) => s.status === "active" && s.platform)?.id ?? null,
  };
  const file = resolve(__dirname, "../../marketing/.cache/showcase.json");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(ids, null, 2));
  console.log(`Showcase fertig: Monat ${state.month}, Vermögen ${Math.round(netWorth(state)).toLocaleString("de-DE")} €, Ruf ${state.reputation}, Fuhrpark ${state.garage.join(", ")}, Immobilien ${estateRead(state).owned.length}`);
  console.log(ids);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
