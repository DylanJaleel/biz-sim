import Link from "next/link";
import { eurShort } from "@/components/game/format";
import { monthLabel } from "@/lib/game/config";
import { DEAL_KIND, directOfferChance, investorDeals, investorTable, RANK_BONUS } from "@/lib/game/grossdeals";
import { monthsPlayed, yearOf } from "@/lib/game/league";
import type { GameState } from "@/lib/game/types";

const mio = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Mrd. €` : `${v.toLocaleString("de-DE", { maximumFractionDigits: v >= 100 ? 0 : 1 })} Mio. €`);
const deals = (n: number) => (n === 1 ? "1 Deal" : `${n} Deals`);
const SHOWN = 6;

export function Listen({ aktiv }: { aktiv: "investoren" | "berater" | "talente" | "gipfel" }) {
  return (
    <nav className="segmented league__listen" aria-label="Rangliste wählen">
      <Link href="/rangliste" aria-current={aktiv === "investoren" ? "page" : undefined} className={aktiv === "investoren" ? "is-on" : undefined}>
        Investoren
      </Link>
      <Link href="/rangliste?liste=berater" aria-current={aktiv === "berater" ? "page" : undefined} className={aktiv === "berater" ? "is-on" : undefined}>
        M&A-Berater
      </Link>
      <Link href="/rangliste?liste=talente" aria-current={aktiv === "talente" ? "page" : undefined} className={aktiv === "talente" ? "is-on" : undefined}>
        Im Blick
      </Link>
      <Link href="/rangliste?liste=gipfel" aria-current={aktiv === "gipfel" ? "page" : undefined} className={aktiv === "gipfel" ? "is-on" : undefined}>
        Die ganz Großen
      </Link>
    </nav>
  );
}

/** Wer kauft und verkauft am meisten: hier zählt alles, was du selbst bewegst. */
export function Investors({ state, year: wanted }: { state: GameState; year?: number }) {
  const current = yearOf(state.month);
  const fallback = monthsPlayed(state.month, current) === 0 && current > 1 ? current - 1 : current;
  const year = wanted && wanted >= 1 && wanted <= current ? wanted : fallback;
  const played = monthsPlayed(state.month, year);
  const rows = investorTable(state, year);
  const me = rows.find((r) => r.me)!;
  const above = rows[me.rank - 2];
  const top = rows[0]!.volume;
  const mine = investorDeals(state).filter((d) => yearOf(d.month) === year);
  const chance = directOfferChance(state);
  const next = [...RANK_BONUS].reverse().find((b) => b.chance > chance);
  return (
    <div className="page league">
      <header className="page__head">
        <p className="eyebrow">Wirtschaftsblatt</p>
        <h1 className="page__title">Rangliste der Investoren</h1>
        <Listen aktiv="investoren" />
      </header>

      <section className="kpis" aria-label="Dein Stand">
        <div>
          <small>Dein Platz</small>
          <b>
            {me.rank} von {rows.length}
          </b>
          <span>
            {deals(me.count)} im Jahr {year}
          </span>
        </div>
        <div>
          <small>Bewegtes Volumen</small>
          <b>{mio(me.volume)}</b>
          <span>Käufe, Zukäufe, Konsortien, Verkäufe</span>
        </div>
        <div>
          <small>Bis zum nächsten Platz</small>
          <b>{above ? mio(Math.max(0.1, above.volume - me.volume)) : "–"}</b>
          <span>{above ? `hinter ${above.name}` : "Du führst die Liste an."}</span>
        </div>
        <div>
          <small>Direkte Angebote</small>
          <b>{chance > 0 ? `${Math.round(chance * 100)} % im Monat` : "noch keine"}</b>
          <span>{next ? `${Math.round(next.chance * 100)} % ab Platz ${next.rank} am Jahresende` : "Mehr geht nicht."}</span>
        </div>
      </section>

      <div className="investoren">
        <section className="panel" aria-labelledby="investoren-title">
          <div className="panel__row">
            <h2 id="investoren-title" className="panel__title">
              Jahr {year}
              {played < 12 ? ` · nach ${played} von 12 Monaten` : ""}
            </h2>
            <nav className="segmented" aria-label="Jahr">
              {Array.from({ length: Math.min(4, current) }, (_, i) => current - i).map((y) => (
                <Link key={y} href={`/rangliste?jahr=${y}`} aria-current={y === year ? "page" : undefined} className={y === year ? "is-on" : undefined}>
                  {y === current ? "Dieses Jahr" : `Jahr ${y}`}
                </Link>
              ))}
            </nav>
          </div>
          <ol className="league__table" aria-label={`Investoren im Jahr ${year}`}>
            {rows.map((r) => (
              <li key={r.id} className={`investor${r.me ? " is-me" : ""}`}>
                <span className="league__rank">{r.rank}</span>
                <span className="league__name">
                  <b>{r.name}</b>
                  <small>{r.city}</small>
                </span>
                {/* Wurzel statt Volumen: Sonst wäre neben dem größten Haus jeder Balken unsichtbar. */}
                <span className="investor__balken" aria-hidden="true">
                  <i style={{ width: `${Math.max(1, Math.sqrt(r.volume / Math.max(1, top)) * 100)}%` }} />
                </span>
                <span className="league__value">
                  {mio(r.volume)}
                  <small>{deals(r.count)}</small>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <aside className="investoren__seite">
          <section className="panel" aria-labelledby="deals-title">
            <h2 id="deals-title" className="panel__title">
              Das zählt für dich
            </h2>
            {mine.length === 0 ? (
              <p className="muted">In diesem Jahr hast du noch nichts gekauft oder verkauft.</p>
            ) : (
              <ul className="investor-deals">
                {mine.slice(0, SHOWN).map((d) => (
                  <li key={`${d.kind}-${d.name}-${d.month}`}>
                    <b>{d.name}</b>
                    <strong>{eurShort(d.volume)} €</strong>
                    <small>
                      {DEAL_KIND[d.kind]}, {monthLabel(d.month)}
                    </small>
                  </li>
                ))}
                {mine.length > SHOWN && <li className="muted small">und {mine.length - SHOWN} kleinere</li>}
              </ul>
            )}
          </section>
          <section className="panel" aria-labelledby="hoch-title">
            <h2 id="hoch-title" className="panel__title">
              So kommst du höher
            </h2>
            <ul className="investor-wege">
              <li>
                <Link href="/nachfolge">Firmen übernehmen</Link>
                <span>Die Angebote wachsen mit deinem Vermögen, bis zu ganzen Gruppen.</span>
              </li>
              <li>
                <Link href="/nachfolge">Zukäufe selbst suchen</Link>
                <span>Auf der Seite deiner Plattform bestimmst du Art und Größe.</span>
              </li>
              <li>
                <Link href="/portfolio">Eine Firma verkaufen</Link>
                <span>Unter „Gesellschafter“ startest du ein Bieterverfahren.</span>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
