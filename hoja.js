/* Hoja: espátula y cuñas de silicona. Un filo que barre la pintura en vez de posarla.
   El filo deja debajo una película fina. Lo que sobra se queda en la hoja, viaja con ella y cae donde falta;
   si ya no cabe, se escurre por los lados y hace cordón. Los accidentes salen de ahí: rebabas, franjas,
   calvas donde el filo salta y, al dar un golpe seco, crestas. */
{
const { Pincel, TR, lim, mez, azar } = Pintura;
const C = 9, T = 128;                           // T: tramos en que se divide el filo
const DOSIS = 75;                               // pintura que coge cada tramo en una toma

/* ruido suave, para lo que no debe repetirse */
const RU = (() => { const r = azar(23); return Float32Array.from({ length: 4096 }, r); })();
const ruido = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
  const n = (a, b) => RU[((b & 63) << 6) + (a & 63)];
  return mez(mez(n(i, j), n(i + 1, j), u), mez(n(i, j + 1), n(i + 1, j + 1), u), v);
};

class Hoja extends Pincel {
  constructor(tipo) {
    super();
    Object.assign(this, { tipo, fija: tipo === 'espatula', a: tipo === 'espatula' ? 0 : null, canto: 0, salto: .9, golpea: true, m: new Float32Array(T), c: new Float32Array(T * C).fill(.05), g: new Float32Array(T), alza: new Float32Array(T), toca: new Uint8Array(T).fill(1), hilo: new Float32Array(T).fill(1), f: [0, 0, 0], r2: azar(Date.now()) });
  }
  /* ---- pintura que lleva ---- */
  get carga() { let s = 0; for (const v of this.m) s += v; return s / T / (DOSIS * (this.pasta || 1)); }
  color() {
    const k = new Float32Array(C); let s = 1e-6;
    for (let j = 0; j < T; j++) { s += this.m[j]; for (let b = 0; b < C; b++) k[b] += this.c[j * C + b] * this.m[j]; }
    return k.map(v => v / s);
  }
  moja(q, carga = 1) { this.m.fill(DOSIS * carga * this.pasta); for (let j = 0; j < T; j++) for (let b = 0; b < C; b++) this.c[j * C + b] = q[b]; }
  trapo() { this.pasta = 1; this.m.fill(0); }
  estado() { return [this.m.slice(), this.c.slice(), this.pasta]; }
  vuelve(s) { this.S = null; this.m.set(s[0]); this.c.set(s[1]); this.pasta = s[2]; }

  /* ---- movimiento: lo hereda del pincel ---- */
  /* fija: la espátula se queda como se pone (a: 0, filo vertical). De través barre; a lo largo del filo (canto, 0 a 1) traza una línea.
     Las cuñas siguen al trazo. */
  gira(g) { this.a = (this.a + g) % Math.PI; }
  baja(S, x, y, p, R) {
    const r = this.r2;
    this.f = [r() * 6.3, r() * 6.3, r() * 6.3];
    this.toca.fill(1);
    /* cada tramo del filo mezcla a su manera: unos se tiñen enseguida y otros guardan su color. De ahí las vetas */
    { const q = r() * 60, e = this.tipo === 'espatula' ? .45 : .16; for (let j = 0; j < T; j++) this.hilo[j] = mez(e, 1, ruido(j * .45 + q, q)) * mez(.12, 1, ruido(j * .11, q + 9) ** 1.6); }
    if (this.tipo === 'peine') for (let j = 0; j < T; j++) this.toca[j] = (j + 3) % 11 < 6 ? 1 : 0;
    /* la mellada tiene los dientes rotos de otra manera en cada pasada */
    if (this.tipo === 'mellada') for (let j = 0, d = 1; j < T; d ^= 1) for (let n = d ? 2 + r() * r() * 26 : 1 + r() * 7; n > 0 && j < T; n--) this.toca[j++] = d;
    Object.assign(this, { S, r: R, a: this.fija ? this.a : null, canto: 0, x, y, mx: x, my: y, p, resto: 0, d: 0, ux: null, uy: null, pelo: 0 });
  }
  sube() {
    const S = this.S;
    if (!S) return;
    if (this.d < 3) { if (this.golpea) this.golpe(this.x, this.y); }
    else { super.sube(); this.S = S; this.labio(S); }
    this.S = null;
  }
  mezcla(k, i, q, j, t) { for (let b = 0; b < C; b++) k[i + b] += (q[j + b] - k[i + b]) * t; }

  paso(x, y, p, f1 = 1) {
    const S = this.S, { W, H, k, h, zona: Z } = S, { m, c, g, alza, toca, hilo, f, r: R, d } = this, esp = this.tipo === 'espatula', canto = this.canto;
    const a = this.a ?? -.6, nx = -Math.sin(a), ny = Math.cos(a), w = Math.max(1, 2 * R / T), I = this.incl ?? .5, E = R + 6;
    S.antes?.(x - E, y - E, x + E, y + E);
    /* altura del filo sobre la tela: apretar y ponerlo de pie, raspa; tumbarlo y aflojar, deja pasta */
    const g0 = esp ? mez(.8, .13, p) * mez(.55, 1.5, I) * Math.sqrt(this.pasta) : mez(.17, .03, p) * mez(.7, 1.6, I);
    for (let j = 0; j < T; j++) {
      const s = (ruido(j * .055 + f[0] * 9, d * .014 + f[1] * 9) - .5) * 2.5;   // el filo cimbrea
      g[j] = toca[j] ? g0 * (1 + .45 * s) : -1;
      alza[j] = esp ? 0 : (s - .72) * 3.6;      // donde salta, solo roza los hilos altos
    }
    const poro = S.trama > 0 ? (esp ? .04 : .09) : 0, X0 = Math.abs(nx) >= Math.abs(ny), n1 = X0 ? nx : ny, n2 = X0 ? ny : nx, c1 = X0 ? x : y, c2 = X0 ? y : x, L1 = X0 ? W : H, L2 = X0 ? H : W, an = mez(.8, Math.max(1, R * .03) * (.6 + p), canto) / Math.abs(n1), al = R * Math.abs(n1);
    for (let i = Math.max(2, Math.ceil(c1 - al)); i <= Math.min(L1 - 3, c1 + al); i++) {
      const u = (i - c1) / n1, o = c2 + u * n2, j = lim((u / R + 1) / 2 * T | 0, 0, T - 1);
      if (g[j] < 0) continue;
      for (let e = Math.max(2, Math.ceil(o - an)); e <= Math.min(L2 - 3, o + an); e++) {
        const X = X0 ? i : e, Y = X0 ? e : i, q = Y * W + X;
        if (Z && !Z[q]) continue;
        const tr = TR[(Y & 255) * 256 + (X & 255)];
        if (tr < alza[j]) continue;
        const quiere = g[j] + poro * (1 - tr), hq = h[q], J = j * C, Q = q * C;
        if (hq > quiere) {                      // sobra: la hoja se lo lleva y arrastra lo que queda
          const s = (hq - quiere) * .9;
          this.mezcla(c, J, k, Q, s / (s + m[j] * w + .02) * (m[j] > 1 ? hilo[j] : 1));
          m[j] += s / w; h[q] = hq - s;
          this.mezcla(k, Q, c, J, .75 * (1 - hilo[j]) * Math.min(1, m[j]));
        } else if (m[j] > .02) {                // falta: rellena; con poca pintura solo toca los hilos altos
          const s = Math.min((quiere - hq) * lim(m[j] / 5 + (tr - .5) * 1.3 * (S.trama > 0), 0, 1), m[j] * w * .4);
          if (s <= 1e-5) continue;
          this.mezcla(k, Q, c, J, s / (s + hq * .5 + 1e-5));
          h[q] = hq + s; m[j] -= s / w;
        }
      }
    }
    /* de canto trabaja la punta: la pintura corre por el filo hasta ella */
    if (canto) {
      let s = 0; for (const v of m) s += v; s /= T;
      if (s > .01) { const q = this.color(); for (let j = 0; j < T; j++) { this.mezcla(c, j * C, q, 0, .06 * canto); m[j] += (s - m[j]) * .3 * canto; } }
    }
    /* lo que no cabe va hacia los lados y sale en cordón */
    const tope = esp ? DOSIS * 4.4 : 26;
    for (const s of [1, -1]) for (let j = s > 0 ? T >> 1 : (T >> 1) - 1; j >= 0 && j < T; j += s) {
      let z = m[j] - tope;
      if (z <= 0) continue;
      m[j] = tope;
      const v = j + s;
      if (v >= 0 && v < T) { this.mezcla(c, v * C, c, j * C, z / (z + m[v])); m[v] += z; continue; }
      for (let o = 1; o < 4; o++) this.deja(Math.round(x + nx * s * (R + o)), Math.round(y + ny * s * (R + o)), j, Math.min(z * w / 3, .5));
    }
    S.sucio(x - E, y - E, x + E, y + E);
  }
  deja(X, Y, j, s) {
    const { W, H, h, k, zona: Z } = this.S, q = Y * W + X;
    if (X < 2 || Y < 2 || X > W - 3 || Y > H - 3 || Z && !Z[q] || s <= 0) return;
    s = Math.min(s, Math.max(0, 2.4 - h[q]));
    this.mezcla(k, q * C, this.c, j * C, s / (s + h[q] * .5 + 1e-5)); h[q] += s;
  }
  /* al levantar, el filo deja un labio de pintura */
  labio(S) {
    const { m, x, y, r: R } = this, a = this.a ?? -.6, tx = Math.cos(a), ty = Math.sin(a), n = Math.ceil(R * 2), esp = this.tipo === 'espatula';
    S.antes?.(x - R - 8, y - R - 8, x + R + 8, y + R + 8);
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, j = Math.min(T - 1, i / n * T | 0);
      if (!this.toca[j]) continue;
      const z = Math.min(m[j] * .03, esp ? .5 * Math.sqrt(this.pasta) : .3) * (.6 + .4 * Math.sin(i * .3 + this.f[0])) * (1 - this.canto);
      for (let o = -1; o < 3; o++) this.deja(Math.round(x - ty * u * R + tx * o), Math.round(y + tx * u * R + ty * o), j, z * (o === 0 ? 1 : .5));
      m[j] = Math.max(0, m[j] - z * 2);
    }
    S.sucio(x - R - 8, y - R - 8, x + R + 8, y + R + 8);
  }
  /* golpe seco: la hoja se posa plana y, al despegarse, la pintura tira y hace crestas */
  golpe(x, y) {
    const S = this.S, { W, H, h, k, zona: Z } = S, { m, c, r: R, f } = this, a = this.a ?? -.6, tx = Math.cos(a), ty = Math.sin(a), F = R * .55, E = Math.hypot(R, F) + 4;
    S.antes?.(x - E, y - E, x + E, y + E);
    for (let Y = Math.max(2, y - E | 0); Y < Math.min(H - 2, y + E); Y++) for (let X = Math.max(2, x - E | 0); X < Math.min(W - 2, x + E); X++) {
      const s = (X - x) * tx + (Y - y) * ty, u = (Y - y) * tx - (X - x) * ty, q = Y * W + X;
      if (Math.abs(u) > R || Math.abs(s) > F * (.9 + .1 * Math.sin(u * .2 + f[1])) || Z && !Z[q]) continue;
      const j = lim((u / R + 1) / 2 * T | 0, 0, T - 1);
      if (!this.toca[j]) continue;
      const e = R * .22 + 3, v = ruido(X / e + f[0] * 9, Y / e + f[1] * 9) * .7 + ruido(X / e * 2.3 + f[2] * 9, Y / e * 2.3) * .3, cresta = Math.max(0, 1 - Math.abs(v - .5) * 7) ** 2, bor = Math.max(Math.abs(u) / R, Math.abs(s) / F) > .93 ? 1.5 : 1;
      const pon = Math.min(m[j] * .012, .4) * (.25 + 2 * cresta) * bor;
      if (pon > 1e-4) this.mezcla(k, q * C, c, j * C, pon / (pon + h[q] * .5 + 1e-5));
      h[q] = Math.min(3, h[q] * (.45 + 1.5 * cresta) * bor + pon);
    }
    for (let j = 0; j < T; j++) m[j] *= .75;
    S.sucio(x - E, y - E, x + E, y + E);
  }
}
/* Trapo: se lleva la pintura en vez de ponerla. La fresca la levanta casi entera y deja la mancha en los poros;
   la aguada seca la va aclarando hasta lo que había debajo (bajo). Lo secado a propósito ya no sale.
   El trapo va arrugado: unas arrugas frotan más que otras y el borde no es redondo. */
const TM = 96;                                  // lado de la plantilla de arrugas
class Trapo extends Pincel {
  constructor() { super(); Object.assign(this, { salto: 4, m: [1, 2, 3], r2: azar(Date.now() + 7), q: new Float32Array(C), huella: new Float32Array(TM * TM) }); }
  get carga() { return 0; }
  moja() {}
  trapo() {}
  estado() { return null; }
  vuelve() { this.S = null; }
  borde(t) { const [a, b, c] = this.m; return .86 + .09 * Math.sin(t * 2 + a) + .06 * Math.sin(t * 3 + b) + .04 * Math.sin(t * 5 + c); }
  baja(S, x, y, p, R) {
    const r = this.r2;
    this.m = [r() * 6.3, r() * 6.3, r() * 6.3]; this.q.fill(0); this.q[C - 1] = -1;
    /* cuánto frota cada punto del trapo: se calcula una vez por pasada */
    for (let j = 0; j < TM; j++) for (let i = 0; i < TM; i++) {
      const u = (i + .5) / TM * 2.1 - 1.05, v = (j + .5) / TM * 2.1 - 1.05, e = lim((this.borde(Math.atan2(v, u)) - Math.hypot(u, v)) / .22, 0, 1);
      this.huella[j * TM + i] = e && e * (.25 + 1.5 * ruido(u * 5 + this.m[0] * 9, v * 5 + this.m[1] * 9) ** 1.4);
    }
    this.salto = Math.max(4, R * .2);           // cuanto más grande, más largo el paso: en cada uno frota en proporción
    this.S = S; this.r = R;
    Object.assign(this, { a: null, x, y, mx: x, my: y, p, resto: 0, d: 0, ux: null, uy: null });
  }
  /* no tiene dirección ni gira: basta con repartir los pasos por el camino */
  tramo(ax, ay, cx, cy, bx, by, p0, p1) {
    const l = Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy), e = this.salto;
    let s = e - this.resto;
    for (; s <= l; s += e) { const t = s / l, u = 1 - t; this.d += e; this.paso(u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by, mez(p0, p1, t)); }
    this.resto = l - (s - e);
  }
  sube() {
    if (this.S && this.d < 2) for (let i = 0; i < 12; i++) this.paso(this.x, this.y, this.p, 4 / this.salto);   // apretar sin frotar
    else super.sube();
    this.S = null;
  }
  paso(x, y, p, f1 = 1) {
    const S = this.S, { W, H, h, k, sec, bajo } = S, { r: R, q, huella } = this, E = R * 1.05, g1 = TM / (2 * E), poros = S.trama > 0;
    S.antes?.(x - E, y - E, x + E, y + E);
    const fuerza = 4.2 * p ** 1.4 * this.salto / R * f1;
    let s = 0; const nuevo = new Float32Array(C);
    for (let Y = Math.max(1, Math.ceil(y - E)); Y < Math.min(H - 1, y + E); Y++) for (let X = Math.max(1, Math.ceil(x - E)); X < Math.min(W - 1, x + E); X++) {
      const j = Y * W + X, hj = h[j];
      if (!hj && !(bajo && (sec[j * 8 + 3] !== bajo[j * 8 + 3] || sec[j * 8] !== bajo[j * 8] || sec[j * 8 + 6] !== bajo[j * 8 + 6]))) continue;    // tela limpia
      const e = huella[((Y - y + E) * g1 | 0) * TM + ((X - x + E) * g1 | 0)];
      if (!e) continue;
      const tr = TR[(Y & 255) * 256 + (X & 255)], t = 1 - Math.exp(-fuerza * e * (poros ? .5 + tr : 1));
      if (hj > 0) {
        const queda = S.trama > .3 ? .003 * (1.5 - tr) ** 2 : 0, J = j * C;      // en los poros de la tela no entra
        if (hj > queda) {
          const saca = (hj - queda) * t;
          h[j] = hj - saca; s += saca;
          for (let b = 0; b < C; b++) nuevo[b] += k[J + b] * saca;
          if (q[C - 1] > 0) for (let b = 0; b < C; b++) k[J + b] += (q[b] - k[J + b]) * t * .25;      // corre un poco el color
        }
        if (h[j] < .0006) h[j] = 0;
      }
      if (bajo) for (let i = j * 8, n = i + 8; i < n; i++) { const g = bajo[i] - sec[i]; if (g) sec[i] = Math.floor(sec[i] + g * t * .85 + Math.random()); }
    }
    if (s > 1e-3) { const g = q[C - 1] > 0 ? .3 : 1; for (let b = 0; b < C; b++) q[b] += (nuevo[b] / s - q[b]) * g; }
    S.sucio(x - E, y - E, x + E, y + E);
  }
}
Pintura.Trapo = Trapo;
Pintura.Hoja = Hoja;
}
