import { schutzKosten } from "./ruhm";
import { complianceCost } from "./grauzone";
import { homeRead, STAFF } from "./home-life";
import { luxKosten, sitzOf } from "./luxemburg";
import { YACHTS } from "./lifestyle";
import { eur, type Ctx } from "./mna-core";
import { advisorFee, holdingsOf } from "./tax";
import { capacityOf, currentMandates, loadOf, rolleVon } from "./team";
import { garageOf } from "./travel";
import type { GameState } from "./types";
import { rang } from "./ruf";

// Deine persönliche Assistenz: hält dir den Rücken frei, legt Reisen zusammen,
// führt die Gehaltsliste und meldet, was darin auffällt. Mit Vertrauen übernimmt
// sie mehr: erst Vollmacht, dann die Leitung deines Büros mit Beteiligung.

export type AssistenzId = "winkelmann" | "rehm" | "sommer" | "grund";

export interface AssistenzDef {
  id: AssistenzId;
  name: string;
  female: boolean;
  alter: number;
  vita: string;
  kann: string;
  aber: string;
  gehalt: number;
  /** Arbeitstage, die du im Monat gewinnst, vom ersten Monat an. */
  tage: number;
  /** Monate, bis diese Person so arbeitet wie die anderen. */
  lernt: number;
  haus?: string;
  ruf?: number;
}

export const ASSISTENZEN: AssistenzDef[] = [
  { id: "winkelmann", name: "Clara Winkelmann", female: true, alter: 34, vita: "Führte sechs Jahre das Büro einer Klinikleitung.", kann: "Plant Reisen so, dass sie zusammenpassen", aber: "Kennt dein Netzwerk noch nicht", gehalt: 5_800, tage: 1, lernt: 0 },
  { id: "rehm", name: "Tobias Rehm", female: false, alter: 27, vita: "Kommt direkt von der Universität und lernt schnell.", kann: "Günstig und ehrgeizig", aber: "Braucht ein halbes Jahr, bis er dir einen Tag spart", gehalt: 3_900, tage: 0, lernt: 6 },
  { id: "sommer", name: "Margarethe Sommer", female: true, alter: 57, vita: "Drei Vorstände, dreißig Jahre, kein vergessener Termin.", kann: "Spart dir vom ersten Tag an zwei Tage im Monat", aber: "Sagt dir, wenn sie etwas für Verschwendung hält", gehalt: 7_400, tage: 2, lernt: 0 },
  { id: "grund", name: "Philippa Grund", female: true, alter: 41, vita: "Rechte Hand des Chefs bei Rheinhold Kapital.", kann: "Zwei Tage im Monat, und du musst nichts zweimal sagen", aber: "Teuer, und Rheinhold Kapital wird es dir nicht vergessen", gehalt: 10_800, tage: 2, lernt: 0, haus: "Rheinhold Kapital", ruf: 60 },
];

export interface Assistenz {
  id: AssistenzId;
  gehalt: number;
  seit: number;
  vertrauen: number;
  gesicht?: string;
  /** 0 Assistenz, 1 mit Vollmacht, 2 leitet dein Büro und ist beteiligt. */
  stufe: 0 | 1 | 2;
  /** Bis zu diesem Monat plant sie deine Reisen in Blöcken. */
  buendelt?: number;
}

export type AssistenzAction = { type: "assistenz"; move: "einstellen"; id: AssistenzId } | { type: "assistenz"; move: "entlassen" };

export const STUFEN = ["Assistenz", "Assistenz mit Vollmacht", "Leitet dein Büro"] as const;
/** Anteil am Wertzuwachs deines Vermögens, einmal im Jahr, ab Stufe 2. */
export const BETEILIGUNG = 0.0025;

export const assistenzDef = (id: string) => ASSISTENZEN.find((a) => a.id === id);
export const assistenzName = (state: Pick<GameState, "assistenz">) => (state.assistenz ? assistenzDef(state.assistenz.id)!.name : "");
export const assistenzGehalt = (state: Pick<GameState, "assistenz">) => state.assistenz?.gehalt ?? 0;
export const vermittlung = (d: AssistenzDef) => d.gehalt * (d.haus ? 4 : 2);

/** Arbeitstage, die sie dir im Monat abnimmt. */
export function assistenzTage(state: Pick<GameState, "assistenz" | "month">): number {
  const a = state.assistenz;
  if (!a) return 0;
  const d = assistenzDef(a.id)!;
  const kann = d.lernt > 0 && state.month - a.seit >= d.lernt ? 1 : d.tage;
  return kann + (a.stufe > 0 ? 1 : 0);
}

export function assistenzSperre(state: GameState, id: string): string | null {
  const d = assistenzDef(id);
  if (!d) return "Diese Person gibt es nicht.";
  if (state.assistenz?.id === id) return "Arbeitet schon für dich.";
  if (state.assistenz) return "Du hast schon eine Assistenz.";
  if (d.ruf && rang(state) < d.ruf) return `Hört dir erst ab Ruf ${d.ruf} zu.`;
  if (state.cash < vermittlung(d)) return `Die Vermittlung kostet ${eur(vermittlung(d))}.`;
  return null;
}

export function playAssistenz(ctx: Ctx, a: AssistenzAction): void {
  const { state } = ctx;
  if (a.move === "entlassen") {
    if (!state.assistenz) return ctx.fail("Du hast keine Assistenz.");
    // Ein Monatsgehalt zum Abschied.
    state.cash -= state.assistenz.gehalt;
    delete state.assistenz;
    return;
  }
  const why = assistenzSperre(state, a.id);
  if (why) return ctx.fail(why);
  const d = assistenzDef(a.id)!;
  ctx.spend("hire", `Gespräch mit ${d.name}`, 1);
  state.cash -= vermittlung(d);
  state.assistenz = { id: d.id, gehalt: d.gehalt, seit: state.month, vertrauen: 55, stufe: 0 };
  ctx.mail({ kind: "system", from: d.name, subject: "Ihr Kalender, ab heute", body: `Ich lege Termine, die nah beieinander liegen, auf eine Reise. Ich führe die Gehaltsliste und melde mich, wenn darin etwas nicht passt. Einmal im Quartal sage ich Ihnen in der Runde, was mir aufgefallen ist.` });
}

// ---------------------------------------------------------------------------
// Gehaltsliste
// ---------------------------------------------------------------------------

export interface Lohnzeile {
  id: string;
  name: string;
  rolle: string;
  betrag: number;
  href: string;
  gruppe: "firmen" | "buero" | "privat";
  /** Arbeitet für deine Firmen: Das kann auch eine Holding bezahlen. */
  vonHolding?: boolean;
}

/** Alle, die du selbst jeden Monat bezahlst. Leute in den Firmen stehen in deren Büchern. */
export function gehaltsliste(state: GameState, vermoegen: number): Lohnzeile[] {
  const out: Lohnzeile[] = [];
  for (const m of state.team ?? []) {
    const n = currentMandates(m).length;
    out.push({ id: m.id, name: m.name, rolle: `${rolleVon(m)}, ${n === 0 ? "ohne Firma" : n === 1 ? "eine Firma" : `${n} Firmen`}`, betrag: m.salary, href: "/holding/team", gruppe: "firmen", vonHolding: true });
  }
  if (state.assistenz) out.push({ id: "assistenz", name: assistenzName(state), rolle: STUFEN[state.assistenz.stufe], betrag: state.assistenz.gehalt, href: "/gehaelter", gruppe: "buero", vonHolding: true });
  const chef = state.press?.chief;
  if (chef) out.push({ id: "presse", name: chef.name, rolle: "Pressestelle", betrag: chef.salary, href: "/presse", gruppe: "buero", vonHolding: true });
  if (state.ruhm?.schutz) out.push({ id: "schutz", name: "Personenschutz", rolle: "Hält Fremde von dir und deinem Haus fern", betrag: schutzKosten(state), href: "/bekanntheit", gruppe: "privat", vonHolding: true });
  if (state.gray?.compliance !== undefined) out.push({ id: "compliance", name: "Compliance-Abteilung", rolle: "Prüft Geschäfte, bevor es jemand anderes tut", betrag: complianceCost(state, vermoegen), href: "/akte", gruppe: "buero" });
  for (const h of holdingsOf(state)) if (h.lux?.substance) out.push({ id: `lux-${h.id}`, name: sitzOf(h).chef.name, rolle: `Führt ${h.name} in Luxemburg, mit Büro`, betrag: luxKosten(h), href: `/karte?ort=${h.id}`, gruppe: "buero" });
  if (state.tax?.advisor !== undefined) out.push({ id: "steuer", name: "Steuerkanzlei", rolle: `Jahreshonorar ${eur(advisorFee(state))}, auf den Monat gerechnet`, betrag: Math.round(advisorFee(state) / 12), href: "/steuern", gruppe: "buero" });
  const fahrer = garageOf(state).find((v) => v.kind === "chauffeur");
  if (fahrer) out.push({ id: "fahrer", name: "Fahrer", rolle: "Fährt dich, wann du willst", betrag: fahrer.upkeep, href: "/fuhrpark", gruppe: "privat" });
  const zuhause = homeRead(state).staff;
  for (const p of STAFF.filter((x) => zuhause.includes(x.id))) out.push({ id: p.id, name: p.name, rolle: "Zuhause", betrag: p.lohn, href: "/schreibtisch", gruppe: "privat" });
  const yacht = state.lifestyle?.yacht;
  if (yacht) out.push({ id: "yacht", name: "Crew der Yacht", rolle: `${YACHTS[yacht.id].name}, mit Liegeplatz und Wartung`, betrag: YACHTS[yacht.id].upkeep, href: "/lebensstil", gruppe: "privat" });
  return out;
}

export interface Auffaellig {
  id: string;
  text: string;
  /** Wen du dafür freistellen könntest. */
  zeile?: string;
  betrag?: number;
}

/** Was an der Gehaltsliste nicht passt, aus dem, was wirklich passiert ist. */
export function auffaelligkeiten(state: GameState): Auffaellig[] {
  const out: Auffaellig[] = [];
  for (const m of state.team ?? []) {
    const n = loadOf(state, m);
    const gesund = capacityOf(m);
    if (n === 0 && state.month - m.hired >= 2) out.push({ id: `leer-${m.id}`, text: `${m.name} hat keine Firma und kostet ${eur(m.salary)} im Monat.`, zeile: m.id, betrag: m.salary });
    if (n > gesund) out.push({ id: `voll-${m.id}`, text: `${m.name} trägt ${n} Firmen, wenn man große doppelt zählt. Gut gehen ${gesund}.` });
  }
  const h = homeRead(state);
  const zuletztGast = Math.max(0, ...Object.values(h.hosted));
  if (h.staff.includes("koch") && state.month - zuletztGast >= 4 && state.month >= 4) out.push({ id: "koch", text: "Die Köchin hatte seit vier Monaten keine Gäste zu versorgen.", zeile: "koch", betrag: STAFF.find((s) => s.id === "koch")!.lohn });
  if (state.press?.chief && state.month - state.press.chief.hired >= 6 && state.press.stories.length === 0) {
    const letzte = Math.max(0, ...state.press.past.map((p) => p.month));
    if (state.month - letzte >= 6) out.push({ id: "presse", text: `Über dich stand seit einem halben Jahr nichts in der Zeitung. ${state.press.chief.name} hat wenig zu tun.`, zeile: "presse", betrag: state.press.chief.salary });
  }
  if ((state.garage ?? []).includes("fahrer") && !garageOf(state).some((v) => v.fond)) out.push({ id: "fahrer", text: "Dein Fahrer fährt einen gemieteten Wagen. Du besitzt keinen mit Platz im Fond.", zeile: "fahrer" });
  const frei = state.startups.filter((s) => s.status === "active" && !s.corporate && !(state.team ?? []).some((m) => currentMandates(m).some((x) => x.id === s.id)));
  if ((state.team ?? []).length > 0 && frei.length >= 3) out.push({ id: "frei", text: `${frei.length} Firmen betreut niemand, darunter ${frei[0]!.name}. Das bleibt an dir hängen.` });
  return out;
}

/** Einmal im Jahr, ab Stufe 2: ihr Anteil am Zuwachs deines Vermögens. */
export function assistenzAnteil(state: GameState, zuwachs: number): number {
  if (!state.assistenz || state.assistenz.stufe < 2) return 0;
  const anteil = Math.round(Math.max(0, zuwachs) * BETEILIGUNG);
  state.cash -= anteil;
  return anteil;
}
