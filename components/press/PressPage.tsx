import Link from "next/link";
import { ActionButton } from "@/components/game/ActionButton";
import { currentGame } from "@/lib/current-game";
import { pressPageView } from "@/lib/game/press-views";
import { StoryCard } from "./StoryCard";

// Presse & Zahlentag: die Titelseite aus dem Spielstand, laufende Geschichten,
// deine Glaubwürdigkeit und die fünf Häuser.

const delta = (n: number) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;

export async function PressPage() {
  const { state, revision } = await currentGame();
  const v = pressPageView(state);
  return (
    <div className="page press">
      <header className="page__head">
        <p className="eyebrow">
          <Link href="/">Büro</Link> › Presse &amp; Zahlentag
        </p>
        <h1 className="page__title">Presse &amp; Zahlentag</h1>
        <p className="page__lead">Was heute über dich in der Zeitung steht, wer daran schreibt und wann du wieder am Pult stehst.</p>
      </header>

      {v.tasks.length > 0 && (
        <ul className="press__tasks" aria-label="Das wartet auf dich">
          {v.tasks.map((t) => (
            <li key={t.href}>
              <Link href={t.href}>
                <small>{t.label}</small>
                <b>{t.title}</b>
                <span>{t.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="press__grid">
        <div className="press__main">
          <section className="gazette" aria-labelledby="paper-title">
            <header className="gazette__masthead">
              <span>{v.month}</span>
              <h2 id="paper-title">Wirtschaftsblatt</h2>
              <span>Unternehmen &amp; Märkte</span>
            </header>
            <article className="gazette__lead">
              {v.front.lead.house && <small>{v.front.lead.house}</small>}
              <h3>{v.front.lead.title}</h3>
              <p>{v.front.lead.text}</p>
            </article>
            {v.front.items.length > 0 && (
              <div className="gazette__items">
                {v.front.items.map((n, i) => (
                  <article key={i}>
                    <h4>{n.title}</h4>
                    <p>{n.text}</p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="stories-title">
            <h2 id="stories-title" className="press__h">
              Laufende Geschichten
            </h2>
            {v.stories.length > 0 ? (
              v.stories.map((s) => <StoryCard key={`${s.id}-${s.phase}`} s={s} revision={revision} />)
            ) : (
              <div className="card">
                <p className="muted">Gerade schreibt niemand an dir. Geschichten entstehen aus dem, was du tust: große Käufe und Verkäufe, Sparprogramme, verfehlte Prognosen, offene Spuren.</p>
              </div>
            )}
          </section>
          {v.past.length > 0 && (
            <details className="card press__archive">
              <summary>Archiv</summary>
              <ul>
                {v.past.map((p, i) => (
                  <li key={i}>
                    <small>{p.month}</small> <b>{p.title}</b> <span>{p.text}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <aside className="press__side">
          <section className="card" aria-labelledby="cred-title">
            <h2 id="cred-title">Glaubwürdigkeit</h2>
            <p className="press__cred">
              <b>{v.cred.value}</b>
              <span>{v.cred.label}</span>
            </p>
            <meter min={0} max={100} low={35} high={60} optimum={100} value={v.cred.value} aria-label={`Glaubwürdigkeit ${v.cred.value} von 100`} />
            <p className="muted small">Sie entscheidet, wie viel dir der Markt von einer Prognose abnimmt, was Investoren in der nächsten Runde zahlen, wie die Bank rechnet und wie viel von deinen Zitaten gedruckt wird.</p>
            <p className="small">{v.cred.record}</p>
            {v.cred.log.length > 0 && (
              <ul className="press__log">
                {v.cred.log.map((l, i) => (
                  <li key={i}>
                    <b className={l.delta > 0 ? "pos" : "neg"}>{delta(l.delta)}</b> {l.text}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card" aria-labelledby="day-title">
            <h2 id="day-title">Zahlentag</h2>
            <p>{v.next.company ? `Nächster Termin: ${v.next.label}, voraussichtlich ${v.next.company}.` : "Noch ist keine deiner Firmen groß genug, dass jemand Zahlen von dir hören will. Das beginnt mit einer Mehrheit oder Führungsrolle ab 1,5 Mio. € Firmenwert."}</p>
            {(v.forecasts.length > 0 || v.promises.length > 0) && (
              <ul className="press__log">
                {v.forecasts.map((f, i) => (
                  <li key={`f${i}`}>
                    <b>{f.due}</b> Prognose {f.name}: Umsatz {f.value}
                  </li>
                ))}
                {v.promises.map((p, i) => (
                  <li key={`p${i}`}>
                    <b>{p.due}</b> Zusage {p.name}: {p.text}. Stand: {p.now}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card" aria-labelledby="chief-title">
            <h2 id="chief-title">Pressestelle</h2>
            {v.chief ? (
              <>
                <p>
                  {v.chief.name} ruft zurück, wenn du es nicht tust, und nimmt den Geschichten etwas Schärfe. {v.chief.salary} im Monat.
                </p>
                <h3>Was auf dich zukommt</h3>
                {v.chief.threats.length > 0 ? (
                  <ul className="press__log">
                    {v.chief.threats.map((t, i) => (
                      <li key={i}>
                        <b>{t.title}</b> {t.text}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted small">Sie hat herumtelefoniert. Es liegt nichts gegen dich in der Schublade.</p>
                )}
                <ActionButton action={{ type: "press", move: "fire" }} revision={revision} variant="ghost" size="sm">
                  Stelle streichen (ein Monatsgehalt)
                </ActionButton>
              </>
            ) : (
              <>
                <p>
                  Eine Pressechefin übernimmt das Tagesgeschäft und sagt dir vorher, welche Geschichte droht. {v.chiefOffer!.salary} im Monat, Vermittlung {v.chiefOffer!.fee}.
                </p>
                <ActionButton action={{ type: "press", move: "hire" }} revision={revision} days={1} disabled={v.chiefOffer!.blocker !== null}>
                  Einstellen
                </ActionButton>
                {v.chiefOffer!.blocker && <p className="muted small">{v.chiefOffer!.blocker}</p>}
              </>
            )}
          </section>

          <section className="card" aria-labelledby="people-title">
            <h2 id="people-title">Die fünf Häuser</h2>
            <ul className="press__people">
              {v.journalists.map((j) => (
                <li key={j.id}>
                  <div>
                    <b>{j.name}</b>
                    <span className={`tag ${j.att >= 12 ? "tag--go" : j.att <= -12 ? "tag--no" : ""}`}>{j.label}</span>
                  </div>
                  <small>
                    {j.house}, {j.desk}
                  </small>
                  <p>{j.drive}</p>
                  {j.memory.length > 0 && (
                    <ul>
                      {j.memory.map((m, i) => (
                        <li key={i}>
                          {m.month}: {m.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
