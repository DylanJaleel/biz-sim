import { figurFuer } from "./game/faelle";
import type { Figur } from "./game/fall-regeln";
import { YACHTS } from "./game/lifestyle";
import { contactRead, personOf, TRAIT_LABEL } from "./game/network";
import { anliegenText, anliegenWahl, GEMEINSAM, gastSperreToern, OFFEN, ROUTEN, routeOf, TOERN, toernKosten, toernPlaetze, toernRead, toernSperre, vermittlung, vertraegtSichNicht, type AnliegenWahl, type Gemeinsam, type RouteId, type ToernBericht } from "./game/toern";
import type { GameState } from "./game/types";

// Das Wochenende an Bord als einfache Daten für den Browser. Verborgene Anliegen bleiben auf dem Server.

const TAGE = ["Freitag", "Samstag", "Sonntag"];

export interface AnBordView {
  route: string;
  wann: string;
  moment: number;
  momente: number;
  zuEnde: boolean;
  log: string[];
  gaeste: {
    id: string;
    name: string;
    rolle: string;
    art: string;
    laune: number;
    figur: Figur;
    /** Redet schon offen, wenn du jetzt fragst. */
    bereit: boolean;
    anliegen?: { text: string; wahl: AnliegenWahl[]; fertig: boolean };
    /** Mit wem es an einem Tisch kracht. */
    gegen: string[];
  }[];
  streit?: { frage: string; wahl: AnliegenWahl[] };
  presse?: { frage: string; wahl: AnliegenWahl[] };
  gemeinsam: { id: Gemeinsam; name: string; text: string; sperre: boolean }[];
  honorar?: number;
}

export interface ToernView {
  yacht?: { id: "motor" | "super"; name: string };
  sperre: string | null;
  plaetze: number;
  tage: number;
  routen: { id: RouteId; name: string; weg: string; text: string; kosten: number; presse: string }[];
  leute: { id: string; name: string; rolle: string; art: string; waerme: number; sperre: string | null; gegen: string[] }[];
  bericht?: ToernBericht & { route: RouteId; ort: string };
  anBord?: AnBordView;
}

export function toernView(state: GameState): ToernView {
  const y = state.lifestyle?.yacht;
  const t = toernRead(state);
  const name = (id: string) => personOf(state, contactRead(state, id)).name;
  const bekannt = state.contacts.filter((c) => c.met).map((c) => c.id);
  return {
    ...(y ? { yacht: { id: y.id, name: YACHTS[y.id].name } } : {}),
    sperre: toernSperre(state),
    plaetze: toernPlaetze(state),
    tage: TOERN.tage,
    routen: ROUTEN.map((r) => ({ id: r.id, name: r.name, weg: r.weg, text: r.text, kosten: toernKosten(state, r), presse: r.presse > 0.5 ? "Viele Kameras" : r.presse > 0.2 ? "Manchmal Kameras" : "Kaum Kameras" })),
    leute: bekannt
      .map((id) => {
        const c = contactRead(state, id);
        const p = personOf(state, c);
        return { id, name: p.name, rolle: p.role, art: TRAIT_LABEL[p.trait], waerme: Math.round(c.warmth), sperre: gastSperreToern(state, id), gegen: bekannt.filter((x) => x !== id && vertraegtSichNicht(state, id, x)) };
      })
      .sort((a, b) => Number(a.sperre !== null) - Number(b.sperre !== null) || b.waerme - a.waerme),
    ...(t.bericht ? { bericht: { ...t.bericht, ort: routeOf(t.bericht.route)!.name } } : {}),
    ...(t.fahrt ? { anBord: anBord(state, name) } : {}),
  };
}

function anBord(state: GameState, name: (id: string) => string): AnBordView {
  const t = toernRead(state).fahrt!;
  const vergeben: Figur[] = [];
  const zuEnde = t.moment >= TOERN.momente;
  const paar = ["gibt", "sucht"].every((a) => t.gaeste.some((g) => g.art === a && g.offen && !g.fertig));
  return {
    route: routeOf(t.route)!.name,
    wann: zuEnde ? "Sonntag, zurück im Hafen" : `${TAGE[Math.floor(t.moment / 2)]}, ${t.moment % 2 === 0 ? "Vormittag" : "Abend"}`,
    moment: t.moment,
    momente: TOERN.momente,
    zuEnde,
    log: t.log,
    gaeste: t.gaeste.map((g) => {
      const p = personOf(state, contactRead(state, g.id));
      const figur = figurFuer(p.name, p.female, vergeben);
      vergeben.push(figur);
      return {
        id: g.id,
        name: p.name,
        rolle: p.role,
        art: TRAIT_LABEL[p.trait],
        laune: Math.round(g.laune),
        figur,
        bereit: g.laune >= OFFEN,
        ...(g.offen ? { anliegen: { text: anliegenText(state, g), wahl: anliegenWahl(state, g), fertig: g.fertig } } : {}),
        gegen: t.gaeste.filter((x) => x.id !== g.id && vertraegtSichNicht(state, g.id, x.id)).map((x) => name(x.id)),
      };
    }),
    ...(t.streit
      ? {
          streit: {
            frage: `${name(t.streit.a)} und ${name(t.streit.b)} streiten`,
            wahl: [
              { label: "Beide an einen Tisch", text: "Gelingt eher, wenn du ausgeruht bist. Klappt es, sind beide bester Laune" },
              { label: `${name(t.streit.a)} recht geben`, text: "Sofort Ruhe, aber die andere Person trägt es dir nach" },
              { label: `${name(t.streit.b)} recht geben`, text: "Sofort Ruhe, aber die andere Person trägt es dir nach" },
            ],
          },
        }
      : {}),
    ...(t.presse === "da"
      ? {
          presse: {
            frage: "Fotografen im Schlauchboot",
            wahl: [
              { label: "Winken", text: "Gesellige, Golfer und Sportler mögen das. Sind sie in der Überzahl, steigt dein Ruf, sonst sinkt er" },
              { label: "Alle unter Deck", text: "Sicher. Kostet alle 5 Laune" },
              { label: "Den Kapitän hinüberschicken", text: "Kostet 12.000 €. Es gibt keine Bilder" },
            ],
          },
        }
      : {}),
    gemeinsam: (Object.keys(GEMEINSAM) as Gemeinsam[]).filter((g) => !t.gemeinsam.includes(g)).map((id) => ({ id, name: GEMEINSAM[id].name, text: GEMEINSAM[id].text, sperre: state.cash < GEMEINSAM[id].kosten })),
    ...(paar ? { honorar: vermittlung(state, t).honorar } : {}),
  };
}
