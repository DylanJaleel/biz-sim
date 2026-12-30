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
  /** Ausschnitte (Möbel, Wagen), die an ihrem Platz über dem Raumbild liegen. */
  stuecke?: { bild: string; lon: [number, number]; lat: [number, number] }[];
  /** Dieselben Ausschnitte noch einmal groß: Der vor dir wird nachgeladen und ist auch aus der Nähe scharf. */
  scharf?: { bild: string; lon: [number, number]; lat: [number, number] }[];
  /** Eine ebene Fläche an der Wand, die zum Raum gehört wie die Tapete: Ecken der Fläche, Bild und sein Rand rundum (Anteil an Breite und Höhe). */
  wand?: { ecken: Vier; rand: [number, number]; bild: Promise<TexImageSource> };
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
precision highp float;in vec2 u;out vec4 o;uniform sampler2D k0,k1,k2,k3,kv;uniform vec4 an;uniform vec2 la,t,w,wr;uniform sampler2D kw,kn;uniform vec4 nr;uniform float nd;uniform mat3 wm;uniform float wd;const float P=3.14159265;
void main(){vec3 d=normalize(vec3(u*t,1.));float c=cos(w.y),s=sin(w.y);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);
float lon=mod(atan(d.x,d.z)+w.x+P,2.*P),lat=asin(clamp(d.y,-1.,1.));vec2 q=vec2(lon/(2.*P),clamp((lat-la.x)/(la.y-la.x),.001,.999));
float n=floor(q.x*4.);vec2 r=vec2(clamp(q.x*4.-n,.0002,.9998),1.-q.y);vec3 f=textureLod(kv,vec2(q.x,1.-q.y),0.).rgb;
if(n<1.){if(an.x>.5)f=textureLod(k0,r,0.).rgb;}else if(n<2.){if(an.y>.5)f=textureLod(k1,r,0.).rgb;}else if(n<3.){if(an.z>.5)f=textureLod(k2,r,0.).rgb;}else if(an.w>.5)f=textureLod(k3,r,0.).rgb;vec2 v=vec2(lon-nr.x,nr.y-lat)*nr.zw;vec3 h=texture(kn,clamp(v,0.,1.)).rgb;vec2 g0=min(v,1.-v)/nr.zw;f=mix(f,h,nd*smoothstep(.038,.057,g0.x)*smoothstep(0.,.008,g0.y));
if(wd>.5){float cy=cos(w.x),sy=sin(w.x);vec3 m=wm*vec3(d.x*cy+d.z*sy,d.y,d.z*cy-d.x*sy);
vec2 e=(m.xy/m.z+wr)/(1.+2.*wr);vec4 g=texture(kw,clamp(e,0.,1.));if(m.z>0.&&e.x>0.&&e.x<1.&&e.y>0.&&e.y<1.)f=f*(1.-g.a)+g.rgb;}
o=vec4(f,1.);}`;

export class Rundblick {
  /** Wohin die Kamera will; der Blick selbst gleitet hinterher. */
  ziel: Blick;
  private ist: Blick;
  private gl: WebGL2RenderingContext;
  private orte: Record<string, WebGLUniformLocation | null> = {};
  private da = [0, 0, 0, 0];
  private wandBild: WebGLTexture | null = null;
  /** Welcher scharfe Ausschnitt gewünscht ist, sein Bild und wie weit er schon eingeblendet ist. */
  private nahWahl = -1;
  private nahBild: WebGLTexture | null = null;
  private nahDa = 0;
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
    for (const n of ["k0", "k1", "k2", "k3", "kv", "an", "la", "t", "w", "wr", "kw", "wm", "wd", "kn", "nr", "nd"]) this.orte[n] = gl.getUniformLocation(p, n);
    ["k0", "k1", "k2", "k3", "kv"].forEach((n, i) => gl.uniform1i(this.orte[n]!, i));
    gl.uniform1i(this.orte.kw!, 5);
    gl.uniform1i(this.orte.kn!, 6);
    // Erst wenn auch die Vitrine da ist, geht das Bild auf: Sonst blitzt die leere Wand dahinter durch.
    const wand = q.wand ? q.wand.bild.then((b) => this.setzeWand(b)).catch(() => {}) : Promise.resolve();
    this.lade("v", 4, async () => {
      await wand;
      if (!this.lebt) return;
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

  /** Kachel „0“ bis „3“ oder Vorschau „v“, bei Bedarf mit eingesetzten Ausschnitten. */
  private async bild(kachel: string): Promise<TexImageSource> {
    const hol = async (src: string) => {
      const b = new Image();
      b.src = src;
      await b.decode();
      return b;
    };
    const { basis, lat } = this.q;
    const [von, breite] = kachel === "v" ? [-180, 360] : [-180 + 90 * Number(kachel), 90];
    const stuecke = (this.q.stuecke ?? []).filter((s) => s.lon[1] > von && s.lon[0] < von + breite);
    if (stuecke.length === 0) return hol(`${basis}${kachel}.webp`);
    const [unten, ...drauf] = await Promise.all([hol(`${basis}${kachel}.webp`), ...stuecke.map((s) => hol(s.bild))]);
    const c = document.createElement("canvas");
    c.width = unten.naturalWidth;
    c.height = unten.naturalHeight;
    const x = c.getContext("2d")!;
    x.drawImage(unten, 0, 0);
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

  /** Neues Bild für die Fläche an der Wand, etwa wenn du zur nächsten Vitrine blätterst. */
  setzeWand(bild: TexImageSource) {
    const { gl: g, q } = this;
    if (!this.lebt || !q.wand) return;
    g.activeTexture(g.TEXTURE5);
    if (this.wandBild) g.deleteTexture(this.wandBild);
    this.wandBild = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, this.wandBild);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, bild);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const schraeg = g.getExtension("EXT_texture_filter_anisotropic");
    if (schraeg) g.texParameterf(g.TEXTURE_2D, schraeg.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    g.uniformMatrix3fv(this.orte.wm!, false, umkehr(ebene(q.wand.ecken)).flat());
    g.uniform2f(this.orte.wr!, ...q.wand.rand);
    g.uniform1f(this.orte.wd!, 1);
  }

  /** Lädt den scharfen Ausschnitt, auf den du gerade schaust. Bis er da ist, bleibt das Raumbild stehen. */
  private async schaerfe() {
    const s = this.q.scharf ?? [];
    const weit = (i: number) => Math.abs(((((s[i]!.lon[0] + s[i]!.lon[1]) / 2 - this.ist.lon) % 360) + 540) % 360 - 180);
    const naechster = s.map((_, i) => i).sort((a, b) => weit(a) - weit(b))[0];
    if (naechster === undefined || naechster === this.nahWahl || weit(naechster) > 26) return;
    this.nahWahl = naechster;
    const { bild, lon, lat } = s[naechster]!;
    const b = new Image();
    b.src = bild;
    await b.decode().catch(() => {});
    if (!this.lebt || this.nahWahl !== naechster || !b.naturalWidth) return;
    const g = this.gl;
    g.activeTexture(g.TEXTURE6);
    if (this.nahBild) g.deleteTexture(this.nahBild);
    this.nahBild = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, this.nahBild);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, b);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.uniform4f(this.orte.nr!, (lon[0] + 180) * RAD, lat[1] * RAD, 1 / ((lon[1] - lon[0]) * RAD), 1 / ((lat[1] - lat[0]) * RAD));
    this.nahDa = 0.001;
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
    if (this.q.scharf) {
      void this.schaerfe();
      if (this.nahDa > 0) this.nahDa = Math.min(1, this.nahDa + 0.06);
      g.uniform1f(this.orte.nd!, this.nahDa);
    }
    g.drawArrays(g.TRIANGLES, 0, 3);
    this.q.nach(this);
  }

  /** Bildpunkt eines Orts im Raum, oder null, wenn er hinter dir liegt. */
  ort(lon: number, lat: number): [number, number] | null {
    return projektion(this.ist, this.canvas.clientWidth, this.canvas.clientHeight, lon, lat);
  }

  /** CSS-matrix3d, die w mal h Punkte auf eine Fläche im Raum legt, auch wenn sie halb aus dem Bild ragt. Null, wenn sie ganz hinter dir liegt. */
  auf(w: number, h: number, ecken: Vier): string | null {
    return aufFlaeche(this.ist, this.canvas.clientWidth, this.canvas.clientHeight, w, h, ecken);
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
type Vek = [number, number, number];
/** Vier Ecken als Länge und Breite: oben links, oben rechts, unten rechts, unten links. */
export type Vier = readonly [Punkt, Punkt, Punkt, Punkt];

const kreuz = (a: Vek, b: Vek): Vek => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mal = (a: Vek, b: Vek) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const richtung = ([lon, lat]: Punkt): Vek => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];

/**
 * Die Ebene hinter vier Ecken, von dir aus gesehen: Kante nach rechts, Kante nach unten, Ecke oben links.
 * Der Maßstab ist frei, die Verhältnisse stimmen. Ein Punkt der Fläche ist `u * rechts + v * unten + ecke`.
 */
export function ebene(ecken: Vier): [Vek, Vek, Vek] {
  const [a, b, c, d] = ecken.map(richtung) as [Vek, Vek, Vek, Vek];
  // a + s·c = p·b + q·d: Die Diagonalen eines Rechtecks treffen sich in der Mitte.
  const n = mal(b, kreuz(d, c));
  const p = mal(a, kreuz(d, c)) / n;
  const q = mal(b, kreuz(a, c)) / n;
  return [[p * b[0] - a[0], p * b[1] - a[1], p * b[2] - a[2]], [q * d[0] - a[0], q * d[1] - a[1], q * d[2] - a[2]], a];
}

/** Kehrmatrix zu drei Spalten, wieder als drei Spalten. */
function umkehr([a, b, c]: [Vek, Vek, Vek]): [Vek, Vek, Vek] {
  const n = mal(a, kreuz(b, c));
  const [x, y, z] = [kreuz(b, c), kreuz(c, a), kreuz(a, b)];
  return [0, 1, 2].map((i) => [x[i]! / n, y[i]! / n, z[i]! / n]) as [Vek, Vek, Vek];
}

/** Siehe `Rundblick.auf`. */
export function aufFlaeche(blick: Blick, W: number, H: number, w: number, h: number, ecken: Vier): string | null {
  const [l, p, t] = [blick.lon * RAD, blick.lat * RAD, Math.tan((blick.fov * RAD) / 2)];
  const bild = ([x, y, z]: Vek): Vek => {
    const X = x * Math.cos(l) - z * Math.sin(l);
    const z1 = z * Math.cos(l) + x * Math.sin(l);
    const Y = y * Math.cos(p) - z1 * Math.sin(p);
    const Z = z1 * Math.cos(p) + y * Math.sin(p);
    return [((X * H) / W / t + Z) * 0.5 * W, (Z - Y / t) * 0.5 * H, Z];
  };
  if (ecken.every((e) => bild(richtung(e))[2] < 0.05)) return null;
  const [r, u, e] = ebene(ecken).map(bild) as [Vek, Vek, Vek];
  const m = [r[0] / w, r[1] / w, 0, r[2] / w, u[0] / h, u[1] / h, 0, u[2] / h, 0, 0, 1, 0, e[0], e[1], 0, e[2]];
  return `matrix3d(${m.map((v) => v.toFixed(9)).join(",")})`;
}
