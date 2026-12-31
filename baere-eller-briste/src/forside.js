// Forsiden: kroken henger i vinternatta fra «Ut på tur», og sprellemannen står i den. Natta tegnes på et eget lerret mellom bordet og det som ligger over.
// Glasset lyser gjennom fordi lerretet legges på med «screen» når bordet er mørkt, og «multiply» når det er lyst. Mannen tegnes på det øverste lerretet.
import { Turen, stund, rand } from './turvis.js'; import { H } from './tur.js'; import { tegn as gubbe } from './gubbe.js';
const klem = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
// En klar vinterdag, til det lyse temaet
const DAG = { topp: [150, 190, 226], midt: [204, 222, 236], kant: [255, 238, 214], f: [[196, 208, 226], [170, 188, 212], [142, 166, 196]], stein: [196, 204, 220], dyp: [226, 231, 240], sno: [255, 255, 255], skygge: [180, 198, 222], gran: [58, 92, 92], nord: 0, stj: 0, maane: 0, gull: 0 };
const FOT = [-.013, .2165]; // der han står i kroken

const areal = R => R.reduce((a, p, i) => { const q = R[(i + 1) % R.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
// Kantene som vender opp (ringen går mot klokka), fra venstre mot høyre
const topper = R => { const n = R.length, opp = i => { const a = R[i], b = R[(i + 1) % n]; return a[0] - b[0] > .85 * Math.hypot(b[0] - a[0], b[1] - a[1]); }, U = []; let s = 0; while (s < n && opp(s)) s++; for (let k = 0, P = null; k <= n; k++) { const i = (s + k) % n; if (k < n && opp(i)) { P ||= [R[i]]; P.push(R[(i + 1) % n]); } else if (P) { U.push(P.reverse()); P = null; } } return U; };

export class Forside {
  constructor(app) {
    this.app = app; const c = this.c = document.createElement('canvas'); c.id = 'natt'; c.setAttribute('aria-hidden', 'true'); document.getElementById('bord').after(c); this.x = c.getContext('2d'); this.bak = document.createElement('canvas');
    const S = this.S = Object.create(Turen.prototype), lue = app.innst?.tur?.lue; Turen.prototype.konstruer.call(S, { innst: { tur: { lue } }, get ro() { return app.ro; }, get view() { return S.V; }, ui: {}, lyd: null }); S.V = { w: 1, h: 1, k: 1, cx: 0, cy: 0 }; S._lyst = 1; S.t = 7; S.raketter = []; S.glimt = []; this.lue = S.lue; this.t = 0; this._naa = -1e9; this.nullstill();
  }
  // Ny krok: han står i den igjen
  nullstill() { this.w = null; this.feste = null; this.fall = null; this.vink = this.t + 2.2; }
  // Natta er framme før innstillingene. Når de kommer, får han på seg lua han har valgt
  nylue() { const S = { __proto__: Turen.prototype }; Turen.prototype.konstruer.call(S, { innst: { tur: { lue: this.app.innst?.tur?.lue } }, ro: true, view: this.S.V, ui: {}, lyd: null }); this.lue = S.lue; }
  av() { this.c.remove(); }
  // Hvor bakken er: like under loddet, og over knappene på telefon
  _bakke(V) { const { app } = this, knapp = app.smal ? document.getElementById('spill')?.getBoundingClientRect().top : 0, lodd = V.h / 2 + V.cy * V.k + .012 * V.k; return knapp > 200 ? Math.max(knapp - 26, Math.min(lodd, knapp - 14)) : Math.min(V.h * .955, Math.max(lodd, V.h * .86)); }
  natt(w, V, naa, dt, modus = 'hjem') {
    this.t += dt; const { S, c } = this, L = this.app.lysbord > .5, d = Math.min(2, V.dpr || 1) * (V.w > 900 ? .75 : 1), W = V.w, Hs = V.h, benk = modus === 'benk', bakkeY = benk ? 0 : this._bakke(V), key = [W, Hs, d, L, modus, Math.round(bakkeY)].join(); if (key !== this._key) { this._key = key; c.width = Math.round(W * d); c.height = Math.round(Hs * d); this.bak.width = c.width; this.bak.height = c.height; c.style.mixBlendMode = L ? 'multiply' : 'screen'; this._naa = -1e9; }
    if (naa - this._naa > (this.app.ro ? 900 : this.S.raketter.length ? 40 : benk ? 160 : 80)) { this._naa = naa; this.S.raketter = this.S.raketter.filter(q => this.t + 7 - q.t < 3); benk ? this._himmel(V, d, W, Hs, L) : this._scene(V, d, W, Hs, L, bakkeY); }
    // glasset og loddet skal stå klart foran natta
    const { x } = this, k = V.k, sk = (a, b) => [W / 2 + (a - V.cx) * k, Hs / 2 - (b - V.cy) * k]; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.globalAlpha = 1; x.drawImage(this.bak, 0, 0); x.setTransform(d, 0, 0, d, 0, 0);
    x.globalCompositeOperation = 'destination-out'; for (const t of w.ting) { if (!t.flate || t.gjemt) continue; x.globalAlpha = benk || t.type === 'lodd' ? 1 : .3; x.beginPath(); for (const R of this._synlig(t)) { R.forEach((p, i) => { const q = sk(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); } x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  // Bak oppdragene er det bare himmel, fjell og skog, dempet så fargene i glasset er det som lyser
  _himmel(V, d, W, Hs, L) {
    const { S } = this, x = this.bak.getContext('2d'), F = L ? DAG : stund(0); S.t = this.t + 7; S.maaneplass = W < Hs ? [.8, .3] : [.84, .24]; Object.assign(S.V, V, { w: W, h: Hs }); x.setTransform(d, 0, 0, d, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, W, Hs); const R = S.raketter; S.raketter = []; S._himmel(x, W, Hs, this.app.ro ? 7 : S.t, F, { cx: 3 * H, cy: 0 }, klem(W * .07, 40, 90)); if (!L) { x.fillStyle = 'rgb(5 6 14 / .42)'; x.fillRect(0, 0, W, Hs); } S.raketter = R; S._himmelfyr(x, W, Hs, Hs * .74);
  }
  // Et oppdrag er klart: raketter over fjellene
  feire(n) { this.S.t = this.t + 7; for (let i = 0; i < n; i++) this.S._rakett(.05 + i * .24); }
  // Snø på alt som ligger fast
  snokant(x, V, w) {
    const sk = (a, b) => [V.w / 2 + (a - V.cx) * V.k, V.h / 2 - (b - V.cy) * V.k], L = this.app.lysbord > .5, T = 7; x.save(); x.lineJoin = x.lineCap = 'round'; for (const t of w.ting) { if (t.type !== 'fast' || t.gjemt || !t.flate) continue; for (const R of this._synlig(t).map(R => (areal(R) < 0 ? [...R].reverse() : R)).slice(0, 1)) for (const P of topper(R)) { const Q = P.map(p => sk(...p)); let l = 0; for (let i = 1; i < Q.length; i++) l += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); if (l < 16) continue; const h = Math.min(T, l * .12), n = Math.max(3, Math.round(l / 22)); x.beginPath(); Q.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); for (let i = n; i >= 0; i--) { const u = i / n * l; let s = 0, j = 1; while (j < Q.length - 1 && s + Math.hypot(Q[j][0] - Q[j - 1][0], Q[j][1] - Q[j - 1][1]) < u) { s += Math.hypot(Q[j][0] - Q[j - 1][0], Q[j][1] - Q[j - 1][1]); j++; } const a = Q[j - 1], b = Q[j], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = klem((u - s) / m, 0, 1), d = h * (.72 + .5 * Math.abs(Math.sin(i * 2.4 + t.id * 1.7))) * (i === 0 || i === n ? .55 : 1); x.lineTo(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + d); } x.closePath(); x.fillStyle = L ? '#ffffff' : '#e8f0fa'; x.fill(); if (L) { x.strokeStyle = 'rgb(120 150 190 / .5)'; x.lineWidth = 1; x.stroke(); } } } x.restore();
  }
  _scene(V, d, W, Hs, L, bakkeY) {
    const { S } = this, x = this.bak.getContext('2d'); S.t = this.t + 7; const k = V.k, s = k * H, sk = (a, b) => [W / 2 + (a - V.cx) * k, Hs / 2 - (b - V.cy) * k], yG = V.cy + (Hs / 2 - bakkeY) / k, F = L ? DAG : stund(0); this.yG = yG; Object.assign(S.V, V, { w: W, h: Hs });
    // trær, snømann og hytte står der det ikke er tekst eller krok
    const hoy = this.app.smal, u = hoy ? .5 : W < 900 ? .5 : .56, plass = f => V.cx + (f - .5) * W / k, hytte = plass(hoy ? .125 : .925); S.maaneplass = hoy ? [.86, .335] : null; const ting = (hoy ? [[.275, .8], [.8, 1.5], [.9, .9], [1, 1.7], [.7, .5, 'snomann']] : [[.012, 1.5], [.06, .8], [.43, .7], [.475, 1.25], [.52, .85], [.83, .8], [1, 1.5], [.565, .55, 'snomann']]).map(([f, m, slag = 'gran']) => ({ x: (plass(f) + 40 * H) / H, s: m, slag })); S.T = { maal: hytte, han: { x: 99 }, bakke: [this.b ||= { x0: -40 * H, x1: 40 * H, y: 0, nr: 3 }], draaper: [], steiner: [], brett: null }; S.T.bakke[0].y = yG; { const f = S._form(this.b); f.ting = ting; f.mork = f.lys = new Path2D(); /* ingen sprekker bak knappene */ } const T = S.T; T.maal = null; x.setTransform(d, 0, 0, d, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, W, Hs);
    S._himmel(x, W, Hs, this.app.ro ? 7 : S.t, F, { ...S.V, cx: V.cx + 3 * H, cy: 0 }, s); const rg = x.createLinearGradient(0, .3, 0, -6.4); rg.addColorStop(0, `rgb(${F.stein})`); rg.addColorStop(.35, `rgb(${F.dyp})`); rg.addColorStop(1, `rgb(${F.dyp})`); S._rg = rg; S._bak(x, sk, s, this.b, F, S.t); S._klippe(x, sk, s, this.b, F); T.maal = hytte; S._hjem(x, sk, s * u, this.app.ro ? 0 : S.t, F);
  }
  // Han står i kroken. Ryker den, faller han i snøen, reiser seg og ser seg om
  han(x, V, w, dt, bruk) {
    const k = V.k, s = k * H, sk = (a, b) => [V.w / 2 + (a - V.cx) * k, V.h / 2 - (b - V.cy) * k], yG = this.yG ?? -.09, ro = this.app.ro; if (this.w !== w) { this.nullstill(); this.w = w; const t = w.ting.find(t => t.merke === 'krok'); if (t) this.feste = { t, l: this._lok(t, FOT) }; }
    if (!ro) this.S._sno(x, V.w, V.h, this.t + 7, { cx: V.cx, cy: 0 }); let f = this.feste, q = null; if (f && !w.ting.includes(f.t)) { const p = f.p || FOT, n = w.ting.filter(t => t.type === 'del' && t.flate).map(t => [this._avst(w, t, p), t]).sort((a, b) => a[0] - b[0])[0]; f = this.feste = n && n[0] < .04 ? { t: n[1], l: this._lok(n[1], p), p, brast: true, tid: this.t } : null; this._gulv(w, yG); }
    if (f) { const c = Math.cos(f.t.a), v = Math.sin(f.t.a); q = { x: f.t.x + f.l[0] * c - f.l[1] * v, y: f.t.y + f.l[0] * v + f.l[1] * c, a: klem(f.t.a, -.5, .5) }; const vy = f.p ? (q.y - f.p[1]) / Math.max(dt, .004) : 0; f.p = [q.x, q.y]; if (vy < -.45 || q.y < yG + .02 || (f.brast && (Math.abs(f.t.a) > .32 || this.t - f.tid > .3))) { this.fall = { x: q.x, y: q.y, vx: f.brast ? -.14 : 0, vy: Math.max(vy, -2.5), a: q.a, t: this.t, nede: 0 }; this.feste = f = null; } } else if (!this.fall) this.fall = { x: FOT[0], y: FOT[1], vx: 0, vy: 0, a: 0, t: this.t, nede: 0 };
    let luft = 0, redd = false, dir = 1, gaar = 0, gang = 0, jubel = false; if (!f) { const p = this.fall; if (!p.nede) { p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += 5 * dt; luft = 1; redd = true; if (p.y <= yG) { p.y = yG; p.nede = this.t; for (let i = 0; i < 26; i++) this.S._gnist(p.x + (Math.random() - .5) * .06, yG + .01, 2, [236, 245, 252]); this.app.lyd?.fyr?.('sno', { niva: .4, rate: .55, pan: 0 }); } } const u = p.nede ? this.t - p.nede : 0; q = { x: p.x, y: p.y, a: p.nede ? (u < .9 ? 1.45 : 1.45 * (1 - klem((u - .9) / .35, 0, 1))) : p.a }; if (p.nede && u > 2.1) { const g = klem((u - 2.1) / 2.4, 0, 1); q.x = p.x - .16 * g; gaar = g < 1 ? 1 : 0; gang = g * 1.6; dir = g < 1 ? -1 : 1; } }
    const [X, Y] = sk(q.x, q.y), st = f ? .92 : 1, naer = f ? klem((bruk - .55) / .3, 0, 1) : 0; if (naer > .5 || f?.brast) redd = true; if (f && !redd && this.t > this.vink) { if (this.t > this.vink + 1.5) this.vink = this.t + 5 + 3 * Math.random(); jubel = true; }
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .22; x.drawImage(this.S._glod([255, 186, 110]), X - 1.3 * s, Y - .6 * s - 1.3 * s, 2.6 * s, 2.6 * s); x.restore(); x.save(); x.translate(X + (naer && !ro ? Math.sin(this.t * 60) * .012 * s * naer : 0), Y); x.rotate(-q.a); gubbe(x, 0, 0, s * st, { gang, gaar, luft, redd, glad: jubel, lue: this.lue, t: this.t, dir, ser: Math.sin(this.t * .8) * .12 }); x.restore();
    this.S.glimt = this.S.glimt.filter(g => (g.a += dt / g.liv) < 1); this.S._gnister(x, sk, s);
  }
  // Når kroken har røket, er bakken hard, så bitene og loddet blir liggende. Før det kan loddet dras ned i den
  _gulv(w, yG) { if (w.forsidegulv || !w.add) return; w.forsidegulv = 1; let y = yG; for (const t of w.ting) if (t.type === 'lodd') for (const R of this._flater(t)) for (const q of R) y = Math.min(y, q[1] - .002); const g = w.add({ type: 'fast', flate: [[[-3, y - .2], [3, y - .2], [3, y], [-3, y]]], mu: .9 }); if (g) { g.gjemt = 1; g.laast = 1; } }
  _lok(t, p) { const c = Math.cos(t.a), s = Math.sin(t.a), a = p[0] - t.x, b = p[1] - t.y; return [a * c + b * s, b * c - a * s]; }
  // (når det spoles tilbake, er tingene bare tall, så dette regnes her)
  _flater(t) { const c = Math.cos(t.a), s = Math.sin(t.a); return t.flate.map(R => R.map(([a, b]) => [t.x + a * c - b * s, t.y + a * s + b * c])); }
  // Slik delen ser ut nå: flyttet som når den vises, og bøyd med den samme overdrivelsen
  _synlig(t) { const f = t.fem, u = t.u, g = t.ganger || 0, o = t.vis, a = t.a + (o?.a || 0), c = Math.cos(a), s = Math.sin(a), X = t.x + (o?.x || 0), Y = t.y + (o?.y || 0), ut = (p, q) => [X + p * c - q * s, Y + p * s + q * c]; if (!f?.edges || !u) return t.flate.map(R => R.map(([p, q]) => ut(p, q))); return rand(f).map(R => R.map(n => ut(f.x[n] + u[2 * n] * g, f.y[n] + u[2 * n + 1] * g))); }
  _avst(w, t, p) { let m = 1e9; for (const R of this._flater(t)) for (const q of R) m = Math.min(m, Math.hypot(q[0] - p[0], q[1] - p[1])); return m; }
}
