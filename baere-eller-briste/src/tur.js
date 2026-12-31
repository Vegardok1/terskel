// Ut på tur: sprellemannen går av seg selv, og du tegner veien foran ham. Her er løypa, blekket og reglene. Ingen skjerm: turvis.js tegner det.
// Alt er målt i H, høyden hans. Løypa er den samme for alle hele dagen.
import { World } from './world.js';
import { mann, merk } from './mann.js';
import * as G from './geom.js';
import { terning } from './dalen.js';

const klem = (v, a, b) => (v < a ? a : v > b ? b : v);
export const H = .1, KG = 3, TYNN = .042, TYKK = .085, TANK = .95, FYLL = .046, DYP = 9, DRAAPE = .24, HYLLE = 1.82, TAK = 3.5, ISKG = 2, HEIS = 1.22, SKAAL = 2.85, TUNG = .11; // høyden hans i meter, vekta, smaleste og tykkeste strek, blekket i H², blekket han finner per H han går, og hvor dypt stupene går
export const STOFF = 'akryl';

// Hindrene. d er hvor langt han har kommet. Hvert gir et nytt stykke bakke: { gap, dy, stein, soyler }, og er med fra en viss avstand
const HINDER = [
  { id: 'gap', fra: 0, vekt: 3, lag: (r, d) => ({ gap: 1.1 + .5 * r() + Math.min(2.6, d * .028) * (.35 + .65 * r()), dy: 0 }) },
  { id: 'opp', fra: 10, vekt: 2, lag: (r, d) => ({ gap: .9 + r() * Math.min(1.6, .5 + d * .012), dy: .55 + r() * Math.min(1.5, .3 + d * .016) }) },
  { id: 'ned', fra: 30, vekt: 1.6, lag: (r, d) => ({ gap: .8 + r() * 1.2, dy: -(1.2 + r() * Math.min(1.9, .1 + d * .016)) }) },
  { id: 'stein', fra: 18, vekt: 1.7, lag: (r, d) => ({ gap: 0, dy: 0, stein: .5 + r() * Math.min(.62, .15 + d * .006) }) },
  { id: 'soyler', fra: 38, vekt: 1.8, lag: (r, d) => { const n = d > 80 && r() < .5 ? 2 : 1, g = 2.6 + r() * Math.min(1.7, .3 + d * .012); return { gap: g * (n + 1), dy: 0, soyler: Array.from({ length: n }, () => [g, -.05 - r() * .7]) }; } },
  // en port av stein med istapper: tegn et tak mellom de to hyllene
  { id: 'port', fra: 52, vekt: 1.5, lag: (r, d) => ({ gap: 0, dy: 0, port: 1.9 + r() * Math.min(1, .3 + d * .004), n: d > 90 && r() < .6 ? 2 : 1 }) },
  // ei dør av stein som heises av det du tegner oppi skåla i den andre enden av tauet
  { id: 'dor', fra: 70, vekt: 1.3, lag: () => ({ gap: 0, dy: 0, dor: 1 }) },
  // en akebakke med et stup nederst: tegn et hopp på kanten. [hvor langt ned, hvor lang bakken er, flatt før stupet]
  { id: 'ake', fra: 44, vekt: 1.5, lag: (r, d) => { const ned = 2.3 + .9 * r(); return { ake: [ned, ned * 1.65, 1.7], gap: ned * (.95 + r() * Math.min(.42, .1 + d * .002)), dy: -.5 * r() }; } },
];

export class Tur {
  constructor(fro = 1, { kg = KG, brett = null } = {}) {
    Object.assign(this, { fro, r: terning(fro), w: new World({ bredde: 1.2, t: .008, mat: STOFF }), bakke: [], steiner: [], draaper: [], porter: [], dorer: [], aker: [], frost: [], blekk: TANK, status: 'venter', tid: 0, d: 0, y: 0, x1: -9 * H, antall: 0, sist: '', brudd: [], fart: .95, nr: 0, brett, tank: brett?.blekk || TANK }); this.blekk = this.tank; this.w.baere = () => this._baere(); this._plass(9 + (brett ? (brett.h[0].ake ? .1 : 4) : 5.2)); this.han = this.w.add({ type: 'gubbe', x: 0, y: 0, str: H, kg, fart: this.fart * H, vent: 1 }); this.han.gjemt = 1; if (brett) { this.han.fart = (this.fart = 1.08) * H; for (const o of brett.h) { this.antall++; const m = this._bygg({ dy: 0, ...o }, 0, this.r, false); for (const [a, b] of o.dr || []) this.draaper.push({ x: m + a * H, y: this.y + b * H, lys: true }); } const g = this.bakke.pop(); this.w.remove(g.t); this.x1 = g.x0; this._plass((g.x1 - g.x0) / H + 18); this.maal = g.x1 + 2.9 * H; this.nLys = this.draaper.length; this.lys = 0; } else this.fram(12 * H);
  }
  // Et flatt stykke, l lang i H, der løypa er kommet
  // ake: [ned, lang, flatt] gir en akebakke på slutten av stykket. y er høyden til venstre, og yb til høyre
  _plass(l, smal = false, ake = null) { const x0 = this.x1, x1 = x0 + (l + (ake ? ake[1] + ake[2] : 0)) * H, y = this.y, yb = y - (ake ? ake[0] * H : 0), p = ake && [[x0, y], ...Array.from({ length: 19 }, (_, i) => [x0 + (l + ake[1] * i / 18) * H, y - ake[0] * H * (1 - Math.cos(Math.PI * i / 18)) / 2]), [x1, yb]], topp = p ? [...p].reverse().slice(1, -1) : []; const t = this.w.add({ type: 'fast', flate: [[[x0, yb - DYP * H], [x1, yb - DYP * H], [x1, yb - .02 * H], [x1 - .02 * H, yb], ...topp, [x0 + .02 * H, y], [x0, y - .02 * H]]], mu: .9, ...(p && { fin: 1 }) }); t.laast = 1; t.gjemt = 1; const b = { x0, x1, y, yb, p, t, smal, nr: this.nr++ }; this.bakke.push(b); this.x1 = x1; return b; }
  // Lager løypa fram til x
  fram(x) {
    while (!this.brett && this.x1 < x) {
      const { r } = this, d = this.x1 / H, L = HINDER.filter(h => d >= h.fra && (h.id !== this.sist || h.id === 'gap') && (h.id !== 'ake' || this.y > -2.5 * H)), sum = L.reduce((a, h) => a + h.vekt * (d < h.fra + 14 && !this[`har_${h.id}`] ? 6 : 1), 0); let q = r() * sum, h = L[0]; for (const k of L) { q -= k.vekt * (d < k.fra + 14 && !this[`har_${k.id}`] ? 6 : 1); if (q <= 0) { h = k; break; } } this[`har_${h.id}`] = true; this.sist = h.id; const o = h.lag(r, d); this.antall++; this._bygg(o, d, r, true);
    }
  }
  // Bygger ett hinder der løypa er kommet. gi: legg ut blekk også. Gir midten av hinderet
  _bygg(o, d, r, gi) {
    { const lonn = x => { if (gi && r() < .8) this.draaper.push({ x, y: this.y + .62 * H }); }; // det som koster mye blekk, gir litt tilbake
      if (o.stein) { const b = this.bakke.at(-1), s = o.stein * H, X = b.x1 + 1.5 * H, n = 9, P = Array.from({ length: n }, (_, i) => { const v = Math.PI * i / (n - 1), q_ = .88 + .12 * r(); return [X - Math.cos(v) * s * .78 * q_, this.y + Math.sin(v) * s * q_]; }); P[0][1] = P[n - 1][1] = this.y - .3 * H; const l = o.l ?? 3.4 + 2 * r(), g = this.bakke.pop(); this.w.remove(g.t); this.x1 = g.x0; this._plass((b.x1 - b.x0) / H + l + 1.5); /* det samme stykket, bare lengre */ const t = this.w.add({ type: 'fast', flate: [P.reverse()], mu: .9 }); if (t) { t.laast = 1; t.gjemt = 1; t.heis = 1; /* den er for bratt til å gå opp på */ this.steiner.push({ x: X, y: this.y, s, P, t }); } lonn(X + 2.7 * H); return X; }
      if (o.dor) { const g = this.bakke.pop(), l0 = (g.x1 - g.x0) / H, xb = g.x1 + 1.3 * H, x = xb + 1.75 * H, y = this.y, fast = (f, mu) => { const t = this.w.add({ type: 'fast', flate: [f], mu }); t.laast = t.gjemt = t.heis = 1; t.pb.setKinematic(); return t; }, b = .66 * H, u = y + SKAAL * H, k = .09 * H, d_ = .42 * H; this.w.remove(g.t); this.x1 = g.x0; this._plass(l0 + (o.l ?? 5.4 + 1.6 * r())); this.dorer.push({ x, xb, y, f: 0, m: 0, dor: fast([[x - .15 * H, y + .012 * H], [x + .15 * H, y + .012 * H], [x + .15 * H, y + 1.36 * H], [x - .15 * H, y + 1.36 * H]], 0), skaal: fast([[xb - b, u], [xb + b, u], [xb + b, u + d_], [xb + b - k, u + d_], [xb + b - k, u + k], [xb - b + k, u + k], [xb - b + k, u + d_], [xb - b, u + d_]], .9) }); lonn(x + 1.5 * H); return x; }
      if (o.port) { const g = this.bakke.pop(), l0 = (g.x1 - g.x0) / H, x0 = g.x1 + .9 * H, x1 = x0 + o.port * H, y = this.y, hy = []; this.w.remove(g.t); this.x1 = g.x0; this._plass(l0 + o.port + (o.l ?? 3 + 1.4 * r())); for (const [a, b] of [[x0 - .5 * H, x0], [x1, x1 + .5 * H]]) { const t = this.w.add({ type: 'fast', flate: [[[a, y + (HYLLE - .2) * H], [b, y + (HYLLE - .2) * H], [b, y + HYLLE * H], [a, y + HYLLE * H]]], mu: .9 }); t.laast = t.gjemt = 1; hy.push(t); } this.porter.push({ x: (x0 + x1) / 2, x0, x1, y, hy, tapper: Array.from({ length: o.n }, (_, i) => ({ x: x0 + (x1 - x0) * (i + .35 + .3 * r()) / o.n, l: .62 + .3 * r(), s: 'henger' })) }); lonn(x1 + 1.3 * H); return (x0 + x1) / 2; }
      if (o.ake) { const [ned, la, fl] = o.ake, g = this.bakke.pop(), l0 = (g.x1 - g.x0) / H; this.w.remove(g.t); this.x1 = g.x0; this._plass(l0 + 1.3, false, o.ake); const b = this.bakke.at(-1); this.y = b.yb; const X = b.x1 + o.gap * H / 2; this.x1 += o.gap * H; this.y += (o.dy || 0) * H; const n = this._plass(o.l ?? 9 + 2 * r()); this.aker.push({ kx: b.x0 + (l0 + .8) * H, y: b.y, x0: b.x0 + l0 * H, xb: b.x0 + (l0 + 1.3 + la) * H, xe: b.x1, ye: b.yb, xl: n.x0, yl: n.y, s: 'klar', fl }); lonn(n.x0 + 6.5 * H); return X; }
      const y0 = this.y, xa = this.x1; if (o.soyler) for (const [g, dy] of o.soyler) { this.x1 += g * H; this.y = y0 + dy * H; this._plass(.55, true); } this.x1 += (o.soyler ? o.gap / (o.soyler.length + 1) : o.gap) * H; this.y = klem(y0 + o.dy * H, -7 * H, 7 * H); if (Math.abs(this.y - y0) < .3 * H && o.dy) this.y = y0 - Math.sign(o.dy) * .8 * H; const b = this._plass(o.l ?? Math.max(2.6, 5 - d * .016) + 2.2 * r()); if (!gi) return (xa + b.x0) / 2; /* dråpene med blekk: noen henger der han går uansett, andre må du bygge deg opp til */ const q1 = r(), q2 = r(); if (d > 12 && q1 < (o.soyler ? .85 : .55)) this.draaper.push(q2 < .45 || o.dy > .2 ? { x: b.x0 + (b.x1 - b.x0) * (.45 + .3 * q2), y: this.y + .6 * H } : { x: (xa + b.x0) / 2, y: Math.max(y0, this.y) + (1.45 + .9 * q2) * H }); return (xa + b.x0) / 2;
    }
  }
  // Stjernene på et brett: han kom hjem, han tok alle lysene, og det er nok blekk igjen
  get stjerner() { return this.hvordan === 'hjem' ? [true, this.lys >= this.nLys, this.blekk >= this.brett.spar] : [false, false, false]; }
  begynn() { this.w.vidde = 1e4; if (this.status !== 'venter') return; this.status = 'gaar'; this.han.vent = 0; }
  // Bredden på streken etter hvor fort du tegner, i H per sekund. Sakte gir tykk strek
  static bredde(fart) { return TYKK + (TYNN - TYKK) * klem((fart - 2.2) / 9, 0, 1); }
  // Hvor mye blekk en strek koster, i H²
  static pris(P) { let a = 0; for (let i = 1; i < P.length; i++) a += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / H * (P[i][2] + P[i - 1][2]) / 2; return a; }
  // Folk treffer ikke kanten helt. Går streken litt nede i bakken, løftes den opp på den, og resten av streken følger mykt med. Uten dette ble den delt i to og falt
  loft(P) {
    const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (.14 * H))); for (let j = 1; j <= n; j++) { const u = j / n; Q.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]); } }
    const flate = x => { const L = [this.topp(x)]; for (const p of this.porter) if ((x >= p.x0 - .5 * H && x <= p.x0) || (x >= p.x1 && x <= p.x1 + .5 * H)) L.push(p.y + HYLLE * H); return L; }, S = [0], L = Q.map((p, i) => { if (i) S.push(S[i - 1] + Math.hypot(p[0] - Q[i - 1][0], p[1] - Q[i - 1][1])); let m = null; flate(p[0]).forEach((g, k) => { if (g === null) return; const o = g + (p[2] / 2 + .004) * H - p[1]; if (o > 0 && o < (k ? .3 : .55) * H) m = Math.max(m ?? 0, o); }); return m; }); if (L.every(l => !(l > .012 * H))) return P;
    const R = 1.3 * H; return tynne(Q.map((p, i) => { let l = L[i]; if (l === null) { l = 0; for (let k = 0; k < Q.length; k++) if (L[k]) l = Math.max(l, L[k] * (1 - Math.abs(S[i] - S[k]) / R)); } return [p[0], p[1] + l, p[2]]; }), .006 * H);
  }
  // En runding blir en snøball. Den ruller, den veier noe, og den kan ligge i skåla
  _ball({ x, y, r: q }) { const g = this.topp(x); if (g !== null) y = Math.max(y, g + q + .01 * H); const t = this.w.add({ type: 'kule', x, y, str: q, kg: .55 * (q / (.22 * H)) ** 2, sprett: .12 }); if (!t) return []; t.ball = 1; t.r = q; t.fodt = this.tid; t.lue = Math.floor(this.tid * 7) % 3; t.pb.setAngularDamping(1.1); t.pb.setLinearDamping(.25); for (let f = t.pb.getFixtureList(); f; f = f.getNext()) f.setFriction(.7); return [t]; }
  // Mens han sitter på kjelken, kan den siste streken tas bort igjen
  _minne() { if (!this.sitter) { this.minner = []; return; } (this.minner ||= []).push({ del: this.w.ting.filter(t => t.type === 'del' && !t.fritt).map(t => ({ f: this.w.verdensflate(t), fodt: t.fodt })), frost: this.frost.map(f => [...f]), blekk: this.blekk, ball: this.w.ting.filter(t => t.ball) }); }
  angre() { const m = this.sitter && this.minner?.pop(); if (!m) return false; const { w } = this; for (const t of w.ting.filter(t => t.type === 'del' || (t.ball && !m.ball.includes(t)))) w.remove(t); this.frost = m.frost; this.blekk = m.blekk; const nye = m.del.map(d => { const t = w.add({ type: 'del', flate: d.f, mat: STOFF, ru: 1 }); if (t) t.fodt = d.fodt; return t; }).filter(Boolean); this._lim(nye); return true; }
  // En stjerne koster ikke blekk, og den blir ikke til stoff. Den blir et fyrverkeri
  stjerne(P) { const f = runding(P); return f?.slag === 'stjerne' ? { type: 'stjerne', x: f.x, y: f.y, r: f.r } : null; }
  // En strek blir til stoff. P er [x, y, bredde i H]. Det som ligger inne i bakken eller i ham, skjæres bort, og det den krysser, henger sammen med den. Gir tingene som ble lagt til
  tegn(P) {
    if (P.length < 2) return []; if (this.stjerne(P)) return []; this._minne(); const form = runding(P); if (form) return this._ball(form); P = this._senk(this._stikker(P) ? P : this.loft(P)); const { w } = this, kaps = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .004 * H) continue; const v = Math.atan2(b[1] - a[1], b[0] - a[0]), ring = [], n = 7; for (const [p, v0] of [[b, v - Math.PI / 2], [a, v + Math.PI / 2]]) for (let k = 0; k <= n; k++) { const q = v0 + Math.PI * k / n, r = p[2] * H / 2; ring.push([p[0] + r * Math.cos(q), p[1] + r * Math.sin(q)]); } kaps.push([ring]); }
    if (!kaps.length) return []; const tol = w.tol; let F = G.union(kaps[0], kaps.slice(1), tol); const b = G.bounds(F[0]), naer = t => { const c = G.bounds(w.verdensflate(t)); return c[0] < b[2] && c[2] > b[0] && c[1] < b[3] && c[3] > b[1]; };
    const vekk = [...w.ting.filter(t => t.type === 'fast' && naer(t)).map(t => w.verdensflate(t)), G.scale([G.circle(0, 0, 1, 12)[0]], 0)].filter(f => G.area(f) > 1e-9), g = this.han; if (w.ting.includes(g) && naer(g)) vekk.push(G.translate(G.scale(g.flate, 1.06), g.x, g.y)); if (vekk.length) F = F.flatMap(f => G.difference(f, vekk, tol));
    const nye = []; for (let f of F) { if (G.area(f) < .012 * H * H) continue; const ved = w.ting.filter(t => t.type === 'del' && !t.fast && naer(t)); const med = []; for (const t of ved) { const v = w.verdensflate(t); if (G.intersection(f, [v], tol).some(q => G.area(q) > 4e-4 * H * H)) med.push([t, v]); } if (med.length) { const u = G.union(f, med.map(q => q[1]), tol); if (u.length === 1) { for (const [t] of med) { w.remove(t); const i = nye.indexOf(t); if (i >= 0) nye.splice(i, 1); } f = u[0]; } } const t = w.add({ type: 'del', flate: f, mat: STOFF, ru: 1 }); if (t) { t.fodt = this.tid; nye.push(t); } }
    if (this.aker.length) this._frys(P, nye); return nye;
  }
  // Et hopp i akebakken stikker opp av snøen i den ene enden. Da er det bare å la snøen dekke resten. En bro ligger på i begge ender, og løftes opp som ellers
  _stikker(P) { const a = P[0], b = P.at(-1), p = this.aker.find(p => p.s !== 'ferdig' && [a, b].some(q => q[0] > p.x0 && q[0] < p.xl + 7 * H)), naer = q => { const g = this.topp(q[0]); return g !== null && Math.abs(q[1] - g) < .4 * H; }; return !!p && !(naer(a) && naer(b)); }
  // I akebakken ligger enden av streken nede i snøen, så kjelken glir opp på den i stedet for å slå borti
  _senk(P) {
    const p = this.aker.find(p => p.s !== 'ferdig' && P.some(q => q[0] > p.x0 && q[0] < p.xl + 7 * H)); if (!p) return P; const L = 1.1 * H, Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (.09 * H))); for (let j = 1; j <= n; j++) { const u = j / n; Q.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]); } }
    const ned = q => { const g = this.topp(q[0]), r_ = q[2] * H / 2; return g !== null && q[1] - r_ < g + .16 * H && q[1] > g - .2 * H ? Math.max(0, q[1] + r_ - g - .004 * H) : 0; };
    const bak = Q => { const a = Q[0], g = this.topp(a[0]), c = g === null ? 0 : a[1] - a[2] * H / 2 - g; if (!(c > .004 * H && c < .6 * H)) return Q; const s = Math.sign(a[0] - Q.at(-1)[0]) || -1, l = c * 2.4 + .3 * H, x = a[0] + s * l, G_ = this.topp(x) ?? g, n = 6, F = Array.from({ length: n }, (_, i) => { const u = i / n; return [x - s * l * u, G_ + a[2] * H / 2 + (a[1] - G_ - a[2] * H / 2) * u * u * (3 - 2 * u), a[2]]; }); return [...F, ...Q]; }; // slapp fingeren litt over snøen, går streken ned til den likevel
    const ende = Q => { const A = ned(Q[0]); if (!A) return Q; const n = Q.findIndex(q => Math.hypot(q[0] - Q[0][0], q[1] - Q[0][1]) > .5 * H), q = Q[n < 0 ? Q.length - 1 : n], l = Math.hypot(q[0] - Q[0][0], q[1] - Q[0][1]) || 1, e = [(q[0] - Q[0][0]) / l, (q[1] - Q[0][1]) / l]; if (e[1] > .2) { const u = Math.min(.9 * H, A / e[1]); return [[Q[0][0] - e[0] * u, Q[0][1] - e[1] * u, Q[0][2]], ...Q]; } /* en bakke fortsetter rett ned i snøen */ let s = 0; return Q.map((q, i) => { if (i) s += Math.hypot(q[0] - Q[i - 1][0], q[1] - Q[i - 1][1]); return [q[0], q[1] - A * Math.max(0, 1 - s / L), q[2]]; }); };
    return tynne(ende(bak(ende(bak(Q)).reverse())).reverse(), .004 * H);
  }
  // I akebakken fryser streken fast der den treffer snøen, så et hopp kan stå ut fra kanten
  _frys(P, nye) {
    const { w } = this; for (const p of this.aker) { if (p.s === 'ferdig') continue; const Q = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (.07 * H))); for (let j = i === 1 ? 0 : 1; j <= n; j++) { const u = j / n; Q.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] + (b[2] - a[2]) * u) * H / 2]); } }
      const I = Q.map(([x, y, r_]) => { if (x < p.x0 || x > p.xl + 7 * H) return 0; const g = this.topp(x); return g !== null && y - r_ < g + .06 * H ? (y > g ? 1 : 2) : 0; }), legg = i => { const q = Q[i]; if (q && nye.some(t => w._i(t, q[0], q[1])) && !this.frost.some(f => Math.hypot(f[0] - q[0], f[1] - q[1]) < .25 * H)) this.frost.push([q[0], q[1]]); };
      for (let i = 0; i < Q.length; i++) if (I[i]) { let j = i; while (I[j + 1]) j++; const av = k => (I[k] === 1 ? k : null); if (i > 0) legg(av(i) ?? i - 1); if (j < Q.length - 1) legg(av(j) ?? j + 1); if (i === 0 && j === Q.length - 1) { legg(i); legg(j); } i = j; } }
    this._lim(nye);
  }
  _lim(nye) { const { w } = this; for (const t of nye) for (const f of this.frost) if (w._i(t, f[0], f[1])) { const l = w.join({ type: 'feste', x: f[0], y: f[1], ting: [t] }); if (l) { l.laast = 1; t.frost = 1; } } }
  // Han sitter på kjelken og venter til du er klar
  get sitter() { return this.aker.find(p => p.s === 'venter') || null; }
  dra() { const p = this.sitter; if (!p || this.status !== 'gaar') return false; p.s = 'ferd'; this.han.vent = 0; this.ferd = p; return true; }
  _ake() {
    const { han } = this; for (const p of this.aker) { if (p.s === 'klar' && han.x > p.kx - .1 * H && han.iluft < .1) { p.s = 'venter'; han.kjelke = 1; han.vent = 1; han.brems = 0; han.kjort = 0; this.nye.push({ type: 'sitt', x: han.x, y: han.y }); } else if (p.s === 'venter') this._da = this.tid; else if (p.s === 'ferd') { han.brems = han.x > p.xl + 1.4 * H ? 1 : 0; if (!han.kjelke) { p.s = 'ferdig'; p.px = han.x; p.py = han.y - H / 2; this.ferd = null; this._da = this.tid; this.nye.push({ type: 'gikkav', x: han.x, y: han.y }); } } }
  }
  steg(dt) {
    this.tid += dt; this.nye_ = []; this._dorer(dt); const { w, han } = this; w.bunn = Math.min(...this.bakke.map(b => b.yb)) - 14 * H; w.step(dt); this.nye = [...this.nye_, ...w.drain()]; for (const e of this.nye) if (e.type === 'brudd') { e.tid = this.tid; this.brudd.push(e); for (const b of e.biter || []) b.fritt = true; }
    if (this.status === 'gaar') {
      this._ake(); const d0 = this.d; this.d = Math.max(this.d, han.x / H); if (this.d > (this._kom ?? -1) + .15) { this._kom = this.d; this._da = this.tid; } if (!this.brett) { this.blekk = Math.min(TANK, this.blekk + (this.d - d0) * FYLL * (han.kjelke ? .15 : 1)); this.fart = Math.min(1.85, .95 + .34 * (1 - Math.exp(-this.d / 25)) + this.d * .0032); } /* rolig de første meterne, så blir han varm i trøya */ han.fart = this.fart * H; this.fram(han.x + 24 * H); for (const q of this.draaper) if (!q.tatt && Math.hypot(q.x - han.x, q.y - Math.max(han.y - .3 * H, Math.min(han.y + .3 * H, q.y))) < .4 * H) { q.tatt = this.tid; if (q.lys) this.lys++; else this.blekk = Math.min(TANK, this.blekk + DRAAPE); this.nye.push({ type: 'draape', x: q.x, y: q.y }); }
      const u = this.under(han.x); if (this.maal && han.x > this.maal && han.iluft < .1) this._slutt('hjem', false); else if (han.au) this._slutt('falt', true); else if (han.y < u - 2.2 * H && han.iluft > .15) this._slutt('falt', false); else { const t = this.dorer.some(p => p.f < 1 && p.x - han.x > 0 && p.x - han.x < H) ? 11 : 0; /* foran ei dør venter han lenger, og blekket kommer sakte tilbake */ if (t && han.staar > .2 && !this.brett) this.blekk = Math.min(TANK, this.blekk + dt * .035); if (han.staar > 2.6 + t || this.tid - this._da > 4 + t) this._slutt('sto', false); }
      this._istapper(dt); if (this.status === 'gaar' && !this.brett && this.tid - (this._rydd || 0) > .5) { this._rydd = this.tid; const x = han.x - 13 * H; for (const b of this.bakke) if (b.x1 < x) w.remove(b.t); this.bakke = this.bakke.filter(b => b.x1 >= x); for (const s of this.steiner) if (s.x < x) w.remove(s.t); this.steiner = this.steiner.filter(s => s.x >= x); this.draaper = this.draaper.filter(q => q.x >= x); for (const p of this.porter) if (p.x1 < x) for (const t of p.hy) w.remove(t); this.porter = this.porter.filter(p => p.x1 >= x); for (const p of this.dorer) if (p.x < x) { w.remove(p.dor); w.remove(p.skaal); } this.dorer = this.dorer.filter(p => p.x >= x); this.aker = this.aker.filter(p => p.s !== 'ferdig' || p.xl >= x); this.frost = this.frost.filter(f => f[0] >= x); for (const t of w.ting.filter(t => (t.type === 'del' || t.ball) && t.x < x)) w.remove(t); }
    }
  }
  // Det som ligger i skåla, drar døra opp. Først må det være tungt nok, og så går det fortere jo mer du tegner
  _dorer(dt) {
    const { w } = this, S = w.S; for (const p of this.dorer) {
      for (const t of [p.dor, p.skaal]) { const q = t.pb.getPosition(); t.x = q.x / S; t.y = q.y / S; } p.f = p.dor.y / (HEIS * H); let m = 0; const u = p.y + SKAAL * H + p.skaal.y; for (const t of w.ting) if ((t.type === 'del' || t.ball) && Math.abs(t.x - p.xb) < .8 * H && t.y > u && t.y < u + 1.5 * H) m += t.ball ? Math.PI * (t.r / H) ** 2 : t.areal / (H * H); p.m = m / TUNG;
      if (!p.gaar && p.m > .95) { p.gaar = true; this.nye_.push({ type: 'heis', x: p.x, y: p.y }); } const v = p.gaar && p.f < .995 ? Math.min((1 - p.f) * HEIS / Math.max(dt, 1e-3), 1.1 * Math.min(1.7, p.m || 1)) : 0; if (p.gaar && !v && !p.oppe) { p.oppe = true; this.nye_.push({ type: 'oppe', x: p.x, y: p.y }); } p.dor.pb.setLinearVelocity({ x: 0, y: v * H * S }); p.skaal.pb.setLinearVelocity({ x: 0, y: -v * H * S });
    }
  }
  // Istappene rister når han kommer, og slipper akkurat så tidlig at de treffer ham hvis ingenting er i veien
  _istapper() {
    const { w, han } = this; for (const p of this.porter) for (const q of p.tapper) {
      const dx = q.x - han.x, spiss = p.y + (TAK - q.l) * H; if (q.s === 'henger') { if (dx < 1.7 * H) { q.s = 'rister'; q.t = this.tid; } } else if (q.s === 'rister') { const fall = Math.sqrt(2 * Math.max(.1 * H, spiss - (p.y + 1.1 * H)) / 9.81); if (dx < fall * han.fart + .06 * H) { q.s = 'faller'; q.k = w.add({ type: 'kule', kg: ISKG, str: .09 * H, x: q.x, y: spiss + .1 * H }); if (q.k) q.k.gjemt = 1; this.nye.push({ type: 'slapp', x: q.x, y: spiss }); } }
      else if (q.s === 'faller') { const k = q.k, inne = w.ting.includes(k); q.y = inne ? k.y : q.y; if (inne && Math.abs(k.x - han.x) < .24 * H && k.y < han.y + .6 * H && k.y > han.y - .3 * H && !q.traff) { q.s = 'knust'; w.remove(k); this.nye.push({ type: 'knust', x: q.x, y: k.y }); this.truffet = true; this._slutt('falt', true); return; } if (!inne || q.traff) { q.s = 'knust'; if (inne) w.remove(k); this.nye.push({ type: 'knust', x: q.x, y: q.y }); } else for (let e = k.pb.getContactList(); e; e = e.next) if (e.contact.isTouching() && e.other.t?.type !== 'gubbe') q.traff = true; }
    }
  }
  // Toppen av bakken i x, eller null
  topp(x) { let y = null; for (const b of this.bakke) if (x >= b.x0 && x <= b.x1) y = Math.max(y ?? -1e9, hoyde(b, x) - .02 * H * Math.max(0, 1 - Math.min(x - b.x0, b.x1 - x) / (.02 * H))); for (const s of this.steiner) if (Math.abs(x - s.x) < s.s) for (let i = 1; i < s.P.length; i++) { const p = s.P[i - 1], q = s.P[i]; if ((p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]) y = Math.max(y ?? -1e9, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])); } return y; }
  // En tynn bro ligger an der hullet begynner og slutter, ikke helt ute i endene. Fysikken for stive ting vet ikke det, så her deles vekta hans på de nærmeste støttene
  _baere() {
    const { w, han } = this; if (this.status === 'slutt') return; for (const t of w.ting) {
      if (t.type !== 'del' || !t.fem || !t.laster?.length) continue; const L = t.laster.filter(l => l.mot === han.id); if (!L.length || !t.pb || Math.hypot(t.pb.getLinearVelocity().x, t.pb.getLinearVelocity().y) > .6 * H * w.S * 3) continue;
      const c = Math.cos(t.a), s = Math.sin(t.a); let F = 0, X = 0; for (const l of L) { const f = -(s * l.fx + c * l.fy); F += f; X += f * (t.x + c * l.x - s * l.y); } if (!(F > 0)) continue; X /= F; if (t.frost) { const g = this.topp(X); if (g !== null && han.y - H / 2 - g < .13 * H) t.laster = []; continue; } // fryst fast: der snøen ligger rett under, er det den som bærer. Lenger ute holder isen
      const f = w.verdensflate(t), b = G.bounds(f), dx = .05 * H, S = []; for (let x = b[0] + .3 * dx; x < b[2]; x += dx) { const g = this.topp(x); if (g === null) continue; for (const R of f) for (let i = 0, p = R[R.length - 1]; i < R.length; p = R[i++]) { const q = R[i]; if ((p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]) { const y = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); if (Math.abs(y - g) < .035 * H) { S.push([x, y]); i = R.length; } } } }
      let v = null, h = null, m = null; for (const p of S) { if (Math.abs(p[0] - X) < .07 * H) m = p; if (p[0] <= X) v = p; else if (!h) h = p; } if (!m && (!v || !h)) continue; const nye = t.laster.filter(l => L.includes(l) || (l.mot !== 0)), legg = (p, k) => { const q = w._lok(t, p), fy = F * k; nye.push({ x: q[0], y: q[1], fx: s * fy, fy: c * fy, w: w.lapp, mot: 0 }); }; if (m) legg(m, 1); else { const k = (X - v[0]) / (h[0] - v[0]); legg(v, 1 - k); legg(h, k); } t.laster = nye;
    }
  }
  // Bakken rett under, eller den laveste kanten ved et stup
  under(x) { let y = null; for (const b of this.bakke) { if (x >= b.x0 && x <= b.x1) return hoyde(b, x); } const L = this.bakke.filter(b => b.x1 < x).at(-1), R = this.bakke.find(b => b.x0 > x); y = Math.min(L?.yb ?? 0, R?.y ?? 0); return y; }
  // Hva som gikk galt, så kortet kan si nettopp det
  _hvorfor(hvordan) {
    const { han, w, tid } = this, X = han.x, dor = this.dorer.find(p => p.f < .9 && Math.abs(p.x - X) < 1.2 * H), rok = this.brudd.some(e => !e.del?.fritt0 && tid - (e.tid ?? tid) < 2.4 && Math.abs(e.x - X) < 4 * H); if (hvordan === 'hjem') return ''; if (this.truffet) return rok ? 'taktynt' : 'istapp'; if (hvordan === 'sto') return dor ? 'dor' : w.ting.some(t => t.ball && t.x > X && t.x - X < t.r + .35 * H) ? 'ball' : this.steiner.some(s => s.x > X && s.x - s.s - X < .6 * H) && !w.ting.some(t => t.type === 'del' && Math.abs(t.x - X) < 3 * H) ? 'stein' : 'bratt'; if (rok) return 'tynn'; if (han.kjelke) return han.au && !(this.ferd && X > this.ferd.xe && X < this.ferd.xl + .4 * H) ? (this.ferd && this.ferd.yl < this.ferd.ye - 1.4 * H ? 'hardtned' : 'hardt') : 'kort'; const kant = Math.max(...this.bakke.filter(b => b.x1 < X + .6 * H).slice(-1).map(b => b.yb), -1e9), D = w.ting.filter(t => t.type === 'del' && Math.abs(t.x - X) < 4 * H && tid - (t.fodt ?? -9) < 9); if (D.some(t => tid - t.fodt < 1.1)) return 'sent'; if (D.some(t => t.y < kant - .5 * H) || this._falt?.some(q => tid - q.tid < 6 && Math.abs(q.x - X) < 4 * H)) return 'lost'; return han.au ? 'hoyt' : 'luft';
  }
  // Han er ute av spillet. Fra nå av er han en ekte sprellemann, med ledd
  _slutt(hvordan, slo) {
    this.hvorfor = this._hvorfor(hvordan); this.status = 'slutt'; this.hvordan = hvordan; this.sluttid = this.tid; const { w, han: t } = this; if (hvordan === 'sto' || hvordan === 'hjem') { t.vent = 1; return; } const v = t.pb.getLinearVelocity(), u = { x: v.x, y: v.y }; const m = mann(t.x, t.y - H / 2 + .004 * H, H * .98); w.remove(t); this.dukke = m.deler.map(d => { const q = merk(w.add(d), d); if (q) { if (t.kjelke) q.pb.setGravityScale(.3); q.pb.setLinearVelocity({ x: u.x * 1.1, y: slo ? Math.abs(u.x) * .9 : u.y }); q.pb.setAngularVelocity((this.r() - .7) * 5); } return q; }); if (this.dukke.every(Boolean)) for (const l of m.ledd) w.join({ type: 'bolt', x: l.x, y: l.y, lite: 1, ting: [this.dukke[l.a], this.dukke[l.b]] });
  }
}
// Er streken en runding eller en stjerne? { slag, x, y, r }, ellers null
export function runding(P) {
  const n = P.length; if (n < 7) return null; let L = 0, A = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (i < n - 1) L += Math.hypot(b[0] - a[0], b[1] - a[1]); A += (a[0] * b[1] - b[0] * a[1]) / 2; x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); } const B = x1 - x0, h = y1 - y0, D = Math.max(B, h), gap = Math.hypot(P[0][0] - P[n - 1][0], P[0][1] - P[n - 1][1]); if (D < .2 * H || D > 9 * H || Math.min(B, h) < .5 * D || gap > .38 * D) return null;
  let K = 0; const kryss = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; }; for (let i = 0; i < n - 1; i++) for (let j = i + 2; j < n - 1; j++) if (kryss(P[i], P[i + 1], P[j], P[j + 1])) K++;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; A = Math.abs(A); const rund = 4 * Math.PI * A / L ** 2; if (K <= 1 && rund > .62) return D > 2.4 * H ? null : { slag: 'ball', x: cx, y: cy, r: Math.sqrt(A / Math.PI) };
  // en stjerne: fem spisser rundt midten, tegnet rundt kanten eller i ett drag gjennom midten
  const M = Array(30).fill(0); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (.03 * D))); for (let j = 0; j < m; j++) { const X = a[0] + (b[0] - a[0]) * j / m - cx, Y = a[1] + (b[1] - a[1]) * j / m - cy, k = Math.floor((Math.atan2(Y, X) / (2 * Math.PI) + 1) * 30) % 30; M[k] = Math.max(M[k], Math.hypot(X, Y) / D); } } if (M.some(v => !v)) return null; let topp = 0; for (let i = 0; i < 30; i++) { const a = M[i]; if (a > .4 && a >= M[(i + 29) % 30] && a > M[(i + 1) % 30] && Math.min(...[2, 3, 4].map(q => M[(i + q) % 30])) < .82 * a) topp++; } return topp === 5 && (K >= 3 || rund < .6) ? { slag: 'stjerne', x: cx, y: cy, r: D / 2 } : null;
}
// Hvor høyt et stykke bakke er i x
const hoyde = (b, x) => { if (!b.p) return b.y; const P = b.p; let i = 1; while (i < P.length - 1 && P[i][0] < x) i++; const p = P[i - 1], q = P[i]; return q[0] === p[0] ? q[1] : p[1] + (q[1] - p[1]) * klem((x - p[0]) / (q[0] - p[0]), 0, 1); };
// Færre punkter på streken, uten at den flytter seg merkbart
export function tynne(P, tol = .012 * H) {
  if (P.length < 3) return P; const ta = new Uint8Array(P.length), K = [[0, P.length - 1]]; ta[0] = ta[P.length - 1] = 1; while (K.length) { const [a, b] = K.pop(), p = P[a], q = P[b], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1e-9; let m = 0, mi = -1; for (let i = a + 1; i < b; i++) { const u = klem(((P[i][0] - p[0]) * dx + (P[i][1] - p[1]) * dy) / (l * l), 0, 1), d = Math.hypot(P[i][0] - p[0] - u * dx, P[i][1] - p[1] - u * dy) + Math.abs(P[i][2] - (p[2] + (q[2] - p[2]) * u)) * H * .6; if (d > m) { m = d; mi = i; } } if (m > tol) { ta[mi] = 1; K.push([a, mi], [mi, b]); } } return P.filter((_, i) => ta[i]);
}
