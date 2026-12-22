// Szenenbilder der „Welt um den Laptop“, alle selbst modelliert: public/welt/<name>.webp
// (und .mp4). Nur eintragen, was als Datei existiert. Was noch auf public/boardroom
// zeigt, wird nirgends eingeblendet (siehe modelliert).

export interface WeltBild {
  /** Leer, solange die Szene noch nicht modelliert ist: dann bleibt der Hintergrund dunkel. */
  img: string;
  /** 2 bis 4 Sekunden, stumm; läuft einmal, das Standbild bleibt. */
  clip?: string;
  alt: string;
}

/** Selbst modellierte Szene, kein älteres Bild aus public/boardroom. */
export const modelliert = (bild: WeltBild) => bild.img.startsWith("/welt/");

export const WELT = {
  schreibtisch: { img: "/welt/schreibtisch.webp", alt: "Dein Schreibtisch am Abend, vor dir der Laptop, draußen die Stadt" },
  garage: { img: "/welt/garage.webp", alt: "Dein Wagen in der Tiefgarage" },
  "fahrt-selbst": { img: "/welt/fahrt-selbst.webp", clip: "/welt/fahrt-selbst.mp4", alt: "Am Steuer, durch die Stadt" },
  "fahrt-fahrer": { img: "/welt/fahrt-fahrer.webp", clip: "/welt/fahrt-fahrer.mp4", alt: "Rückbank der Limousine, der Fahrer fährt" },
  vorfeld: { img: "/welt/vorfeld.webp", alt: "Der Wagen fährt aufs Vorfeld bis an den Jet" },
  einsteigen: { img: "/welt/einsteigen.webp", alt: "Die Treppe in den Jet" },
  abheben: { img: "/welt/abheben.webp", alt: "Der Jet hebt ab" },
  "kabine-jet": { img: "/welt/kabine-jet.webp", alt: "Kabine des Jets mit deinen Unterlagen" },
  "ankunft-stadt": { img: "/boardroom/stadt-frankfurt.webp", alt: "Ankunft in der Stadt" },
  notar: { img: "/welt/notar.webp", alt: "Am Tisch beim Notar, der Vertrag liegt bereit" },
  // Zahlentag und Presse: sobald public/welt/<name>.webp da ist, hier eintragen.
  "laptop-abend": { img: "/welt/schreibtisch.webp", alt: "Der Abend davor: dein Laptop, draußen die Stadt" },
  "buehne-saal": { img: "/welt/buehne-pult.webp", alt: "Der volle Saal, bevor du ans Pult gehst" },
  "buehne-pult": { img: "/welt/buehne-pult.webp", alt: "Blick vom Pult in den vollen Saal" },
  pruefer: { img: "/welt/pruefer.webp", alt: "Die Wirtschaftsprüfung legt dir den Abschluss vor" },
  "presse-pulk": { img: "/welt/presse-pulk.webp", alt: "Sechs Mikrofone direkt vor dir, dahinter die Kamerateams" },
  "presse-teppich": { img: "/welt/presse-teppich.webp", alt: "Der rote Teppich zur Oper, links und rechts Fotografen" },
  "presse-oper": { img: "/welt/presse-oper.webp", alt: "Der überfüllte Saal der Oper" },
  "presse-foyer": { img: "/welt/presse-foyer.webp", alt: "Gespräche im Foyer" },
} satisfies Record<string, WeltBild>;
