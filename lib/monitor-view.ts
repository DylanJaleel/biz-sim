import { eurShort } from "@/components/game/format";
import { cockpitRows } from "./game/cockpit";
import { netWorth } from "./game/engine";
import { estatePage } from "./game/wealth-views";
import { ASSETS, holdingsValue, LISTED, listedPrice, REGIME_LABEL, stakesValue } from "./game/market";
import { schreibtischView } from "./schreibtisch";
import { monthLabel } from "./game/config";
import type { GameState } from "./game/types";

// Was auf den Monitoren im Arbeitszimmer steht: echte Werte aus dem Spielstand, als einfache Daten für den Browser.

export interface MonitorView {
  vermoegen: { wert: string; seit: string; ton?: "pos" | "neg"; kurve: number[]; posten: { name: string; wert: string; ton?: "pos" | "neg" }[] };
  markt: { lage: string; schlagzeile: string; zeilen: { id: string; name: string; art: string; kurs: string; ton?: "pos" | "neg"; wert: string; kurve: number[] }[] };
  firmen: { id: string; titel: string; licht: "green" | "yellow" | "red"; zeile: string; wert: string; href: string }[];
  termine: { id: string; titel: string; zeile: string; href: string }[];
  post: { id: string; titel: string; zeile: string; href: string }[];
  immobilien: { id: string; titel: string; zeile: string; wert: string; href: string }[];
}

const euro = (v: number) => `${eurShort(v)} €`;
const prozent = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const ton = (v: number) => (v > 0.0005 ? ("pos" as const) : v < -0.0005 ? ("neg" as const) : undefined);

export function monitorView(state: GameState): MonitorView {
  const m = state.market;
  const v = schreibtischView(state);
  const worth = netWorth(state);
  const past = [...state.reports].reverse().filter((r) => r.worth !== undefined);
  const last = past.at(-1)?.worth;
  const rel = last ? worth / last - 1 : 0;
  const monat = (now: number, kurve: number[]) => {
    const vor = kurve.at(-2);
    return vor ? now / vor - 1 : 0;
  };
  const zeile = (id: string, name: string, art: string, kurs: number, kurve: number[], wert: number) => {
    const d = monat(kurs, kurve);
    return { id, name, art, kurs: prozent(d), ton: ton(d), wert: wert > 0 ? euro(wert) : "–", kurve: kurve.slice(-18) };
  };
  // Was dir gehört, zuerst; dann der übrige Markt.
  const zeilen = [
    ...ASSETS.filter((a) => a.vol > 0).map((a) => zeile(a.id, a.name, a.kind, m.prices[a.id], m.history.map((h) => h.prices[a.id]), m.holdings[a.id] * m.prices[a.id])),
    ...LISTED.map((l) => {
      const anteil = Object.entries(m.stakes ?? {}).find(([id]) => id === l.id)?.[1];
      return zeile(l.id, l.name, l.sector, listedPrice(m, l.id), m.history.map((h) => h.listed?.[l.id] ?? l.price0), (anteil?.shares ?? 0) * listedPrice(m, l.id));
    }),
  ].sort((a, b) => Number(b.wert !== "–") - Number(a.wert !== "–"));
  return {
    vermoegen: {
      wert: euro(worth),
      seit: last ? `${prozent(rel)} seit ${monthLabel(past.at(-1)!.month)}` : "Dein erster Monat",
      ton: ton(rel),
      kurve: [...past.slice(-23).map((r) => r.worth!), worth],
      posten: [
        { name: "Konto", wert: euro(v.konto) },
        { name: "Depot", wert: euro(holdingsValue(m) + stakesValue(m, "p")) },
        { name: "Ein, letzter Monat", wert: v.letzter ? euro(v.letzter.ein) : "–", ton: "pos" },
        { name: "Aus, letzter Monat", wert: v.letzter ? euro(v.letzter.aus) : "–", ton: "neg" },
      ],
    },
    markt: { lage: REGIME_LABEL[m.regime], schlagzeile: m.headline, zeilen: zeilen.slice(0, 6) },
    firmen: cockpitRows(state)
      .sort((a, b) => b.needs - a.needs || b.value - a.value)
      .slice(0, 6)
      .map((r) => ({ id: r.id, titel: r.name, licht: r.light, zeile: r.actions[0] ?? r.satz, wert: r.value > 0 ? euro(r.value) : r.tag, href: `/firma/${r.id}${r.step ? `#${r.step.hash}` : ""}` })),
    termine: [...v.momente.map((x) => ({ id: x.id, titel: x.title, zeile: x.label, href: x.href })), ...v.termine.map((t) => ({ id: t.id, titel: t.titel, zeile: t.wo, href: t.href }))].slice(0, 6),
    post: state.mails
      .filter((x) => !x.read)
      .sort((a, b) => b.month - a.month)
      .slice(0, 6)
      .map((x) => ({ id: x.id, titel: x.subject, zeile: x.from, href: "/post" })),
    immobilien: [...estatePage(state).owned]
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
      .map((p) => ({ id: p.id, titel: p.name, zeile: p.cityName, wert: euro(p.value), href: "/immobilien" })),
  };
}
