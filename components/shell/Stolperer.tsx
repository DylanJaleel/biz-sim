"use client";

/** Statt einer leeren englischen Seite: sagen, was los ist, und an Ort und Stelle weitermachen. */
export function Stolperer({ retry }: { retry: () => void }) {
  return (
    <div className="page stolperer">
      <section className="panel" role="alert">
        <h1>Diese Seite hat gerade gehakt</h1>
        <p>Dein Spielstand ist gespeichert, es ist nichts verloren.</p>
        <div className="stolperer__wege">
          <button type="button" className="btn btn--primary" onClick={retry}>
            Weiterspielen
          </button>
          {/* Voller Neustart der Seite, falls sich die Anwendung selbst verhakt hat. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="btn" href="/">
            Neu laden
          </a>
        </div>
      </section>
    </div>
  );
}
