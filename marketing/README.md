# Marketing-Bilder und Logo-Paket

Alles hier entsteht per Skript und lässt sich jederzeit neu erzeugen (zum Beispiel nach einem Designwechsel im Spiel).

## Ein Befehl

```
npm run marketing
```

Voraussetzung: der lokale Server läuft (Web `MARKETING_WEB_PORT`, Standard 3200; Datenbank `MARKETING_PG_PORT`, Standard 5435; oder `MARKETING_BASE_URL` / `DATABASE_URL` setzen). Playwright kommt global (`NODE_PATH=/opt/node-tools/node_modules`, wird gesetzt, falls leer).
Der Showcase-Schritt schreibt nur in eine lokale Datenbank (127.0.0.1 / localhost) und bricht sonst ab.

Server starten (Beispiel, im Projektordner):

```
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5435/postgres?sslmode=disable&connection_limit=3" \
  npx pglite-server --db=./.pglite-data --port=5435 --max-connections=5 --run "npx next dev -p 3200"
```

## Schritte einzeln

| Befehl | Was passiert |
| --- | --- |
| `npm run marketing:showcase` | Ein Bot spielt deterministisch (Seed 7) gut acht Jahre, dazu Fuhrpark, Immobilien, eine Übernahme am Tisch (Runde 1 gespielt) und eine Due Diligence. Spielstand des Demo-Nutzers `demo@boardroom.local` in der lokalen DB; Ids der Seiten in `marketing/.cache/showcase.json`. |
| `npm run marketing:capture` | Meldet den Demo-Nutzer mit einem selbst ausgestellten Session-Token an und fotografiert 7 Seiten in 3 Formaten nach `marketing/.cache/shots/` (Desktop 1440×900 @2, Tablet 1366×1024 @2, Handy quer 956×440 @3). Fehler- und Login-Seiten werden erkannt und wiederholt. |
| `npm run marketing:brand` | Logo-Paket nach `marketing/brand/` (siehe unten). |
| `npm run marketing:render` | Rahmen-Vorlagen mit Texten aus `manifest.json` nach `marketing/out/` (JPEG, Qualität 90, sRGB) plus Übersicht `marketing/out/index.html`. |

## Ergebnis

`marketing/brand/` (PNG)
- `wortmarke-dunkel.png` 1748×448, dunkel auf hell (#eef2f3)
- `wortmarke-weiss.png` 1748×448, weiß auf Petrol-Verlauf
- `wortmarke-schwarz.png` 1748×448, einfarbig schwarz, transparent
- `zeichen-1024.png` 1024×1024, Zeichen allein, transparent
- `app-icon-1024.png` 1024×1024, vollflächig, ohne Ecken und ohne Alpha (die Rundung macht der App Store)

`marketing/out/` (JPEG)
- `blog/titelbild-1600x900.jpg`, `blog/social-og-1200x630.jpg`, `blog/social-quadrat-1080x1080.jpg`
- `store/ipad/1..5-*-2752x2064.jpg` (iPad 13" quer)
- `store/iphone/1..5-*-2868x1320.jpg` (iPhone 6,9" quer)

## Anpassen

- Überschriften, Unterzeilen, Bildzuordnung: `marketing/manifest.json` (`\n` im Titel = Zeilenumbruch).
- Gestaltung: `marketing/templates/*.html` und `base.css` (Richtung „Petrol“, Schrift Geist lokal in `marketing/fonts`, SIL Open Font License).
- Seiten und Bildschirmgrößen der Screenshots: `scripts/marketing/capture.mjs`.
- Das Zeichen (`public/brand/mark.svg`) wird nicht verändert, nur eingebettet.

Hinweis: PGlite bedient alle Verbindungen in einer Sitzung. Direkt nach dem Showcase-Schritt kann der Server kurz Fehlerseiten liefern; die Aufnahme wiederholt automatisch.
