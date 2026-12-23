// Rundblick: ein 360°-Bild (vier Kacheln plus Vorschau) in WebGL2. Längengrad 0 ist
// Norden, −90 Westen. Ziehen dreht, das Rad zoomt; ort() sagt, wo ein Punkt gerade steht.

export interface Blick {
  lon: number;
  lat: number;
  /** Senkrechter Bildwinkel in Grad. */
  fov: number;
}

interface Optionen {
  /** Pfad ohne Endung: `${basis}v.webp` ist die Vorschau, `${basis}0.webp` bis 3 die Kacheln. */
  basis: string;
  start: Blick;
  /** Zweites Bild gleicher Größe, das nur in diesen Längengraden (von, bis) über dem ersten liegt. */
  dazu?: { basis: string; felder: [number, number][] };
  /** Ausschnitte mit Transparenz (Möbel), die an ihrem Platz über dem Raumbild liegen. */
  stuecke?: { bild: string; lon: [number, number]; lat: [number, number] }[];
  /** Unterster und oberster Breitengrad des Bildes. */
  lat: [number, number];
  maxFov: number;
  ruhig: boolean;
  nach: (r: Rundblick) => void;
  bereit: () => void;
  fehler: () => void;
}

const RAD = Math.PI / 180;
const VERTEX = `#version 300 es
out vec2 u;void main(){vec2 a=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=a;gl_Position=vec4(a,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D k0,k1,k2,k3,kv;uniform vec4 an;uniform vec2 la,t,w;const float P=3.14159265;
void main(){vec3 d=normalize(vec3(u*t,1.));float c=cos(w.y),s=sin(w.y);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);
float lon=mod(atan(d.x,d.z)+w.x+P,2.*P),lat=asin(clamp(d.y,-1.,1.));vec2 q=vec2(lon/(2.*P),clamp((lat-la.x)/(la.y-la.x),.001,.999));
float n=floor(q.x*4.);vec2 r=vec2(clamp(q.x*4.-n,.0002,.9998),1.-q.y);vec3 f=textureLod(kv,vec2(q.x,1.-q.y),0.).rgb;
if(n<1.){if(an.x>.5)f=textureLod(k0,r,0.).rgb;}else if(n<2.){if(an.y>.5)f=textureLod(k1,r,0.).rgb;}else if(n<3.){if(an.z>.5)f=textureLod(k2,r,0.).rgb;}else if(an.w>.5)f=textureLod(k3,r,0.).rgb;o=vec4(f,1.);}`;

export class Rundblick {
  /** Wohin die Kamera will; der Blick selbst gleitet hinterher. */
  ziel: Blick;
  private ist: Blick;
  private gl: WebGL2RenderingContext;
  private orte: Record<string, WebGLUniformLocation | null> = {};
  private da = [0, 0, 0, 0];
  private lebt = true;
  private tempo = 0.085;
  private uhr = performance.now();
  private stop = new AbortController();

  private constructor(
    private canvas: HTMLCanvasElement,
    private q: Optionen,
    gl: WebGL2RenderingContext,
  ) {
    this.gl = gl;
    this.ziel = { ...q.start };
    this.ist = { ...q.start };
    const p = gl.createProgram();
    for (const [art, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const s = gl.createShader(art)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    gl.useProgram(p);
    for (const n of ["k0", "k1", "k2", "k3", "kv", "an", "la", "t", "w"]) this.orte[n] = gl.getUniformLocation(p, n);
    ["k0", "k1", "k2", "k3", "kv"].forEach((n, i) => gl.uniform1i(this.orte[n]!, i));
    this.lade("v", 4, () => {
      q.bereit();
      for (let i = 0; i < 4; i++) this.lade(String(i), i, () => (this.da[i] = 1));
    });
    this.zeiger();
    const lauf = () => {
      if (!this.lebt) return;
      requestAnimationFrame(lauf);
      this.schritt();
    };
    lauf();
  }

  /** Null, wenn der Browser kein WebGL2 kann. */
  static an(canvas: HTMLCanvasElement, q: Optionen): Rundblick | null {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    return gl ? new Rundblick(canvas, q, gl) : null;
  }

  /** Kachel „0“ bis „3“ oder Vorschau „v“, bei Bedarf aus zwei Bildern zusammengesetzt. */
  private async bild(kachel: string): Promise<TexImageSource> {
    const hol = async (src: string) => {
      const b = new Image();
      b.src = src;
      await b.decode();
      return b;
    };
    const { basis, dazu, lat } = this.q;
    const [von, breite] = kachel === "v" ? [-180, 360] : [-180 + 90 * Number(kachel), 90];
    const teile = (dazu?.felder ?? []).map(([a, b]) => [Math.max(0, (a - von) / breite), Math.min(1, (b - von) / breite)] as const).filter(([a, b]) => b > a);
    const stuecke = (this.q.stuecke ?? []).filter((s) => s.lon[1] > von && s.lon[0] < von + breite);
    if (teile.length + stuecke.length === 0) return hol(`${basis}${kachel}.webp`);
    const [unten, oben, ...drauf] = await Promise.all([hol(`${basis}${kachel}.webp`), teile.length > 0 ? hol(`${dazu!.basis}${kachel}.webp`) : null, ...stuecke.map((s) => hol(s.bild))]);
    const c = document.createElement("canvas");
    c.width = unten.naturalWidth;
    c.height = unten.naturalHeight;
    const x = c.getContext("2d")!;
    x.drawImage(unten, 0, 0);
    if (oben)
      for (const [a, b] of teile) {
        const l = Math.round(a * c.width);
        const w = Math.round(b * c.width) - l;
        x.drawImage(oben, l, 0, w, c.height, l, 0, w, c.height);
      }
    const px = c.width / breite;
    const py = c.height / (lat[1] - lat[0]);
    stuecke.forEach((s, i) => x.drawImage(drauf[i]!, (s.lon[0] - von) * px, (lat[1] - s.lat[1]) * py, (s.lon[1] - s.lon[0]) * px, (s.lat[1] - s.lat[0]) * py));
    return c;
  }

  private async lade(kachel: string, einheit: number, fertig: () => void) {
    try {
      const bild = await this.bild(kachel);
      if (!this.lebt) return;
      const g = this.gl;
      g.activeTexture(g.TEXTURE0 + einheit);
      g.bindTexture(g.TEXTURE_2D, g.createTexture());
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, bild);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      fertig();
    } catch {
      if (this.lebt && einheit === 4) this.q.fehler();
    }
  }

  private zeiger() {
    const c = this.canvas;
    const { signal } = this.stop;
    let a: { x: number; y: number; lon: number; lat: number; id: number } | null = null;
    c.addEventListener(
      "pointerdown",
      (e) => {
        a = { x: e.clientX, y: e.clientY, lon: this.ziel.lon, lat: this.ziel.lat, id: e.pointerId };
        c.setPointerCapture(e.pointerId);
      },
      { signal },
    );
    c.addEventListener(
      "pointermove",
      (e) => {
        if (!a || e.pointerId !== a.id) return;
        const grad = this.ist.fov / c.clientHeight;
        this.tempo = 0.16;
        this.ziel.lon = a.lon - (e.clientX - a.x) * grad * 1.1;
        this.ziel.lat = a.lat + (e.clientY - a.y) * grad * 0.8;
      },
      { signal },
    );
    for (const art of ["pointerup", "pointercancel"] as const) c.addEventListener(art, () => (a = null), { signal });
    c.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.ziel.fov = Math.max(24, Math.min(this.q.maxFov, this.ziel.fov + e.deltaY * 0.03));
      },
      { signal, passive: false },
    );
  }

  private schritt() {
    const { canvas: c, gl: g, ist, ziel } = this;
    const d = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(c.clientWidth * d);
    const h = Math.round(c.clientHeight * d);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    // Nach der Uhr statt nach Bildern, damit ein langsames Gerät nicht träger schwenkt.
    const jetzt = performance.now();
    const f = this.q.ruhig ? 1 : 1 - (1 - this.tempo) ** (Math.min(250, jetzt - this.uhr) / 16.7);
    this.uhr = jetzt;
    ist.lon += (ziel.lon - ist.lon) * f;
    ist.fov += (ziel.fov - ist.fov) * f;
    const [unten, oben] = this.q.lat;
    const lo = unten + ist.fov / 2 + 0.6;
    const hi = oben - ist.fov / 2 - 0.6;
    ziel.lat = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, ziel.lat));
    ist.lat += (ziel.lat - ist.lat) * f;
    const t = Math.tan((ist.fov * RAD) / 2);
    g.viewport(0, 0, w, h);
    g.uniform2f(this.orte.t!, (t * w) / h, t);
    g.uniform2f(this.orte.w!, ist.lon * RAD, ist.lat * RAD);
    g.uniform2f(this.orte.la!, unten * RAD, oben * RAD);
    g.uniform4f(this.orte.an!, this.da[0]!, this.da[1]!, this.da[2]!, this.da[3]!);
    g.drawArrays(g.TRIANGLES, 0, 3);
    this.q.nach(this);
  }

  /** Bildpunkt eines Orts im Raum, oder null, wenn er hinter dir liegt. */
  ort(lon: number, lat: number): [number, number] | null {
    return projektion(this.ist, this.canvas.clientWidth, this.canvas.clientHeight, lon, lat);
  }

  zu(blick: Blick, tempo = 0.07) {
    const d = ((((blick.lon - this.ziel.lon) % 360) + 540) % 360) - 180;
    this.tempo = tempo;
    this.ziel = { lon: this.ziel.lon + d, lat: blick.lat, fov: blick.fov };
  }

  dreh(grad: number) {
    this.tempo = 0.1;
    this.ziel.lon += grad;
  }

  ende() {
    this.lebt = false;
    this.stop.abort();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** Zentralprojektion eines Orts (Länge, Breite) auf eine Fläche von w mal h Punkten. */
export function projektion(blick: Blick, w: number, h: number, lon: number, lat: number): [number, number] | null {
  const l = (lon - blick.lon) * RAD;
  const b = lat * RAD;
  const p = blick.lat * RAD;
  const x = Math.cos(b) * Math.sin(l);
  const y = Math.sin(b);
  const z = Math.cos(b) * Math.cos(l);
  const Y = y * Math.cos(p) - z * Math.sin(p);
  const Z = z * Math.cos(p) + y * Math.sin(p);
  if (Z < 0.12) return null;
  const t = Math.tan((blick.fov * RAD) / 2);
  return [((x / Z / t / (w / h) + 1) / 2) * w, ((1 - Y / Z / t) / 2) * h];
}

type Punkt = readonly [number, number];

/**
 * CSS-matrix3d, die ein Rechteck von w mal h Punkten genau auf vier Ecken legt
 * (oben links, oben rechts, unten rechts, unten links). So sitzt echtes HTML auf
 * dem Bildschirm des Laptops, auch wenn die Kamera schwenkt.
 */
export function aufEcken(w: number, h: number, [a, b, c, d]: readonly [Punkt, Punkt, Punkt, Punkt]): string {
  const dx1 = b[0] - c[0];
  const dx2 = d[0] - c[0];
  const dy1 = b[1] - c[1];
  const dy2 = d[1] - c[1];
  const sx = a[0] - b[0] + c[0] - d[0];
  const sy = a[1] - b[1] + c[1] - d[1];
  const n = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / n;
  const k = (dx1 * sy - sx * dy1) / n;
  const m = [
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h,
    0, 0, 1, 0,
    a[0], a[1], 0, 1,
  ]; // prettier-ignore
  return `matrix3d(${m.map((v) => v.toFixed(8)).join(",")})`;
}
