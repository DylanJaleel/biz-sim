import { Archivo_Black, Jost, Montserrat, Oswald, Playfair_Display, Libre_Caslon_Text } from "next/font/google";
import type { LogoSchrift } from "@/lib/firmen-logo";

// Die sechs Schriften, in denen Firmenlogos gesetzt sind. Geladen wird nur, was wirklich im Bild steht.

const edel = Playfair_Display({ weight: "700", subsets: ["latin"], preload: false });
const schmal = Oswald({ weight: "600", subsets: ["latin"], preload: false });
const breit = Montserrat({ weight: "700", subsets: ["latin"], preload: false });
const antiqua = Libre_Caslon_Text({ weight: "400", subsets: ["latin"], preload: false });
const wucht = Archivo_Black({ weight: "400", subsets: ["latin"], preload: false });
const weit = Jost({ weight: "500", subsets: ["latin"], preload: false });
export const SCHRIFT: Record<LogoSchrift, string> = { edel: edel.className, schmal: schmal.className, breit: breit.className, antiqua: antiqua.className, wucht: wucht.className, weit: weit.className };
