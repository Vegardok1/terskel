// Bølgen: hva som skjer inni en ting de første milliondelene av et sekund etter at du har slått på den.
// Resten av appen regner ut kreftene når alt har falt til ro. Her regnes veien dit: hver rute i et rutenett har fart og spenning,
// farten endres av forskjellen i spenning fra den ene siden til den andre, og spenningen av forskjellen i fart (Virieux 1986).
// En tynn plate (plan spenning). Kanten er fri: utenfor er det verken stoff eller spenning, så bølgen må snu.
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

// Lydfart i m/s: på langs i en stang, den raske bølgen i en plate (trykk), og den trege (skjær)
export const fart = m => ({ stang: Math.sqrt(m.E / m.rho), rask: Math.sqrt(m.E / m.rho / (1 - m.nu * m.nu)), treg: Math.sqrt(m.E / m.rho / 2 / (1 + m.nu)) });

const inni = (R, x, y) => { let c = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if (b > y !== q > y && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };

export class Bolge {
  // flater: [{ R: [ringer i meter], m: materiale }]. boks: [x0, y0, x1, y1] i meter. rader: så mange ruter i den lengste retningen
  constructor(flater, boks, { ruter = 220, demp = 0, stotter = [] } = {}) {
    const [x0, y0, x1, y1] = boks, d = this.d = Math.max(x1 - x0, y1 - y0) / ruter, W = this.W = Math.ceil((x1 - x0) / d) + 6, H = this.H = Math.ceil((y1 - y0) / d) + 6, n = W * H; this.x0 = x0 - 3 * d; this.y0 = y0 - 3 * d; this.flater = flater;
    const F = () => new Float32Array(n); Object.assign(this, { n, inne: new Uint8Array(n) /* hvilken flate, 0 er luft */, vx: F(), vy: F(), sx: F(), sy: F(), t: F(), bx: F(), by: F(), a: F(), b: F(), g: F(), tid: 0, steg: 0, demp, slag: [], brutt: null, biter: [], dor: [] /* ruter som er i ferd med å ryke: spenningen slipper over noen steg, ellers skriker hele bildet */ });
    const E = flater.map(q => { const { E, nu, rho } = q.m; return { a: E / (1 - nu * nu), b: nu * E / (1 - nu * nu), g: E / 2 / (1 + nu), rho, c: fart(q.m).rask }; });
    flater.forEach((q, k) => { const X = q.R.flat().map(p => p[0]), Y = q.R.flat().map(p => p[1]), i0 = klem(Math.floor((Math.min(...X) - this.x0) / d) - 1, 0, W - 1), i1 = klem(Math.ceil((Math.max(...X) - this.x0) / d) + 1, 0, W - 1), j0 = klem(Math.floor((Math.min(...Y) - this.y0) / d) - 1, 0, H - 1), j1 = klem(Math.ceil((Math.max(...Y) - this.y0) / d) + 1, 0, H - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inni(q.R, this.x0 + (i + .5) * d, this.y0 + (j + .5) * d)) this.inne[j * W + i] = k + 1; });
    this.stille(); this.dt = .56 * d / Math.max(...E.map(e => e.c)); this.E = E; this._koeff(); this.fast = stotter.map(s => this._stotte(s));
  }
  // Alt i ro igjen: ingen fart, ingen spenning, og ingenting å regne på før neste slag
  stille() { for (const f of ['vx', 'vy', 'sx', 'sy', 't']) this[f].fill(0); this.slag = []; this.dor = []; this.tid = 0; this.demp = 0; this.omr = { i0: 1e9, i1: -1e9, j0: 1e9, j1: -1e9 }; }
  _koeff() { const { W, H, inne, E, bx, by, a, b, g, dt, d } = this, f = dt / d, ro = i => (inne[i] ? E[inne[i] - 1].rho : 0); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i, r = ro(k), h = ro(k + 1), o = ro(k + W); bx[k] = r + h ? 2 * f / (r + h) : 0; by[k] = r + o ? 2 * f / (r + o) : 0; const e = inne[k] ? E[inne[k] - 1] : null; a[k] = e ? e.a * f : 0; b[k] = e ? e.b * f : 0; g[k] = e && inne[k] === inne[k + 1] && inne[k] === inne[k + W] && inne[k] === inne[k + W + 1] ? e.g * f : 0; } }
  // Rutene som er nærmest et punkt, med vekt. r i ruter
  _flekk(x, y, r = 2.2) { const { W, H, inne, d } = this, X = (x - this.x0) / d - .5, Y = (y - this.y0) / d - .5, L = [], R = Math.ceil(r * 2); let s = 0; for (let j = Math.max(1, Math.round(Y) - R); j <= Math.min(H - 2, Math.round(Y) + R); j++) for (let i = Math.max(1, Math.round(X) - R); i <= Math.min(W - 2, Math.round(X) + R); i++) { const k = j * W + i; if (!inne[k]) continue; const w = Math.exp(-((i - X) ** 2 + (j - Y) ** 2) / r / r); if (w > .02) { L.push([k, w]); s += w; } } for (const q of L) q[1] /= s; return L; }
  _stotte({ x, y, b, holder }) { /* holder: kan ikke gli sidelengs heller */ const { W, inne, d } = this, L = []; for (let i = Math.max(1, Math.floor((x - b / 2 - this.x0) / d)); i <= Math.min(W - 2, Math.ceil((x + b / 2 - this.x0) / d)); i++) { const j0 = Math.round((y - this.y0) / d); for (let j = Math.max(1, j0 - 3); j <= j0 + 4; j++) if (inne[j * W + i]) { L.push(j * W + i - W); break; } } return { L, F: 0, sum: 0, holder }; }
  // Et slag: dytt i retning (rx, ry) som varer i «varer» sekunder. smell: trykk ut til alle kanter. holder: kraften blir værende. F i newton per meter tykkelse
  slaa({ x, y, rx = 0, ry = -1, F = 1, varer = 0, smell = false, holder = false, r }) { const c = this.E[0].c, i = Math.floor((x - this.x0) / this.d), j = Math.floor((y - this.y0) / this.d), O = this.omr; O.i0 = klem(Math.min(O.i0, i - 8), 1, this.W - 2); O.i1 = klem(Math.max(O.i1, i + 8), 1, this.W - 2); O.j0 = klem(Math.min(O.j0, j - 8), 1, this.H - 2); O.j1 = klem(Math.max(O.j1, j + 8), 1, this.H - 2); this.slag.push({ L: this._flekk(x, y, r), rx, ry, F, fra: this.tid, varer: varer || 13 * this.d / c, smell, holder }); }

  gaa(n = 1) {
    const { W, H, vx, vy, sx, sy, t, bx, by, a, b, g, dt, d, omr: O } = this, q = 1 - this.demp * dt;
    for (let s = 0; s < n; s++) {
      // Bølgen når høyst én rute lenger per steg, så foran den er det ingenting å regne ut
      if (O.i0 > 1) O.i0--; if (O.j0 > 1) O.j0--; if (O.i1 < W - 2) O.i1++; if (O.j1 < H - 2) O.j1++; const { i0, i1, j0, j1 } = O;
      for (let j = j0; j <= j1; j++) { let k = j * W + i0; const e = j * W + i1; let S = sx[k], T = t[k - 1]; for (; k <= e; k++) { const S1 = sx[k + 1], T1 = t[k], v = (vx[k] + bx[k] * (S1 - S + T1 - t[k - W])) * q, u = (vy[k] + by[k] * (sy[k + W] - sy[k] + T1 - T)) * q; vx[k] = v < 1e-19 && v > -1e-19 ? 0 : v; vy[k] = u < 1e-19 && u > -1e-19 ? 0 : u; S = S1; T = T1; } } /* bittesmå tall foran bølgen gjør regningen mange ganger tregere, så de blir null */
      for (const l of this.slag) { const u = this.tid - l.fra, f = l.holder ? (u < l.varer ? .5 - .5 * Math.cos(Math.PI * u / l.varer) : 1) : u < l.varer ? Math.sin(Math.PI * u / l.varer) ** 2 : 0; if (!f) continue; if (l.smell) { const p = 24 * l.F * Math.sin(2 * Math.PI * u / l.varer) * dt / l.varer / d; /* trykket stiger og faller igjen, så det ikke blir noe liggende igjen */ for (const [k, w] of l.L) { sx[k] -= p * w; sy[k] -= p * w; } } else for (const [k, w] of l.L) { const p = l.F * f * w / d; vx[k] += p * bx[k] * l.rx; vy[k] += p * by[k] * l.ry; } }
      for (const s of this.fast) { /* støtta kan vippe: det er farten i snitt som er null, ellers ville den holdt imot som en innspenning */ let F = 0, u = 0, v = 0; const n = s.L.length; for (const k of s.L) { v += vy[k]; u += vx[k + W]; } v /= n; u /= n; for (const k of s.L) { if (by[k]) F += v / by[k]; vy[k] -= v; if (s.holder) vx[k + W] -= u; } s.F = -F * d; s.sum += (s.F - s.sum) * .02; }
      for (let j = j0; j <= j1; j++) { let k = j * W + i0; const e = j * W + i1; let X = vx[k - 1], Y = vy[k]; for (; k <= e; k++) { const X1 = vx[k], Y1 = vy[k + 1], ex = X1 - X, ey = Y - vy[k - W], A = a[k], B = b[k]; sx[k] += A * ex + B * ey; sy[k] += B * ex + A * ey; t[k] += g[k] * (vx[k + W] - X1 + Y1 - Y); X = X1; Y = Y1; } }
      if (this.dor.length) { for (const q of this.dor) { const k = q[0]; q[1]--; for (const [F, i] of [[sx, k], [sy, k], [t, k], [t, k - 1], [t, k - W], [t, k - W - 1]]) F[i] *= .88; } if (this.dor[0][1] <= 0) this.dor = this.dor.filter(q => q[1] > 0); }
      this.tid += dt; this.steg++;
    }
  }
  // Der strekket er større enn «taler», ryker det: ruta mister stivheten, men ikke vekta. Retningen til sprekken er på tvers av strekket. Gir antall nye
  knus(taler) {
    const { W, H, inne, a, b, g, sx, sy, t, vx } = this; let n = 0; this.brutt ||= new Uint8Array(this.n); for (let j = 3; j < H - 3; j++) for (let k = j * W + 3, e = k + W - 6; k < e; k++) { if (!a[k] || !inne[k]) continue; const s = (t[k] + t[k - 1] + t[k - W] + t[k - W - 1]) / 4, m = (sx[k] + sy[k]) / 2, D = (sx[k] - sy[k]) / 2, s1 = m + Math.sqrt(D * D + s * s); if (s1 < taler) continue; const c = this.brutt, nabo = c[k - 1] + c[k + 1] + c[k - W] + c[k + W] + c[k - W - 1] + c[k - W + 1] + c[k + W - 1] + c[k + W + 1]; if (nabo > 2 || (nabo && s1 < taler * 1.15)) continue; /* ellers blir det smuler i stedet for sprekker */
      c[k] = 1; a[k] = b[k] = 0; g[k] = g[k - 1] = g[k - W] = g[k - W - 1] = 0; this.dor.push([k, 40]); const v = .5 * Math.atan2(2 * s, 2 * D) + Math.PI / 2; this.biter.push([this.x0 + (k % W + .5) * this.d, this.y0 + (j + .5) * this.d, v]); n++; } return n;
  }
  // Forskjellen mellom hovedspenningene (σ1 − σ2) og summen av dem, midt i ruta
  sted(k) { const { sx, sy, t, W } = this, s = (t[k] + t[k - 1] + t[k - W] + t[k - W - 1]) / 4, D = sx[k] - sy[k]; return [Math.sqrt(D * D + 4 * s * s), sx[k] + sy[k]]; }
  rute(x, y) { return Math.floor((y - this.y0) / this.d) * this.W + Math.floor((x - this.x0) / this.d); }
}
