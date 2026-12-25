// Zeichen und Farben einer Marke. Reine Daten, damit Server, Spielregeln und Oberfläche dasselbe benutzen.

export const ZEICHEN = {
  bogen: { name: "Bogen", pfad: "M-16 15V-1a16 16 0 0 1 32 0v16H6V-1a6 6 0 0 0-12 0v16z" },
  raute: { name: "Raute", pfad: "M0-17 17 0 0 17-17 0zM0-6-6 0 0 6 6 0z" },
  stufen: { name: "Stufen", pfad: "M-16 15V6h10v-9H5v-12h11v30z" },
  ring: { name: "Ring", pfad: "M0-16A16 16 0 1 1 0 16 16 16 0 0 1 0-16zM0-7A7 7 0 1 0 7 0h9A16 16 0 0 0 0-16z" },
} as const;
export type ZeichenId = keyof typeof ZEICHEN;

export const MARKENFARBEN = {
  petrol: { name: "Petrol", wert: "#0b4754" },
  nacht: { name: "Nacht", wert: "#14191d" },
  wein: { name: "Wein", wert: "#6b1f2c" },
  tanne: { name: "Tanne", wert: "#1f4a37" },
} as const;
export type MarkenFarbe = keyof typeof MARKENFARBEN;

/** Buchstaben, Ziffern, Leerzeichen und die üblichen Zeichen, 2 bis 16 lang. */
export const NAME_ERLAUBT = /^[\p{L}\p{N}](?:[\p{L}\p{N} &.'-]{0,14}[\p{L}\p{N}.])$/u;
