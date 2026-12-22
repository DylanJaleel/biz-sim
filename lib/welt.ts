// Szenenbilder der „Welt um den Laptop“. Die fertigen Bilder und Clips kommen
// nach public/welt/<name>.webp (und .mp4); bis dahin zeigt jede Szene ein
// passendes Bild aus public/boardroom. Nur eintragen, was als Datei existiert.

export interface WeltBild {
  img: string;
  /** 2 bis 4 Sekunden, stumm; läuft einmal, das Standbild bleibt. */
  clip?: string;
  alt: string;
}

export const WELT = {
  "laptop-abend": { img: "/boardroom/buero-stufe2.webp", alt: "Der Abend davor: dein Laptop am Fenster, draußen der Rhein" },
  "buehne-saal": { img: "/boardroom/kunde-buehne.webp", alt: "Der volle Saal, bevor du ans Pult gehst" },
  "buehne-pult": { img: "/boardroom/kunde-boardroom-redner.webp", alt: "Blick vom Pult in die Gesichter der Analysten" },
  pruefer: { img: "/boardroom/kunde-boardroom-saal.webp", alt: "Die Wirtschaftsprüfung legt dir den Abschluss vor" },
  "presse-pulk": { img: "/boardroom/kunde-lobby.webp", alt: "Kamerateams und Mikrofone direkt vor dir" },
  "presse-teppich": { img: "/boardroom/kunde-lobby.webp", alt: "Der Weg zum Eingang der Oper" },
  "presse-oper": { img: "/boardroom/kunde-buehne.webp", alt: "Der überfüllte Saal der Oper" },
  "presse-foyer": { img: "/boardroom/kunde-begruessung.webp", alt: "Gespräche im Foyer" },
} satisfies Record<string, WeltBild>;
