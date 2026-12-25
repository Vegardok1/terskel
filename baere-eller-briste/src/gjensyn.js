// «Se det igjen»: bruddet i sakte film. Tre deler: spenningen vokser, sprekken løper, bitene skilles.
// Det som skjedde før og etter, er et opptak av verdenen. Selve sprekken går på tusendeler av et sekund, så den er regnet ut på nytt:
// for hvert bilde er sprekken litt lengre, og spenningen rundt spissen er løst for akkurat den formen med lastene fra bruddøyeblikket.
import { Fem, principal } from './fem.js';
import * as G from './geom.js';

// Den stive bevegelsen [x, y, vinkel] som passer best til forskyvningene [px, py, ux, uy]
function stiv(P) {
  const n = P.length; if (!n) return [0, 0, 0]; let mx = 0, my = 0, ux = 0, uy = 0; for (const p of P) { mx += p[0] / n; my += p[1] / n; ux += p[2] / n; uy += p[3] / n; } let a = 0, b = 0; for (const p of P) { const x = p[0] - mx, y = p[1] - my; a += x * (p[3] - uy) - y * (p[2] - ux); b += x * x + y * y; } const v = b > 1e-18 ? a / b : 0; return [ux + v * my, uy - v * mx, v];
}
const klem = (v, a, b) => Math.max(a, Math.min(b, v)), myk = u => u * u * (3 - 2 * u), FOR = .5, ETTER = .55, TALL = 4e6; // TALL: så mange tall får opptaket ta (16 MB)

// ---------- opptaket ----------
export class Opptak {
  constructor() { this.nullstill(); }
  nullstill() { this.f = []; this.nr = 0; this.ev = null; this.stopp = false; }
  _bilde(w, bytt) {
    const T = [], D = []; for (const t of w.ting) { if (bytt?.ut.has(t)) { if (!bytt.lagt) { bytt.lagt = true; T.push(bytt.inn); } continue; } T.push(t); }
    if (bytt && !bytt.lagt) T.push(bytt.inn); for (const t of T) { const v = t.vis; D.push({ x: t.x, y: t.y, a: t.a, vx: v?.x || 0, vy: v?.y || 0, va: v?.a || 0, F: t.F, g: t.ganger, m: t.maks || 0, b: t.bruk || 0, s: t.fem ? Float32Array.from(t.s) : null, u: t.fem ? Float32Array.from(t.u) : null, ...(t._boyd && { fem: t.fem, flate: t.flate }) }); }
    return { tid: w.tid, T, D, L: [...w.ledd], q: w.ledd.map(l => (l.type === 'tau' && l.p ? [...l.p, ...l.q, l.F || 0] : [l.x, l.y])), skjelv: w.skjelv?.x || 0 };
  }
  // Kalles etter hvert steg. Store byggverk lagres sjeldnere.
  ta(w) {
    if (this.stopp) return; let n = 0; for (const t of w.ting) if (t.fem) n += t.fem.n; const hvert = Math.max(1, Math.ceil(n * 5 * 90 / TALL)); if (this.nr++ % hvert) return; if (this.ev && w.tid - this.ev.tid > ETTER) { this.stopp = true; return; }
    this.f.push(this._bilde(w)); if (!this.ev) while (this.f.length > 2 && w.tid - this.f[1].tid > FOR) this.f.shift();
  }
  // Det første bruddet i forsøket. Hendelsen kommer etter at delen er byttet ut med bitene, så den siste hele legges tilbake i ett bilde.
  brudd(h, w) { if (this.ev || !h.del?.fem) return; this.ev = { h, tid: w.tid }; const b = this._bilde(w, { ut: new Set(h.biter), inn: h.del }); const T = h.traff, i = T ? b.T.indexOf(T[0]) : -1; if (i >= 0) { b.D[i].x = T[1]; b.D[i].y = T[2]; b.D[i].a = T[3]; } this.f.push(b); this.ev.nr = this.f.length - 1; }
  get klar() { return !!this.ev && this.f.length > 2; }
}

// ---------- avspillingen ----------
export class Gjensyn {
  constructor(o, w, view, { ro = false } = {}) {
    const { h, tid } = o.ev, d = h.del; Object.assign(this, { o, h, d, ro, tb: tid, view: { ...view }, f: o.f, nr: o.ev.nr, tau: 0, gaar: true, pr: new Map(), trinn: [], lydnr: 0 });
    this.mal = { bredde: w.bredde, g: w.g, handkraft: w.handkraft, kontakter: [], hendelser: [], grip: null, uknuselig: true }; this.t0 = this.f[0].tid; this.t1 = this.f[this.f.length - 1].tid; this.start = new Map(h.biter.filter(n => n.fem && n._p0).map(n => [n, n._p0])); this._vei(w); this._laster(); this._kamera(w);
    this.stot = h.stot && this.N ? .9 : 0; this.del = [2.6 + this.stot * .6, this.N ? 2 : .5, this.t1 - tid > .02 ? 2.8 : .3]; this.lang = this.del[0] + this.del[1] + this.del[2] + .5;
  }
  // Sprekken i delens egne koordinater, målt i lengde ut fra der den begynte. Hull den krysser, telles ikke.
  _vei(w) {
    const { d, h } = this, P = h.sti.map(p => w._lok(d, p)), p0 = w._lok(d, [h.x, h.y]), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1], pkt = s => { let i = 1; while (i < P.length - 1 && S[i] < s) i++; const q = klem((s - S[i - 1]) / (S[i] - S[i - 1] || 1), 0, 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * q, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * q]; };
    let s0 = 0, b = Infinity; for (let i = 0; i <= 400; i++) { const p = pkt(L * i / 400), q = Math.hypot(p[0] - p0[0], p[1] - p0[1]); if (q < b) { b = q; s0 = L * i / 400; } } this.p0 = p0; this.pkt = pkt; this.s0 = s0; const ds = L / 400; this.arm = [-1, 1].map(sg => { const ut = [0]; for (let s = s0 + sg * ds; s >= 0 && s <= L; s += sg * ds) if (G.inside(d.flate, ...pkt(s))) ut.push(Math.abs(s - s0)); return ut; }); // arm[k][i]: avstand fra starten etter i skritt inni stoffet
    const mest = Math.max(this.arm[0].length, this.arm[1].length); this.skritt = mest; this.N = mest > 6 ? 32 : 0; this.lengde = (this.arm[0].length + this.arm[1].length) * ds; this.maks0 = d.maks || 1;
  }
  // Kreftene i bruddøyeblikket. Knakk den ut til siden, legges momentet fra utbøyningen til som tre sidekrefter.
  _laster() {
    const { d, h } = this, L = (h.laster || d.laster || []).map(l => ({ ...l })), k = d._kl, n0 = L.length; if (h.grunn.slag === 'knekking' && k && d._kx) { const f = d.fem, midt = i => [d._kx[2 * i], d._kx[2 * i + 1]], F = Math.max(...L.map(l => Math.hypot(l.fx, l.fy))), l = Math.hypot(k.b.x - k.a.x, k.b.y - k.a.y), w = k.a.w; if (k.innspent) { const e = midt(f._naermest(k.b)), q = F * k.A / l; L.push({ ...k.b, fx: q * e[0], fy: q * e[1], m: undefined, inni: undefined }, { ...k.a, fx: -q * e[0], fy: -q * e[1], m: -((k.b.x - k.a.x) * q * e[1] - (k.b.y - k.a.y) * q * e[0]) }); } else { const m = k.svai ? k.topp : f._naermest({ x: (k.a.x + k.b.x) / 2, y: (k.a.y + k.b.y) / 2 }), e = midt(m), q = 4 * F * k.A / l; L.push({ x: f.x[m], y: f.y[m], fx: q * e[0], fy: q * e[1], w, inni: true }, { x: k.a.x, y: k.a.y, w, inni: true, fx: -q / 2 * e[0], fy: -q / 2 * e[1] }, { x: k.b.x, y: k.b.y, w, inni: true, fx: -q / 2 * e[0], fy: -q / 2 * e[1] }); } }
    const gr = h.grunn, over = this.over = gr.slag === 'knekking' ? 1 : Math.max(1, d.maks || 1, Math.abs(gr.sigma / (gr.grense || 1))); if (over > 1.02) for (const l of L) { l.fx /= over; l.fy /= over; if (l.m) l.m /= over; } // sprekken begynner når spenningen når grensen, selv om støtet ville gitt mye mer
    this.laster = L; if (!this.N) return; const i = d.maksPunkt >= 0 ? d.maksPunkt : d.fem._naermest({ x: this.p0[0], y: this.p0[1] }), topp = s => { const p = principal(s[3 * i], s[3 * i + 1], s[3 * i + 2]); return Math.max(p[0], -p[1]); }, b = topp(d._s) / over; let a = topp(d.fem.solve(L).s) / d.t; if (L.length > n0) { const a0 = topp(d.fem.solve(L.slice(0, n0)).s) / d.t, q = klem((b - a0) / (a - a0 || 1), k.lokal || k.svai ? .01 : .3, k.lokal || k.svai ? 50 : 5); for (const l of L.slice(n0)) { l.fx *= q; l.fy *= q; if (l.m) l.m *= q; } a = topp(d.fem.solve(L).s) / d.t; } this.treff = a / b; if (!(a > .5 * b && a < 2 * b)) this.N = 0; // stemmer ikke det vi regner med det som skjedde, viser vi bare opptaket
  }
  _kamera(w) { // nær nok til å se spissen, langt nok unna til å skjønne hva som ryker
    const { d, view: v } = this, m = this.pkt(this.s0), a = this.arm.map((q, i) => this.pkt(this.s0 + (i ? 1 : -1) * q[q.length - 1])), c = w._ver(d, [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]), c0 = w._ver(d, m), R = Math.max(this.lengde * 1.05, d.bbox * .13), k = klem(Math.min(v.w, v.h * .8) * .5 / R, v.k, v.k * 6); this.naer = { cx: (c[0] + c0[0]) / 2, cy: (c[1] + c0[1]) / 2 - v.h * .07 / k, k }; this.midt = w._lok(d, c);
  }

  // ---------- sprekken ----------
  // Trinn i av N: samme del, men med en smal åpning langs den delen av veien sprekken har rukket
  _hent(i) {
    if (this.trinn[i]) return this.trinn[i]; const { d, s0, pkt } = this, q = this._naadd((i + .5) / this.N), a = this._ut(0, q), b = this._ut(1, q), bredt = Math.max(this.mal.bredde * .0011, d.fem.h * .05), n = Math.max(3, Math.ceil((a + b) / (d.fem.h * .25))), l = [], r = [];
    for (let j = 0; j <= n; j++) { const s = s0 - a + (a + b) * j / n, p = pkt(s), e = 1e-4 * (a + b) + 1e-9, p1 = pkt(s - e), p2 = pkt(s + e), D = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1, u = s < s0 ? (this.arm[0].length > 3 ? (s0 - s) / a : 0) : (this.arm[1].length > 3 ? (s - s0) / b : 0), w = bredt / 2 * Math.max(.12, 1 - u ** 3), nx = -(p2[1] - p1[1]) / D * w, ny = (p2[0] - p1[0]) / D * w; l.push([p[0] + nx, p[1] + ny]); r.push([p[0] - nx, p[1] - ny]); }
    // Starter den i kanten, må åpningen gå litt ut av stoffet
    for (const [k, e] of [[0, 0], [1, n]]) if (this.arm[k].length <= 3) { const p = pkt(s0), o = pkt(s0 + (k ? -1 : 1) * (a + b) * .02 + 0), D = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, x = (p[0] - o[0]) / D * d.fem.h * .5, y = (p[1] - o[1]) / D * d.fem.h * .5; l[e] = [l[e][0] + x, l[e][1] + y]; r[e] = [r[e][0] + x, r[e][1] + y]; }
    let f = d.flate, t = null; try { const B = G.difference(d.flate, [[[...l, ...r.reverse()]]], this.mal.bredde * 1e-5); if (B.length) f = B.sort((x, y) => G.area(y) - G.area(x))[0]; const m = d.mat, fem = new Fem(f, m.nu, { minTri: 300, maxTri: 760, fine: .16 }), R = fem.solve(this.laster), it = 1 / d.t, iu = 1 / (d.t * m.E); let um = 0; for (let j = 0; j < R.s.length; j++) R.s[j] *= it; for (let j = 0; j < fem.n; j++) { R.u[2 * j] *= iu; R.u[2 * j + 1] *= iu; um = Math.max(um, Math.hypot(R.u[2 * j], R.u[2 * j + 1])); }
      t = Object.create(d); Object.assign(t, { flate: f, fem, s: R.s, _s: R.s, u: R.u, um, rev: 1, bruk: 1, maks: 1.2 }); this._still(t); } catch { t = i ? this._hent(i - 1) : d; }
    return (this.trinn[i] = t);
  }
  // Forskyvningen i et punkt, slik den vises (lokalt)
  _flytt(t, p) { const u = t.fem.sample(t.u, 2, ...p) || (i => [t.u[2 * i], t.u[2 * i + 1]])(t.fem._naermest({ x: p[0], y: p[1] })); return [u[0] * t.ganger, u[1] * t.ganger]; }
  // Når sprekken åpner seg, skal delen fortsatt hvile der den hvilte. sv: den stive bevegelsen som sørger for det
  _still(t) {
    const g0 = this.f[this.nr].D[this.f[this.nr].T.indexOf(this.d)].g; t.ganger = Math.min(g0, .045 * this.d.bbox / (t.um || 1e-12)); const S = this.h.stotte || [], d = Object.create(this.d); d.ganger = g0; t.sv = S.length ? stiv(S.map(p => { const a = this._flytt(d, p), b = this._flytt(t, p); return [p[0], p[1], a[0] - b[0], a[1] - b[1]]; })) : [0, 0, 0]; if (S.length < 2 || Math.abs(t.sv[2]) > .5) t.sv[2] = 0;
    const m = this._flytt(t, this.midt), m0 = this._flytt(d, this.midt), c = Math.cos(d.a), s = Math.sin(d.a), dx = m[0] - m0[0] + t.sv[0] - t.sv[2] * this.midt[1], dy = m[1] - m0[1] + t.sv[1] + t.sv[2] * this.midt[0]; t.kam = [c * dx - s * dy, s * dx + c * dy];
  }
  // Bitene begynner der sprekken slapp dem, og glir over i det som faktisk skjedde
  _biter() {
    if (this.bs) return this.bs; this.bs = new Map(); const t = this.trinn[this.N - 1], d = this.d; if (!t?.sv) return this.bs; for (const n of this.h.biter) if (n.fem) { const f = n.fem, P = [], c = Math.cos(d.a), s = Math.sin(d.a), kc = Math.cos(n.a - d.a), ks = Math.sin(n.a - d.a); const nx = this.start.get(n); if (!nx) continue; for (let i = 0; i < f.n; i += Math.max(1, Math.floor(f.n / 40))) { const l = [nx[0] + kc * f.x[i] - ks * f.y[i], nx[1] + ks * f.x[i] + kc * f.y[i]], u = this._flytt(t, l), ux = u[0] + t.sv[0] - t.sv[2] * l[1], uy = u[1] + t.sv[1] + t.sv[2] * l[0]; P.push([f.x[i], f.y[i], c * ux - s * uy, s * ux + c * uy]); } this.bs.set(n, stiv(P)); } return this.bs;
  }
  // Det som lå på delen, følger med når den gir etter
  _folg(W, t, e) {
    if (!t?.sv) return; if (!t.mot) { const M = new Map(), g0 = this.f[this.nr].D[this.f[this.nr].T.indexOf(this.d)].g, d = Object.create(this.d), c = Math.cos(d.a), s = Math.sin(d.a); d.ganger = g0; for (const [o, p] of this.h.mot || []) { const a = this._flytt(d, p), b = this._flytt(t, p), x = b[0] - a[0] + t.sv[0] - t.sv[2] * p[1], y = b[1] - a[1] + t.sv[1] + t.sv[2] * p[0], q = M.get(o) || M.set(o, [0, 0, 0]).get(o); q[0] += c * x - s * y; q[1] += s * x + c * y; q[2]++; } t.mot = [...M].map(([o, q]) => [o, q[0] / q[2], q[1] / q[2]]); }
    for (const [o, x, y] of t.mot) { const p = W.ting.find(p => Object.getPrototypeOf(p) === o); if (p) { p.vis.x += x * e; p.vis.y += y * e; } }
  }
  // Loddet lå på en del som var bøyd. Når den slipper, skal loddet begynne der det var, og ikke hoppe opp til der det regnes fra
  _glid(W, e) {
    if (!this.hopp) { this.hopp = []; const A = this.f[this.nr], B = this.f[Math.min(this.nr + 1, this.f.length - 1)]; A.T.forEach((t, j) => { const k = B.T.indexOf(t); if (k < 0 || t.fem || !t.dyn) return; const a = A.D[j], b = B.D[k]; this.hopp.push([t, a.x + a.vx - b.x - b.vx, a.y + a.vy - b.y - b.vy]); }); }
    for (const [o, x, y] of this.hopp) { const p = W.ting.find(p => Object.getPrototypeOf(p) === o); if (p) { p.vis.x += x * e; p.vis.y += y * e; } }
  }
  // Et støt varer noen tusendels sekund. Her vises det som en egen bit: delen bøyer seg fra ingenting til bristepunktet
  _stotet(q) {
    let t = this.hel; if (!t) { const d = this.d, R = d.fem.solve(this.laster), it = 1 / d.t, iu = 1 / (d.t * d.mat.E); let um = 0; const s1 = R.s.map(v => v * it), u1 = R.u.map(v => v * iu); for (let i = 0; i < u1.length; i += 2) um = Math.max(um, Math.hypot(u1[i], u1[i + 1])); t = this.hel = Object.create(d); Object.assign(t, { s: s1, u: u1, um, rev: 1, bruk: .5, maks: 1 }); this._still(t); Object.assign(t, { s1, u1, sv1: t.sv, kam1: t.kam, s: new Float32Array(s1.length), u: new Float32Array(u1.length) }); t._s = t.s; }
    for (let i = 0; i < t.s.length; i++) t.s[i] = t.s1[i] * q; for (let i = 0; i < t.u.length; i++) t.u[i] = t.u1[i] * q; t.rev++; t.sv = t.sv1.map(v => v * q); t.kam = t.kam1.map(v => v * q); t.mot = null; return t;
  }
  _naadd(e) { return e ** 1.25 * .93; } // fart: rolig i starten, så jevnt. Det siste stykket ryker av seg selv
  _ut(k, q) { const a = this.arm[k]; return a[Math.min(a.length - 1, Math.floor(q * this.skritt))]; }
  // Regner ut ett trinn om gangen mens første del spilles. Gir false når alt er klart.
  lag() { for (let i = 0; i < this.N; i++) if (!this.trinn[i]) { this._hent(i); return true; } return false; }

  // ---------- tiden ----------
  get akt() { const [a, b] = this.del; return this.tau < a ? 0 : this.tau < a + b ? 1 : 2; }
  get simtid() { const [a, b, c] = this.del, t = this.tau, a0 = a - this.stot; if (t < a) return this.tb - Math.min(FOR, this.tb - this.t0) * Math.max(0, 1 - t / a0) ** 1.6; if (t < a + b) return this.tb; return this.tb + (this.t1 - this.tb) * klem((t - a - b) / c, 0, 1) ** 1.5; }
  gaa(dt) { if (!this.gaar) return; this.tau += dt; if (this.tau >= this.lang) { if (this.film || this.ro) { this.tau = this.lang - 1e-6; this.gaar = false; } else this.tau = 0; } }
  _pr(t) { let p = this.pr.get(t); if (!p) { p = Object.create(t); p.vis = { x: 0, y: 0, a: 0 }; if (t.fem) { p.s = new Float32Array(t.fem.n * 3); p.u = new Float32Array(t.fem.n * 2); p.rev = 1; } this.pr.set(t, p); } return p; }
  // Verdenen slik den så ut, blandet mellom to opptak
  _blandet(i, q) {
    const A = this.f[i], B = this.f[Math.min(i + 1, this.f.length - 1)], ting = A.T.map((t, j) => { const p = this._pr(t), a = A.D[j], k = B.T.indexOf(t), b = k < 0 ? a : B.D[k], m = (x, y) => x + (y - x) * q; p.x = m(a.x, b.x); p.y = m(a.y, b.y); p.a = m(a.a, b.a); p.vis.x = m(a.vx, b.vx); p.vis.y = m(a.vy, b.vy); p.vis.a = m(a.va, b.va); if (a.F !== undefined) p.F = m(a.F, b.F ?? a.F); if (a.fem) { p.fem = a.fem; p.flate = a.flate; } if (t.fem) { p.ganger = m(a.g, b.g); p.maks = m(a.m, b.m); p.bruk = m(a.b, b.b); if (p._i !== i + q) { p._i = i + q; const w = i <= this.nr && t === this.d ? 1 / Math.max(1, m(a.m, b.m)) : i > this.nr && this.h.biter.includes(t) ? 1 / this.over : 1; for (let n = 0; n < p.s.length; n++) p.s[n] = (a.s[n] + (b.s[n] - a.s[n]) * q) * w; for (let n = 0; n < p.u.length; n++) p.u[n] = (a.u[n] + (b.u[n] - a.u[n]) * q) * w; p.rev++; } } return p; });
    const ledd = A.L.map((l, j) => { const p = this._pr(l), a = A.q[j]; p.a = l.a && this._pr(l.a); p.b = l.b && this._pr(l.b); if (l.type === 'tau' && a.length > 2) { p.p = [a[0], a[1]]; p.q = [a[2], a[3]]; p.F = a[4]; } else { p.x = a[0]; p.y = a[1]; } return p; }); return { ...this.mal, tid: A.tid, ting, ledd };
  }
  // Alt som trengs for å tegne dette øyeblikket: { verden, V (kamera), spiss: [[x, y] …], maks }
  bilde() {
    const { del: [a, b, c], tau, view: v, naer, nr } = this, akt = this.akt; let W, spiss = [], maks = 1;
    const rampe = akt === 0 && this.stot && tau > a - this.stot ? Math.min(1, ((tau - a + this.stot) / this.stot) ** 1.5) : 0;
    if (rampe || (akt === 1 && this.N)) { const e = (tau - a) / b, i = Math.min(this.N - 1, Math.floor(e * this.N)); W = this._blandet(nr, 0); const t = rampe ? this._stotet(rampe) : this._hent(i), D = this.f[nr], j = D.T.indexOf(this.d), p = W.ting[j]; W.ting = [...W.ting]; if (t !== this.d) { t.x = p.x; t.y = p.y; t.a = p.a; const [sx, sy, sa] = t.sv, co = Math.cos(p.a), si = Math.sin(p.a); t.vis = { x: p.vis.x + co * sx - si * sy, y: p.vis.y + si * sx + co * sy, a: p.vis.a + sa }; this.kam = t.kam; W.ting[j] = t; this._folg(W, t, 1); maks = rampe || 1; const q = this._naadd((i + .5) / this.N); if (!rampe) this.arm.forEach((r, k) => { if (r.length > 3 && q * this.skritt < r.length) { const o = this.pkt(this.s0 + (k ? 1 : -1) * this._ut(k, q)), f = this._flytt(t, o), A = p.a + t.vis.a, ca = Math.cos(A), sa = Math.sin(A), X = o[0] + f[0], Y = o[1] + f[1]; spiss.push([p.x + t.vis.x + ca * X - sa * Y, p.y + t.vis.y + sa * X + ca * Y]); } }); } }
    else { const T = this.simtid, etter = akt === 2; let i = etter ? nr + 1 : 0; const siste = etter ? this.f.length - 1 : nr; i = Math.min(i, this.f.length - 1); while (i < siste - 1 && this.f[i + 1].tid <= T) i++; const A = this.f[i], B = this.f[Math.min(i + 1, siste)]; W = this._blandet(i, i < siste ? klem((T - A.tid) / (B.tid - A.tid || 1), 0, 1) : 0); if (!etter) { const p = W.ting.find(p => Object.getPrototypeOf(p) === this.d); maks = Math.min(1, p?.maks ?? 0); } else if (this.N) { const e = 1 - myk(klem((tau - a - b) / c * 2.4, 0, 1)); if (e > 0) for (const [n, q] of this._biter()) { const p = W.ting.find(p => Object.getPrototypeOf(p) === n); if (p) { p.vis.x += q[0] * e; p.vis.y += q[1] * e; p.vis.a += q[2] * e; } } if (e > 0) { this._folg(W, this.trinn[this.N - 1], e); this._glid(W, e); } this.kam = this.trinn[this.N - 1]?.kam; } }
    const kam = (akt || rampe) && this.N && this.kam ? this.kam : [0, 0], z = this.ro ? 0 : akt === 0 ? myk(klem(tau / a * 1.5 - .5, 0, 1)) : akt === 1 ? 1 : 1 - myk(klem((tau - a - b) / c, 0, 1)), k = v.k * (naer.k / v.k) ** z, y = z ? (1 / v.k - 1 / k) / (1 / v.k - 1 / naer.k || 1) : 0, u = naer.k > v.k * 1.001 ? y : z; return { verden: W, V: { ...v, k, cx: v.cx + (naer.cx + kam[0] - v.cx) * u, cy: v.cy + (naer.cy + kam[1] - v.cy) * u }, spiss, maks, akt };
  }
}
