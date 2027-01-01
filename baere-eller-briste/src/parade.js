// Paraden: tegn en bro med litt blekk, og slipp dem løs. Tyngre og tyngre gjester går over til den ryker.
// Reglene og kreftene står her. Hvordan det ser ut, står i paradevis.js, og gjestene tegnes i gjester.js. Alt måles i H, som i «Ut på tur».
import { World } from './world.js';
import * as G from './geom.js';
import { H, STOFF } from './tur.js';
import { terning } from './dalen.js';
const klem = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot;
export const BRED = .13; // alle strekene er like tykke. Vil du ha den tykkere, tegner du to
export const KG1 = 3.7; // det sprellemannen veier i denne verdenen. Resten regnes ut fra ham

// Gjestene, fra lettest til tyngst. kg er i forhold til sprellemannen, hoy og lang i H, fot er hvor de står, fart i H i sekundet
export const GJESTER = [
  { id: 'mus', navn: 'Musa', kg: .03, hoy: .3, lang: .4, fot: [-.07, .07], fart: 2.9 },
  { id: 'hare', navn: 'Haren', kg: .12, hoy: .62, lang: .5, fot: [-.12, .12], fart: 2.8 },
  { id: 'rev', navn: 'Reven', kg: .4, hoy: .62, lang: 1, fot: [-.24, .24], fart: 2.5 },
  { id: 'nisse', navn: 'Sprellemannen', kg: 1, hoy: 1.1, lang: .5, fot: [0], fart: 1.9 },
  { id: 'geit', navn: 'Geita', kg: 2, hoy: 1, lang: 1, fot: [-.27, .27], fart: 2.1 },
  { id: 'elg', navn: 'Elgen', kg: 4, hoy: 1.9, lang: 1.6, fot: [-.42, .42], fart: 1.9 },
  { id: 'bil', navn: 'Bilen', kg: 7.5, hoy: 1.2, lang: 2, fot: [-.58, .58], fart: 2.3 },
  { id: 'elefant', navn: 'Elefanten', kg: 13, hoy: 1.8, lang: 2.1, fot: [-.5, .5], fart: 1.6 },
  { id: 'broyte', navn: 'Brøytebilen', kg: 21, hoy: 1.6, lang: 2.7, fot: [-.85, -.35, .72], fart: 2 },
  { id: 'lok', navn: 'Lokomotivet', kg: 33, hoy: 1.8, lang: 2.8, fot: [-.85, -.28, .28, .85], fart: 1.9 },
  { id: 'hval', navn: 'Hvalen', kg: 42, hoy: 1.9, lang: 3.4, fot: [-1.1, -.37, .37, 1.1], fart: 1.5 },
  { id: 'maane', navn: 'Månen', kg: 47, hoy: 2.6, lang: 2.6, fot: [-.3, .3], fart: 1.5 },
];

// Stedene. gap er hullet, dy hvor mye høyere den andre siden er, bunn er hvor dypt det er ned til noe å stå på (null: for dypt), stein er en stein midt i, tak er noe å henge i
const MYKT = .12; // hvor mye isflaket gir etter, mot en rett vei uten støtte
export const STEDER = [
  { navn: 'Bekken', gap: 4, bunn: 2.4, blekk: 11, tekst: 'Tegn en bro, og slipp dem løs.' },
  { navn: 'Juvet', gap: 4.6, blekk: 15, tekst: 'Her er det langt ned. Trekanter er sterke.' },
  { navn: 'Steinen', gap: 6, stein: [0, -1.5, .8], blekk: 18, tekst: 'Steinen i midten står støtt.' },
  { navn: 'Motbakken', gap: 4.4, dy: 1.1, blekk: 15, tekst: 'Den andre siden er høyere.' },
  { navn: 'Under hylla', gap: 5.2, tak: [.3, 2.3], blekk: 18, tekst: 'Du kan henge broen i hylla over.' },
  { navn: 'Isflaket', gap: 6, vann: 1.75, flak: [0, -1.5, 1.7], blekk: 18.5, tekst: 'Isflaket flyter, og synker når det blir tungt.' },
  { navn: 'Hengebroen', gap: 5.6, taarn: [.62, 2.3], blekk: 23, tekst: 'Heng broen i toppen av tårnene.' },
  { navn: 'Det store gapet', gap: 7, blekk: 25, tekst: 'Det lengste av dem alle.' },
];
// Dagens bro: likt for alle i dag
export function dagens(nr) { const r = terning(nr * 6151 + 29), gap = 4 + 2.6 * r(), q = r(), s = { navn: 'Dagens bro', dag: nr, gap, tekst: 'Den samme for alle i dag.' }; if (q < .3) s.bunn = 2 + 1.2 * r(); else if (q < .55) s.stein = [(r() - .5) * gap * .4, -.9 - 1.2 * r(), .7]; else if (q < .7) s.tak = [(r() - .5) * gap * .5, 2.3 + .8 * r()]; else if (q < .82) { s.vann = 1.75; s.flak = [(r() - .5) * gap * .3, -1.5, 2]; } else if (q < .94) s.taarn = [.62, 2.3 + .4 * r()]; if (r() < .5) s.dy = (r() < .5 ? -1 : 1) * (.4 + .8 * r()); s.blekk = Math.round((gap * 2.7 + 2.2 + (s.tak ? 1 : s.taarn ? 3.5 : 0)) * 2) / 2; return s; }

export class Parade {
  constructor(sted = STEDER[0], streker = []) {
    Object.assign(this, { sted, status: 'bygger', tid: 0, streker: [], nye: [], nye_: [], gjester: [], antall: 0, bruk: 0, brudd: 0 }); this.w = new World({ bredde: 1.2, t: .008, mat: STOFF }); const { w } = this; w.forstorr = 3; /* bøyen vises tre ganger så stor som ellers, så du ser hvor den gir etter */ w.baere = () => this._baere(); const kn = w._knekk; w._knekk = (t, dt) => (t.hold ? void (t.knekk = 0) : kn.call(w, t, dt)); // lange, tynne staver i et fagverk regnes ikke for knekking: det er spenningen du ser, som avgjør
    const g = sted.gap * H / 2, y2 = (sted.dy || 0) * H; this.xa = -g; this.xb = g; this.bunn = sted.bunn ? -sted.bunn * H : null; this.grunn = [{ x0: -30 * H, x1: -g, y: 0 }, { x0: g, x1: 30 * H, y: y2 }]; if (sted.stein) { const [x, y, b] = sted.stein; this.grunn.push({ x0: (x - b / 2) * H, x1: (x + b / 2) * H, y: y * H, smal: true }); } if (this.bunn !== null) this.grunn.push({ x0: -g, x1: g, y: this.bunn, gulv: true }); if (sted.tak) { const [x, y] = sted.tak; this.grunn.push({ x0: (x - 1.1) * H, x1: (x + 1.1) * H, y: y * H, tak: true }); } if (sted.flak) { const [x, y, b] = sted.flak; this.grunn.push({ x0: (x - b / 2) * H, x1: (x + b / 2) * H, y: y * H, kjol: (y - .5) * H, smal: true, flak: true }); } if (sted.taarn) { const [x, y] = sted.taarn; for (const s of [-1, 1]) { const X = s * (g + x * H), Y = y * H + (s > 0 ? y2 : 0); this.grunn.push({ x0: X - .24 * H, x1: X + .24 * H, y: Y, topp: Y + .46 * H, tak: true, knagg: true }); } } this.vann = sted.vann ? -sted.vann * H : null;
    this.grunn.forEach((b, i) => { b.nr = i * 3 + 1; const a = b.tak ? b.y : b.kjol ?? b.y - 12 * H, c = b.tak ? b.topp ?? b.y + 12 * H : b.y; b.flate = [[b.x0, a], [b.x1, a], [b.x1, c], [b.x0, c]]; b.t = w.add({ type: 'fast', flate: [b.flate], mu: .9 }); b.t.laast = b.t.gjemt = 1; }); this.bakke = this.grunn.filter(b => !b.gulv && !b.tak && !b.flak).map(b => ({ ...b, yb: b.y })); this.tank = sted.blekk; for (const P of streker) this.streker.push(P.map(p => [...p])); this._bygg();
  }
  get blekk() { return Math.max(0, this.tank - this.streker.reduce((a, P) => a + lengde(P), 0)); }

  // ---------- tegningen ----------
  // Nærmeste sted på det som alt er tegnet, eller på noe som står fast. Endene går foran midten av en strek
  _fest_til(x, y, r = .36 * H) {
    let b = null, d = r; for (const P of this.streker) { for (const p of [P[0], P.at(-1)]) { const q = hyp(p[0] - x, p[1] - y) * .75; if (q < d) { d = q; b = [p[0], p[1]]; } } for (let i = 1; i < P.length; i++) { const [a, c] = [P[i - 1], P[i]], L = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2, u = L ? klem(((x - a[0]) * (c[0] - a[0]) + (y - a[1]) * (c[1] - a[1])) / L, 0, 1) : 0, X = a[0] + (c[0] - a[0]) * u, Y = a[1] + (c[1] - a[1]) * u, q = hyp(X - x, Y - y); if (q < d) { d = q; b = [X, Y]; } } }
    for (const g of this.grunn) { if (g.knagg) { const e = .06 * H, X = klem(x, g.x0 + e, g.x1 - e), Y = klem(y, g.y + e, g.topp - e), q = hyp(X - x, Y - y) * .7; if (q < d) { d = q; b = [X, Y]; } continue; } const X = klem(x, g.x0, g.x1), Y = g.tak ? klem(y, g.y, g.y + .5 * H) : klem(y, g.kjol ?? -1e9, g.y), q = hyp(X - x, Y - y); if (q < d * 1.05 && q < r) { const i = .045 * H; d = q; b = g.tak ? [X, g.y + i] : y > g.y - .02 * H && x > g.x0 && x < g.x1 ? [X, g.y + BRED * H * .42] : X === g.x0 || X === g.x1 ? [X + (X === g.x0 ? i : -i), Y] : [X, g.y + BRED * H * .42]; } } return b;
  }
  // Retter opp streken: nesten rett blir rett, endene fester seg, og den stopper når blekket er slutt. Gir streken, eller null
  // Er punktet inne i fjellet?
  _inne(g, x, y) { return x > g.x0 && x < g.x1 && (g.tak ? y > g.y && y < (g.topp ?? 1e9) : y < g.y && y > (g.kjol ?? -1e9)); }
  i_fjell(x, y) { return this.grunn.some(g => this._inne(g, x, y)); }
  // En strek som går inn i fjellet, stopper der den treffer veggen. Veien øverst kan ligge litt skjevt uten at det regnes som en vegg
  _til_veggen(P) {
    const a = P[0], b = P.at(-1), dyp = p => { const g = this.grunn.find(g => !g.tak && !g.gulv && !g.smal && p[0] > g.x0 && p[0] < g.x1); return g ? (g.y - p[1]) / H : 9; }; if (Math.abs(b[1] - a[1] - (this.sted.dy || 0) * H * (b[0] > a[0] ? 1 : -1)) < .5 * H && dyp(a) < .5 && dyp(b) < .5 && (a[0] < this.xa) !== (b[0] < this.xa)) return P;
    for (const snu of [0, 1]) { if (snu) P = [...P].reverse(); let i = P.length - 1; if (this.i_fjell(...P[i])) { while (i >= 0 && this.i_fjell(...P[i])) i--; if (i < 0) return null; const p = P[i], q = P[i + 1], g = this.grunn.find(g => this._inne(g, q[0], q[1])); let u0 = 0, u1 = 1; for (let k = 0; k < 24; k++) { const u = (u0 + u1) / 2; this.i_fjell(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u) ? (u1 = u) : (u0 = u); } const X = p[0] + (q[0] - p[0]) * u0, Y = p[1] + (q[1] - p[1]) * u0, side = !g.tak && Math.min(Math.abs(X - g.x0), Math.abs(X - g.x1)) < .01 * H && g.y - Y > .2 * H; if (side || g.gulv || g.smal || g.tak) P = [...P.slice(0, i + 1), [X, Y]]; } if (snu) P = [...P].reverse(); } return P;
  }
  legg(P) {
    if (this.status !== 'bygger' || P.length < 2 || !(P = this._til_veggen(P)) || P.length < 2) return null; let L = lengde(P); const a = P[0], b = P.at(-1), c = hyp(b[0] - a[0], b[1] - a[1]) / H; if (L < .25) return null; let avvik = 0; if (c > .2) for (const p of P) avvik = Math.max(avvik, Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (c * H * H)); const rett = c > .2 && avvik < Math.max(.13, .07 * c); let Q = rett ? [[a[0], a[1]], [b[0], b[1]]] : forenkle(P.map(p => [p[0], p[1]]), .02 * H);
    for (const i of [0, Q.length - 1]) { const q = this._fest_til(Q[i][0], Q[i][1]); if (!q) continue; const dx = q[0] - Q[i][0], dy = q[1] - Q[i][1], n = Q.length; Q = rett ? Q.map((p, j) => (j === i ? q : p)) : Q.map((p, j) => { const u = Math.max(0, 1 - Math.abs(j - i) / (n * .5)); return [p[0] + dx * u, p[1] + dy * u]; }); } // en bue følger mykt med når enden fester seg
    if (rett) Q = this._ved_siden(Q, P); L = lengde(Q); if (L < .25) return null; const rest = this.blekk; if (rest < .25 && L > rest) return null; if (L > rest + .35 /* mangler det bare en fingerbredd, skal ikke søylen henge i lufta */) { Q = kutt(Q, rest); } this.streker.push(Q); this._bygg(); return Q;
  }
  // Tegner du en rett strek oppå en som er der, legger den seg inntil, så broen blir tykkere
  _ved_siden(Q, P) {
    const [a, b] = Q, L = hyp(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], m = P.reduce((q, p) => q + (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1], 0) / P.length, oppa = o => { const p = u => [a[0] + (b[0] - a[0]) * u + n[0] * o, a[1] + (b[1] - a[1]) * u + n[1] * o]; return [.15, .3, .5, .7, .85].every(u => { const [x, y] = p(u); return this.streker.some(S => S.some((q, i) => { if (!i) return false; const c = S[i - 1], l = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2, w = l ? klem(((x - c[0]) * (q[0] - c[0]) + (y - c[1]) * (q[1] - c[1])) / l, 0, 1) : 0; return hyp(c[0] + (q[0] - c[0]) * w - x, c[1] + (q[1] - c[1]) * w - y) < .5 * BRED * H; })); }); }; if (!oppa(0)) return Q; const t = .82 * BRED * H, si = m >= 0 ? 1 : -1; for (let k = 1; k < 9; k++) for (const s of [si, -si]) { const o = s * k * t; if (oppa(o)) continue; return Q.map(p => [p[0] + n[0] * o, p[1] + n[1] * o]); } return Q;
  }
  angre() { if (this.status !== 'bygger' || !this.streker.length) return false; this.streker.pop(); this._bygg(); return true; }
  tom() { if (this.status !== 'bygger' || !this.streker.length) return false; this.streker = []; this._bygg(); return true; }
  // Alle strekene blir til ett stykke glass der de møtes
  _bygg() {
    const { w } = this; for (const t of w.ting.filter(t => t.type === 'del')) w.remove(t); const K = [], r = BRED * H / 2, n = 6; for (const P of this.streker) for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (hyp(b[0] - a[0], b[1] - a[1]) < 1e-5) continue; const v = Math.atan2(b[1] - a[1], b[0] - a[0]), R = []; for (const [p, v0] of [[b, v - Math.PI / 2], [a, v + Math.PI / 2]]) for (let k = 0; k <= n; k++) { const q = v0 + Math.PI * k / n; R.push([p[0] + r * Math.cos(q), p[1] + r * Math.sin(q)]); } K.push([R]); }
    this.deler = []; if (!K.length) return; let F = G.union(K[0], K.slice(1), w.tol); const vekk = this.grunn.map(g => [g.flate]); F = F.flatMap(f => G.difference(f, vekk, w.tol)); for (const f of F) { if (G.area(f) < .01 * H * H) continue; const t = w.add({ type: 'del', flate: f, mat: STOFF, ru: 1 }); if (t) { t.fodt = this.tid; this.deler.push(t); } } this._holde();
  }

  // ---------- kreftene ----------
  // Hvilken flate et punkt hviler på: [nr på grunnen, topp/side], ellers null
  _ved(x, y, e = .05 * H) { for (let i = 0; i < this.grunn.length; i++) { const g = this.grunn[i]; if (g.tak) { if (x > g.x0 - e && x < g.x1 + e && y > g.y - e && y < (g.topp ?? 1e9) + e) return y < g.y + e ? [i, 0, x] : [i, x < (g.x0 + g.x1) / 2 ? 1 : 2, y]; continue; } if (x < g.x0 - e || x > g.x1 + e || y > g.y + e || y < (g.kjol ?? -1e9) - e) continue; return y > g.y - e ? [i, 0, x] : [i, x < (g.x0 + g.x1) / 2 ? 1 : 2, y]; } return null; }
  // Alt som rører ved noe fast, fryser fast der. Støttene er noen punkter på hver flate, og hva hver av dem bærer, finnes av at de ikke kan flytte seg. Da får en bue trykket sitt fra sidene, og et fagverk sine to føtter
  _holde() {
    const { w } = this; for (const t of w.ting) {
      if (t.type !== 'del' || t.hold || t.slapp || !t.fem) continue; const f = t.fem, c = Math.cos(t.a), s = Math.sin(t.a), M = new Map(); for (const i of f.edgeNodes) { const X = t.x + c * f.x[i] - s * f.y[i], Y = t.y + s * f.x[i] + c * f.y[i], q = this._ved(X, Y); if (q) { const id = q[0] * 4 + q[1]; (M.get(id) || M.set(id, []).get(id)).push([q[2], i, X, Y, q[0]]); } } if (!M.size) { t.slapp = 1; continue; } if (this.brudd) { /* røk broen, faller alt som bare holdes i den ene enden */ let m = 0; const A = [...M.values()].flat(); for (const p of A) for (const q of A) m = Math.max(m, hyp(p[2] - q[2], p[3] - q[3])); if (m < .9 * H) { t.slapp = 1; continue; } }
      const P = []; for (const L of M.values()) { L.sort((a, b) => a[0] - b[0]); const a = L[0], b = L.at(-1), V = [a]; if (b[0] - a[0] > .5 * H) V.push(L[L.length >> 1]); if (b[0] - a[0] > .1 * H) V.push(b); for (const v of V) if (!P.some(p => hyp(p[2] - v[2], p[3] - v[3]) < .07 * H)) P.push(v); } const n = P.length, N = 2 * n + 3, A = Array.from({ length: N }, () => new Float64Array(N)), W = w.lapp; let sp = 0; for (let j = 0; j < n; j++) for (let d = 0; d < 2; d++) { const i = P[j][1], { u } = f.solve([{ x: f.x[i], y: f.y[i], fx: d ? 0 : 1, fy: d, w: W }]); for (let k = 0; k < n; k++) { const m = P[k][1]; A[2 * k][2 * j + d] = u[2 * m]; A[2 * k + 1][2 * j + d] = u[2 * m + 1]; } sp += A[2 * j + d][2 * j + d]; }
      for (let j = 0; j < n; j++) { const i = P[j][1], x = f.x[i], y = f.y[i], g = [[1, 0, -y], [0, 1, x]]; for (let d = 0; d < 2; d++) { A[2 * j + d][2 * j + d] += .06 * sp / (2 * n) /* isen gir litt etter */ + (this.grunn[P[j][4]].flak ? MYKT * ((this.xb - this.xa) ** 3) / (16 * (BRED * H) ** 3) /* regnet som alt annet her, uten E og tykkelse */ : 0); /* og et flak som flyter, mye mer */ for (let k = 0; k < 3; k++) A[2 * j + d][2 * n + k] = A[2 * n + k][2 * j + d] = g[d][k]; } } const inv = invers(A); if (!inv) { t.slapp = 1; continue; } t.hold = { P: P.map(p => p[1]), inv, n, flak: P.map(p => !!this.grunn[p[4]].flak) }; const e = [P[0], P.at(-1)]; for (const p of e) { const [x, y] = [p[2], p[3]], q = this._inni(t, x, y); if (q) { const l = w.join({ type: 'feste', x: q[0], y: q[1], ting: [t] }); if (l) l.laast = 1; } } this.nye_.push(...P.map(p => ({ type: 'frys', x: p[2], y: p[3] })));
    }
  }
  _inni(t, x, y) { for (const r of [.02, .035, .05]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, X = x + r * H * Math.cos(a), Y = y + r * H * Math.sin(a); if (this.w._i(t, X, Y)) return [X, Y]; } return null; }
  _baere() {
    const { w } = this; for (const t of w.ting) { if (t.type !== 'del' || !t.hold) continue; const L = (t.gj || []).map(([x, y, F]) => { const q = w._lok(t, [x, y]), c = Math.cos(t.a), s = Math.sin(t.a); return { x: q[0], y: q[1], fx: -s * F, fy: -c * F, w: w.lapp * 1.6, mot: -1 }; }); if (!L.length) { t.laster = []; continue; } const { P, inv, n } = t.hold, f = t.fem, { u } = f.solve(L, 0, t._hu ||= { u: new Float32Array(2 * f.n), s: new Float32Array(3 * f.n) }), b = new Float64Array(2 * n + 3); P.forEach((m, j) => { b[2 * j] = -u[2 * m]; b[2 * j + 1] = -u[2 * m + 1]; }); for (const l of L) { b[2 * n] -= l.fx; b[2 * n + 1] -= l.fy; b[2 * n + 2] -= l.x * l.fy - l.y * l.fx; }
      P.forEach((m, j) => { let fx = 0, fy = 0; for (let k = 0; k < b.length; k++) { fx += inv[2 * j][k] * b[k]; fy += inv[2 * j + 1][k] * b[k]; } L.push({ x: f.x[m], y: f.y[m], fx, fy, w: w.lapp * 1.6, mot: 0 }); }); t.laster = L; }
  }

  // Det som er frosset fast, skal stå stille på skjermen, og så er det midten som synker. (Forskyvningene er regnet rundt tyngdepunktet)
  _staa() { for (const t of this.w.ting) { if (t.type !== 'del') continue; const f = t.fem, u = t.u, g = t.ganger || 0; if (!t.hold || !f || !u) { t.vis = null; continue; } const fast = t.hold.P.filter((_, j) => !t.hold.flak[j]), P = fast.length ? fast : t.hold.P, n = P.length; let px = 0, py = 0, ux = 0, uy = 0; for (const i of P) { px += f.x[i] / n; py += f.y[i] / n; ux += u[2 * i] * g / n; uy += u[2 * i + 1] * g / n; } let a = 0, q = 0; for (const i of P) { const x = f.x[i] - px, y = f.y[i] - py; a -= x * (u[2 * i + 1] * g - uy) - y * (u[2 * i] * g - ux); q += x * x + y * y; } a = q > 1e-9 ? a / q : 0; t.vis = { x: -ux + a * py, y: -uy - a * px, a }; } }

  // ---------- paraden ----------
  start(fra = 0) { if (this.status !== 'bygger') return false; this.status = 'gaar'; this.antall = fra; this._inn(fra); return true; }
  _inn(i) { const d = GJESTER[i]; if (!d) return; this.nr = i; const x = this.xa - (2.6 + d.lang / 2) * H; this.gjester.push({ d, i, x, y: 0, a: 0, s: 'gaar', gang: 0, fot: d.fot.map(f => ({ f, y: this._dekk(x + f * H, 0)?.y ?? 0 })) }); this.nye_.push({ type: 'inn', i }); }
  // Det han går på i x, nærmest høyden han har: { y, t }. Et steg opp går bra, et stort fall gjør ikke
  _dekk(x, y0, opp = .3) { let b = null, d = 1e9; const vei = klem((x - this.xa) / (this.xb - this.xa), 0, 1) * (this.sted.dy || 0) * H; const ta = (y, t) => { const h = (y - y0) / H; if (h > opp || h < -.55) return; const q = Math.abs(h) * .35 + Math.max(0, vei - y, y - vei - .18 * H) / H; if (q < d) { d = q; b = { y, t }; } }; for (const g of this.grunn) if (!g.tak && x >= g.x0 && x <= g.x1) ta(g.y, null); for (const t of this.w.ting) { if (t.type !== 'del' || t.slapp) continue; const Y = []; for (const R of this.w.verdensflate(t)) for (let i = 0, p = R[R.length - 1]; i < R.length; p = R[i++]) { const q = R[i]; if ((p[0] <= x) !== (q[0] <= x)) Y.push(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])); } Y.sort((a, b) => a - b); for (let i = 1; i < Y.length; i += 2) ta(Y[i] - y0 > opp * H && Y[i - 1] < y0 - .02 * H ? y0 : Y[i], t); /* en stolpe som står opp gjennom veien, går de forbi */ } return b; }
  // Er det en vegg eller en for bratt bakke rett foran?
  _sperret(x, y, hoy) { const a = this._dekk(x + .12 * H, y), b = a && this._dekk(x + .45 * H, a.y, .7); if (b && b.y - y > .58 * H) { const c = this._dekk(x + .8 * H, a.y); /* en stav som går opp fra veien er ikke en vegg: veien fortsetter bak den */ if (!c || Math.abs(c.y - a.y) > .3 * H) return true; } if (a) return false; const opp = this._dekk(x + .12 * H, y, Math.min(1.3, hoy)); return !!opp && opp.y > y + .3 * H; }
  steg(dt) {
    this.tid += dt; this.nye = this.nye_; this.nye_ = []; const { w } = this; if (this.status === 'bygger') return; for (const t of w.ting) t.gj = null; let forrige = this.bruk; for (const g of this.gjester) this._gaa(g, dt); this.gjester = this.gjester.filter(g => g.s !== 'borte');
    w.step(dt); let brast = false; for (const e of w.drain()) { this.nye.push(e); if (e.type === 'brudd') { brast = true; this.brudd++; this.brast = this.tid; } } if (brast) { for (const t of w.ting) if (t.type === 'del' && (!t.hold || !t.fem || t.hold.P.some(i => i >= t.fem.n) || t._nybit !== t.hold)) { t.hold = null; } this._holde(); } for (const t of w.ting) if (t.type === 'del') t._nybit = t.hold; this.bruk = w.ting.reduce((m, t) => (t.type === 'del' && t.hold ? Math.max(m, t.maks || 0) : m), 0); this.topp = Math.max(this.topp || 0, this.bruk);
    this._staa(); if (this.status === 'gaar' && this.slo && this.tid - this.slo > 1.5) this.status = 'slutt';
  }
  _gaa(g, dt) {
    const { d } = g; if (g.s === 'faller' || g.s === 'ligger' || g.s === 'flyter') return this._falle(g, dt); if (g.s === 'staar') return this._last(g); const inne = g.x + d.lang / 2 * H > this.xa - .2 * H && g.x - d.lang / 2 * H < this.xb, v = d.fart * H * (inne ? (this.bruk < .3 && d.kg < 3 ? 1.5 : 1) : 1.7); if (this.slo && g.i < this.nr) { /* de som er over, går videre */ }
    const foran = g.fot.at(-1); if (g.s === 'gaar' && this._sperret(g.x + foran.f * H, foran.y, d.hoy)) { if (this.brudd && inne) return this._ned(g, v); g.s = 'staar'; this._tap(g, this._nybrast() ? 'brast' : 'sperret'); return; } const dx = v * dt; g.x += dx; g.gang += dx / H; let mangler = 0; for (const f of g.fot) { const X = g.x + f.f * H, q = this._dekk(X, f.y); if (q?.t) { const A = this._dekk(X - .45 * H, f.y), B = this._dekk(X + .45 * H, f.y); if (A && B) q.y = Math.min(q.y, Math.max(A.y, B.y) + .02 * H); } /* der en stav møter veien, går de tvers gjennom kulen og ikke over den */ if (!q) { mangler++; f.t = undefined; continue; } const bratt = Math.max(-1, Math.min(1, (q.y - f.y) / Math.max(dx, 1e-5))); f.y += Math.abs(q.y - f.y) < .03 * H ? q.y - f.y : (q.y - f.y) * (1 - Math.exp(-dt / .045)); f.t = q.t; g.bratt = bratt; }
    const delt = this.brudd > 0 && g.fot.some(f => { f.ute = f.t === undefined ? (f.ute || 0) + dx : 0; return f.ute > .12 * H; }) || (this.brudd > 0 && new Set(g.fot.map(f => f.t).filter(Boolean)).size > 1);
    if (delt || mangler === g.fot.length || (mangler && mangler >= g.fot.length / 2)) { this._ned(g, v); return; }
    g.y = g.fot.reduce((a, f) => a + f.y, 0) / g.fot.length; const a = g.fot[0], b = foran, mal = g.fot.length > 1 ? Math.atan2(b.y - a.y, (b.f - a.f) * H) : 0; g.a += (mal - g.a) * (1 - Math.exp(-dt / .07)); this._last(g); if (!g.over && g.x + g.fot[0].f * H > this.xb + .15 * H) { g.over = true; this.antall = Math.max(this.antall, g.i + 1); this.nye.push({ type: 'over', i: g.i, x: g.x, y: g.y }); if (g.i + 1 < GJESTER.length) this._inn(g.i + 1); else { this.slo = this.tid; this.alle = true; } } if (g.x - d.lang * H > this.xb + 9 * H) g.s = 'borte';
  }
  // Den som er for tung, går tvers gjennom: veien under ham ryker i biter, så det synes at broen ikke holdt
  _ned(g, v) { g.s = 'faller'; g.vx = v * .5; g.vy = 0; g.va = -(1.2 + Math.random() * 1.4); this._tap(g, this.brudd ? 'brast' : 'hull'); if (this.brudd) this._knus(g); }
  _knus(g) {
    const { w } = this, m = g.d.lang * .45 * H, a = Math.max(g.x - m, this.xa + .15 * H), b = Math.min(g.x + m, this.xb - .15 * H), e = .012 * H; if (b - a < .3 * H) return; const snitt = [a, a + (b - a) * (.38 + .24 * Math.random()), b].map((x, i) => [[[x - e, -60 * H], [x + e, -60 * H], [x + e + (i - 1) * .1 * H, 60 * H], [x - e + (i - 1) * .1 * H, 60 * H]]]), L = w.ting.filter(t => t.type === 'del' && t.hold && !t.slapp && g.fot.some(f => f.t === t)); if (!L.length) return;
    for (const t of L) { const F = G.difference(w.verdensflate(t), snitt, w.tol); if (F.length < 2) continue; w.remove(t); for (const f of F) { if (G.area(f) < .004 * H * H) continue; const n = w.add({ type: 'del', flate: f, mat: STOFF, ru: 1 }); if (!n) continue; n.fodt = this.tid - 9; if (n.x > a && n.x < b) { n.slapp = 1; n.pb.setAngularVelocity((n.x < g.x ? -1 : 1) * (2 + 3 * Math.random())); } } } this.brudd++; this.nye_.push({ type: 'brudd', x: a, y: g.y }, { type: 'brudd', x: b, y: g.y }); this._holde();
  }
  _nybrast() { return this.brast !== undefined && this.tid - this.brast < 4; }
  _last(g) { const n = g.fot.length; for (const f of g.fot) if (f.t && this.w.ting.includes(f.t)) { (f.t.gj ||= []).push([g.x + f.f * H, f.y, g.d.kg * KG1 * 9.81 / n]); f.t.pb.setAwake(true); } }
  _tap(g, hvorfor) { if (this.slo) return; this.slo = this.tid; this.hvorfor = hvorfor; this.falt = g.i; this.naadd = klem((g.x - this.xa) / (this.xb - this.xa), 0, 1); this.nye.push({ type: 'tap', i: g.i, x: g.x, y: g.y, hvorfor }); }
  _falle(g, dt) { if (g.s === 'ligger' || g.s === 'flyter') return; g.vy -= 34 * H * dt; g.x += g.vx * dt; { const r = Math.min(d_(g), (this.xb - this.xa) / 2 - .1 * H); g.x = klem(g.x, this.xa + r, this.xb - r); } g.y += g.vy * dt; g.a += g.va * dt; g.lufttid = (g.lufttid || 0) + dt; const b = this.grunn.find(q => q.smal && g.x > q.x0 - .2 * H && g.x < q.x1 + .2 * H), gulv = Math.max(this.bunn ?? -1e9, b && g.y > b.y - .6 * H ? b.y : -1e9); if (this.vann !== null && !(b && g.y > b.y - .6 * H) && g.y < this.vann - .42 * g.d.hoy * H) { g.y = this.vann - .42 * g.d.hoy * H; g.s = 'flyter'; g.laa = this.tid; this.nye.push({ type: 'plump', vann: true, i: g.i, x: g.x, y: this.vann }); return; } if (g.y < gulv) { g.y = gulv; g.s = 'ligger'; g.laa = this.tid; this.nye.push({ type: 'plump', i: g.i, x: g.x, y: g.y }); } else if (g.y < -9 * H && !g.sagt) { g.sagt = true; this.nye.push({ type: 'plump', i: g.i, x: g.x, y: -8 * H, langt: true }); g.s = 'borte'; } }
}
const d_ = g => g.d.lang * .46 * H;
export const lengde = P => { let L = 0; for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L / H; };
const kutt = (P, L) => { const Q = [P[0]]; let s = 0; for (let i = 1; i < P.length; i++) { const l = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / H; if (s + l > L) { const u = (L - s) / l; Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u]); break; } Q.push(P[i]); s += l; } return Q; };
function forenkle(P, tol) { for (let k = 0; k < 4; k++) P = P.map((p, i) => (!i || i === P.length - 1 ? p : [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4])); const hold = new Uint8Array(P.length); hold[0] = hold[P.length - 1] = 1; const del = (a, b) => { let m = 0, j = -1; const A = P[a], B = P[b], L = hyp(B[0] - A[0], B[1] - A[1]); for (let i = a + 1; i < b; i++) { const d = L > 1e-9 ? Math.abs((B[0] - A[0]) * (P[i][1] - A[1]) - (B[1] - A[1]) * (P[i][0] - A[0])) / L : hyp(P[i][0] - A[0], P[i][1] - A[1]); if (d > m) { m = d; j = i; } } if (m > tol) { hold[j] = 1; del(a, j); del(j, b); } }; del(0, P.length - 1); return P.filter((_, i) => hold[i]); }
function invers(M) { const n = M.length, A = M.map((r, i) => { const q = new Float64Array(2 * n); q.set(r); q[n + i] = 1; return q; }); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (!(Math.abs(A[p][i]) > 1e-14)) return null; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; for (let k = i; k < 2 * n; k++) A[i][k] /= d; for (let j = 0; j < n; j++) if (j !== i) { const q = A[j][i]; if (q) for (let k = i; k < 2 * n; k++) A[j][k] -= q * A[i][k]; } } return A.map(r => r.slice(n)); }
