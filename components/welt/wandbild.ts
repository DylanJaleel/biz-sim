import { WAND } from "@/lib/heim";
import { ebene, type Vier } from "@/lib/rundblick";
import type { Fach } from "@/lib/wand-view";

// Malt die Vitrine als ein Bild, das im Rundblick Teil der Wand wird. Die Fächer gehen in die Wand hinein:
// Du drehst dich nur und gehst nicht, deshalb steht fest, welche Seitenwand du in welchem Fach siehst.

const ZELLE = { x: 28, y: 34, w: 240, h: 270 };
/** Platz rundum für den Schatten auf der Wand. */
const RAND = 70;
export const WAND_RAND: [number, number] = [RAND / WAND.w, RAND / WAND.h];
/** Tiefe der Fächer in Metern, die Wand ist 3,20 m breit. */
const TIEFE = 0.14;
/** Öffnung und Rückwand in den Bildern der Fächer (links, oben, rechts, unten). */
const VORN = [0.04, 0.03, 0.96, 0.985] as const;
const HINTEN = [0.094, 0.095, 0.906, 0.965] as const;

const bilder = new Map<string, Promise<HTMLImageElement>>();
function hol(name: string): Promise<HTMLImageElement> {
  let b = bilder.get(name);
  if (!b) {
    const i = new Image();
    i.src = `/boardroom/tomb/${name}.webp`;
    b = i.decode().then(() => i);
    b.catch(() => bilder.delete(name));
    bilder.set(name, b);
  }
  return b;
}

/** Wohin die Rückwand rückt: alles wandert auf den Punkt zu, der dir genau gegenüberliegt. */
export function tief(x: number, y: number): [number, number] {
  const [u, v, a] = ebene(WAND.ecken as Vier);
  const mal = (p: readonly number[], q: readonly number[]) => p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!;
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n);
  const ab = mal(a, n) / l;
  const fuss = n.map((c, i) => (c / l) * ab - a[i]!);
  const fx = (mal(fuss, u) / mal(u, u)) * WAND.w;
  const fy = (mal(fuss, v) / mal(v, v)) * WAND.h;
  const s = Math.abs(ab) / (Math.abs(ab) + (TIEFE * Math.hypot(...u)) / 3.2);
  return [fx + (x - fx) * s, fy + (y - fy) * s];
}

function zeilen(c: CanvasRenderingContext2D, text: string, breite: number, hoechstens: number): string[] {
  const z: string[] = [];
  for (const wort of text.split(/\s+/)) {
    const davor = z.at(-1);
    if (davor !== undefined && c.measureText(`${davor} ${wort}`).width <= breite) z[z.length - 1] = `${davor} ${wort}`;
    else z.push(wort);
  }
  if (z.length > hoechstens) return [...z.slice(0, hoechstens - 1), `${z[hoechstens - 1]}…`];
  return z;
}

const FARBE = { weiss: "#0e4a58", bronze: "#fff3e4", silber: "#1d160d", gold: "#1d160d", schwarz: "#ecc277" } as const;

/** Beschriftung eines Fachs, in den Maßen des Fachbildes (240 mal 270). */
function schrift(c: CanvasRenderingContext2D, f: Fach, art: string) {
  const setze = (z: string, y: number, dick: number, gross: number, breite = 118) => {
    c.font = `${dick} ${gross}px ${art}`;
    const w = c.measureText(z).width;
    c.save();
    c.translate(120, y);
    if (w > breite) c.scale(breite / w, breite / w);
    c.fillText(z, 0, 0);
    c.restore();
  };
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (f.gravur) {
    const sockel = f.farbe === "gold" || f.farbe === "schwarz";
    const mitte = sockel ? 137 : 159;
    c.fillStyle = FARBE[f.farbe ?? "silber"];
    const gross = f.name.split(/\s+/).some((w) => w.length > 12) ? 13 : 17;
    c.font = `600 ${gross}px ${art}`;
    const name = zeilen(c, f.name, 112, 3);
    const h = name.length * gross * 1.15 + 7 + 23 + 7 + 31;
    let y = mitte - h / 2 + gross * 0.58;
    for (const z of name) {
      setze(z, y, 600, gross, 112);
      y += gross * 1.15;
    }
    y += 7 + 11 - gross * 0.58;
    setze(f.gravur.summe, y, 700, 21);
    setze(f.gravur.art, y + 26, 400, 12.5);
    setze(f.gravur.wann, y + 41, 400, 12.5);
  }
  if (f.weit !== undefined) {
    c.fillStyle = "rgb(255 255 255 / 0.78)";
    setze("Als Nächstes", 122, 400, 13, 160);
    c.font = `700 18px ${art}`;
    c.fillStyle = "#fff";
    const name = zeilen(c, f.name, 160, 3);
    name.forEach((z, i) => setze(z, 145 + i * 21, 700, 18, 160));
    const y = 145 + name.length * 21 + 2;
    c.fillStyle = "rgb(255 255 255 / 0.25)";
    c.beginPath();
    c.roundRect(40, y, 160, 8, 4);
    c.fill();
    c.fillStyle = "#e3b768";
    c.beginPath();
    c.roundRect(40, y, Math.max(8, 160 * f.weit), 8, 4);
    c.fill();
  }
  if (f.neu) {
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(94, 27, 52, 25, 13);
    c.fill();
    c.fillStyle = "#10242a";
    setze("Neu", 40, 700, 15);
  }
}

/** Die ganze Vitrine samt Schatten auf der Wand. */
export async function maleWand(faecher: readonly Fach[], abend: boolean): Promise<HTMLCanvasElement> {
  const [holz, ...stueck] = await Promise.all([hol("tuer"), ...faecher.map((f) => hol(f.bild)), document.fonts.ready.then(() => null)]);
  const S = 1.75;
  const leinwand = document.createElement("canvas");
  leinwand.width = Math.round((WAND.w + 2 * RAND) * S);
  leinwand.height = Math.round((WAND.h + 2 * RAND) * S);
  const c = leinwand.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.setTransform(S, 0, 0, S, RAND * S, RAND * S);
  const art = getComputedStyle(document.body).fontFamily;
  // Schatten auf der Wand, das Licht kommt von oben.
  c.save();
  c.shadowColor = abend ? "rgb(0 0 0 / 0.55)" : "rgb(38 26 14 / 0.42)";
  c.shadowBlur = 34 * S;
  c.shadowOffsetY = 14 * S;
  c.fillStyle = "#4b3a2d";
  c.fillRect(0, 0, WAND.w, WAND.h);
  c.restore();
  // Rahmen aus demselben Nussbaum wie die Türen.
  c.save();
  c.beginPath();
  c.rect(0, 0, WAND.w, WAND.h);
  c.clip();
  for (let x = 0; x < WAND.w; x += 480) for (let y = 0; y < WAND.h; y += 540) c.drawImage(holz!, 80, 110, 560, 600, x, y, 480, 540);
  const licht = c.createLinearGradient(0, 0, 0, WAND.h);
  licht.addColorStop(0, "rgb(255 236 214 / 0.20)");
  licht.addColorStop(0.35, "rgb(0 0 0 / 0)");
  licht.addColorStop(1, "rgb(18 10 4 / 0.28)");
  c.fillStyle = licht;
  c.fillRect(0, 0, WAND.w, WAND.h);
  if (abend) {
    // Abends leuchten nur die Fächer, das Holz ist so dunkel wie der Raum.
    c.fillStyle = "rgb(26 13 5 / 0.5)";
    c.fillRect(0, 0, WAND.w, WAND.h);
  }
  c.restore();
  c.strokeStyle = "rgb(255 232 206 / 0.5)";
  c.lineWidth = 2;
  c.strokeRect(1, 1, WAND.w - 2, WAND.h - 2);

  faecher.forEach((f, i) => {
    const bild = stueck[i];
    if (!bild) return;
    const X = ZELLE.x + (i % WAND.spalten) * ZELLE.w;
    const Y = ZELLE.y + Math.floor(i / WAND.spalten) * ZELLE.h;
    const [l, o, r, u] = [X + VORN[0] * ZELLE.w, Y + VORN[1] * ZELLE.h, X + VORN[2] * ZELLE.w, Y + VORN[3] * ZELLE.h];
    const [hl, ho] = tief(l, o);
    const [hr, hu] = tief(r, u);
    const [bw, bh] = [bild.naturalWidth, bild.naturalHeight];
    c.save();
    c.beginPath();
    c.rect(l, o, r - l, u - o);
    c.clip();
    // Rückwand mit dem Stück davor
    c.drawImage(bild, HINTEN[0] * bw, HINTEN[1] * bh, (HINTEN[2] - HINTEN[0]) * bw, (HINTEN[3] - HINTEN[1]) * bh, hl, ho, hr - hl, hu - ho);
    // Die Wände, die du von deinem Platz aus siehst: aus dem Fachbild gestreckt, an den Ecken schräg geschnitten
    const seite = (ecken: [number, number][], q: [number, number, number, number], z: [number, number, number, number], dunkel: number) => {
      c.save();
      c.beginPath();
      ecken.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.clip();
      c.drawImage(bild, q[0] * bw, q[1] * bh, q[2] * bw, q[3] * bh, ...z);
      c.fillStyle = `rgb(12 8 4 / ${dunkel})`;
      c.fillRect(...z);
      c.restore();
    };
    if (hl > l) seite([[l, o], [hl, ho], [hl, hu], [l, u]], [VORN[0], VORN[1], HINTEN[0] - VORN[0], VORN[3] - VORN[1]], [l, o, hl - l, u - o], 0.1);
    if (hr < r) seite([[r, o], [hr, ho], [hr, hu], [r, u]], [HINTEN[2], VORN[1], VORN[2] - HINTEN[2], VORN[3] - VORN[1]], [hr, o, r - hr, u - o], 0.1);
    if (hu < u) seite([[l, u], [hl, hu], [hr, hu], [r, u]], [HINTEN[0], 0.945, HINTEN[2] - HINTEN[0], 0.04], [l, hu, r - l, u - hu], 0.25);
    if (ho > o) seite([[l, o], [hl, ho], [hr, ho], [r, o]], [VORN[0], VORN[1], VORN[2] - VORN[0], HINTEN[1] - VORN[1]], [l, o, r - l, ho - o], 0);
    else {
      c.fillStyle = "rgb(255 250 238 / 0.95)";
      c.fillRect(l + 3, o, r - l - 6, 3);
    }
    // Die Vorderkante wirft einen weichen Schatten ins Fach.
    for (const [x0, x1] of [[l, l + 22], [r, r - 22]] as const) {
      const g = c.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, "rgb(0 0 0 / 0.38)");
      g.addColorStop(1, "rgb(0 0 0 / 0)");
      c.fillStyle = g;
      c.fillRect(Math.min(x0, x1), o, 22, u - o);
    }
    // Beschriftung in den Maßen des Fachbildes, sie rückt mit dem Stück nach hinten.
    const kx = (hr - hl) / ((HINTEN[2] - HINTEN[0]) * ZELLE.w);
    const ky = (hu - ho) / ((HINTEN[3] - HINTEN[1]) * ZELLE.h);
    if (f.weit === undefined) {
      c.translate(hl - HINTEN[0] * ZELLE.w * kx, ho - HINTEN[1] * ZELLE.h * ky);
      c.scale(kx, ky);
    } else c.translate(X, Y); // Das nächste Ziel steht vorn im leeren Fach, damit nichts abgeschnitten wird.
    schrift(c, f, art);
    c.restore();
    // Kante der Öffnung
    c.strokeStyle = "rgb(20 11 5 / 0.75)";
    c.lineWidth = 2.5;
    c.strokeRect(l, o, r - l, u - o);
    c.strokeStyle = "rgb(255 226 196 / 0.28)";
    c.lineWidth = 1.2;
    c.strokeRect(l - 2.4, o - 2.4, r - l + 4.8, u - o + 4.8);
  });
  if (abend) {
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "rgb(20 10 2 / 0.16)";
    c.fillRect(-RAND, -RAND, WAND.w + 2 * RAND, WAND.h + 2 * RAND);
  }
  return leinwand;
}
