// «Heng den, snu den.» En kjetting kan bare dra. Snur du formen opp ned, kan den samme formen bare trykke, og da er den en perfekt bue i stein.
// Antoni Gaudí hengte opp kjettinger med små sekker på og så på dem i et speil. Her er taket øverst, speilet i midten og buen nederst.
// Alt er i meter og kilo. Speilet ligger i y = 0, taket i y = TAK, og buen står på y = −TAK.
import { World, loddform } from './world.js';
import * as G from './geom.js';

const N = 72, klem = (v, a, b) => Math.max(a, Math.min(b, v)); export const TAK = 5.1, BREDDE = 12, DYBDE = .15, VEKTER = [200, 500, 1000];

// Formen til en kjetting med lengde L og lam kilo per meter mellom p og q, med lodd i [[s, kg] …] (s er lengden langs kjettingen).
// Leddene er rette, så svaret er nøyaktig for en kjetting med n ledd. H, V: kreftene i p delt på g. Newtons metode i to ukjente.
export function kjetting(p, q, L, lam, lodd = [], n = N, for_ = null) {
  if (q[0] < p[0]) { const r = kjetting([-p[0], p[1]], [-q[0], q[1]], L, lam, lodd, n); return { ...r, H: -r.H, pkt: r.pkt.map(v => [-v[0], v[1]]) }; } const ds = L / n, X = Math.max(1e-6 * L, q[0] - p[0]), Y = q[1] - p[1], P = new Float64Array(n + 1); for (const [s, kg] of lodd) P[Math.round(klem(s / L, 0, 1) * n)] += kg; const M = lam * L + P.reduce((a, b) => a + b, 0);
  // Første gjetning: er den nesten stram, bestemmer slakken hvor hardt den drar. Ellers holder det å treffe omtrent
  const D = Math.hypot(X, Y), slakk = Math.max(1e-7, L / D - 1), Tn = slakk < .2 ? M / Math.sqrt(24 * slakk) : 0; let H = for_?.H > 0 ? for_.H : Tn ? Tn * X / D : M * .28, V = for_ ? for_.V : Tn ? M / 2 - Tn * Y / D : M / 2 - M * .3 * Y / L; const feil = (H, V) => { let x = 0, y = 0, a = 0, b = 0, c = 0, d = 0, v = V; for (let i = 0; i < n; i++) { v -= P[i] + lam * ds / 2; const T = Math.hypot(H, v), T3 = T ** 3 / ds; x += H / T * ds; y -= v / T * ds; a += v * v / T3; b -= H * v / T3; c += H * v / T3; d -= H * H / T3; v -= lam * ds / 2; } return { x: x - X, y: y - Y, a, b, c, d }; };
  let e = feil(H, V), r = Math.hypot(e.x, e.y); for (let k = 0; k < 120 && r > 1e-9 * L; k++) { const D = e.a * e.d - e.b * e.c; if (!(Math.abs(D) > 1e-30)) break; const dH = -(e.d * e.x - e.b * e.y) / D, dV = -(e.a * e.y - e.c * e.x) / D; let f = 1, ok = false; for (let j = 0; j < 30; j++, f /= 2) { const h = Math.max(H * .2, H + f * dH), v = V + f * dV, u = feil(h, v), z = Math.hypot(u.x, u.y); if (z < r) { H = h; V = v; e = u; r = z; ok = true; break; } } if (!ok) break; }
  const pkt = [[p[0], p[1]]]; let x = p[0], y = p[1], v = V; for (let i = 0; i < n; i++) { v -= P[i] + lam * ds / 2; const T = Math.hypot(H, v); x += H / T * ds; y -= v / T * ds; pkt.push([x, y]); v -= lam * ds / 2; } return { pkt, H, V, r: r / L };
}
// En strek med jevn tykkelse langs punktene, som én ring
export function band(p, h) { const v = [], u = []; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * h / 2, ny = (b[0] - a[0]) / l * h / 2; v.push([p[i][0] + nx, p[i][1] + ny]); u.push([p[i][0] - nx, p[i][1] - ny]); } return [...u, ...v.reverse()]; }
// Samme strek, men med spisse føtter. Da går trykket midt gjennom steinen, som i en ekte leddbue
const SPISS = .34; function leddBand(p, h, A, B) { const n = p.length, K = band(p, h), tupp = (e, d) => [e[0] - d[0] * h * SPISS, e[1] - d[1] * h * SPISS]; return [...K.slice(0, n), tupp(p[n - 1], B), ...K.slice(n), tupp(p[0], A)]; }
export const storrelse = kg => .2 * Math.cbrt(kg / 200);

export class Heng {
  constructor({ mat = 'betong', ro = false } = {}) { Object.assign(this, { mat, ro, a: -3.6, b: 3.6, L: 12.2, h: .16, lodd: [], drar: null, over: null, flipp: 0, t: 0, utgave: 0, rho: 2400 }); this._sol = null; this.regn(); this.p = this.mal.map(q => [...q]); this.v = this.p.map(() => [0, 0]); }
  get spenn() { return this.b - this.a; } get lam() { return this.rho * DYBDE * this.h; } // like mange kilo per meter som buen
  minL() { return this.spenn * 1.07; }
  // Den lengste kjettingen som ikke når ned i speilet, med loddene som henger der nå
  maksL() { const id = [this.a, this.b, this.h, this.rho, ...this.lodd.flatMap(o => [o.u, o.kg])].join(); if (this._ml?.id === id) return this._ml.L; let a = this.minL(), b = this.spenn * 1.95; const ok = L => { const S = kjetting([this.a, TAK], [this.b, TAK], L, this.lam, this.lodd.map(o => [o.u * L, o.kg])); return S.r < 1e-4 && Math.min(...S.pkt.map(p => p[1])) > .425; }; if (ok(b)) a = b; else for (let k = 0; k < 14; k++) { const m = (a + b) / 2; ok(m) ? a = m : b = m; } this._ml = { id, L: Math.max(a, this.minL() * 1.02) }; return this._ml.L; }
  // Formen den søker mot. Drar du i den, er det to kjettinger: én på hver side av hånda
  regn() {
    this.L = Math.max(this.L, this.minL()); const { a, b, lam } = this, L0 = this.L, ld = () => this.lodd.map(o => [o.u * this.L, o.kg]); let S;
    for (let k = 0; k < 60; k++) { S = kjetting([a, TAK], [b, TAK], this.L, lam, ld(), N, this._sol); if (S.r > 1e-6) S = kjetting([a, TAK], [b, TAK], this.L, lam, ld()); if (Math.min(...S.pkt.map(p => p[1])) > .42 || this.L <= this.minL() * 1.001) break; this.L = Math.max(this.minL(), this.L * .985); } this.kortet = this.lodd.length > 0 && (this.kortet || this.L < L0 - 1e-6); this._sol = S; this.S = S; this.mal = S.pkt; this.utgave++;
    const d = this.drar; if (d?.i !== undefined && d.til) { const La = this.L * d.i / N, Lb = this.L - La; let [x, y] = d.til; y = klem(y, .3, TAK - .1); const inne = (x, y) => Math.max(Math.hypot(x - a, y - TAK) / La, Math.hypot(x - b, y - TAK) / Lb) <= .9985; if (!inne(x, y)) { /* gå fra der det henger av seg selv, og så langt mot hånda som kjettingen rekker */ const [u, v] = S.pkt[d.i]; let f = 0, g = 1; for (let k = 0; k < 30; k++) { const m = (f + g) / 2; inne(u + (x - u) * m, v + (y - v) * m) ? f = m : g = m; } x = u + (x - u) * f; y = v + (y - v) * f; } for (const [ax, l] of [[a, La], [b, Lb]]) if (Math.abs(x - ax) < .06 * l) x = ax + (x < ax ? -.06 : .06) * l; const m = [x, y], s = d.i / N, A = this.lodd.filter(o => o.u < s - 1e-9).map(o => [o.u * this.L, o.kg]), B = this.lodd.filter(o => o.u > s + 1e-9).map(o => [(o.u - s) * this.L, o.kg]), P = kjetting([a, TAK], m, La, lam, A, d.i), Q = kjetting(m, [b, TAK], Lb, lam, B, N - d.i); if (P.r < .003 && Q.r < .003) this.dratt = this.mal = [...P.pkt.slice(0, -1), ...Q.pkt]; else if (this.dratt) this.mal = this.dratt; } else this.dratt = null;
  }
  // Fjærer mot formen, med litt bølge langs kjettingen. Gir true så lenge noe beveger seg
  steg(dt) {
    this.t += dt; const { p, v, mal } = this, h = Math.min(dt, 1 / 30) / 4, k = this.drar ? 900 : 210, d = Math.exp(-(this.drar ? 34 : 4.6) * h); let E = 0; if (this.ro) { for (let i = 0; i < p.length; i++) { p[i][0] = mal[i][0]; p[i][1] = mal[i][1]; } return false; }
    for (let q = 0; q < 4; q++) for (let c = 0; c < 2; c++) { for (let i = 1; i < N; i++) { const lap = p[i - 1][c] + p[i + 1][c] - 2 * p[i][c] - (mal[i - 1][c] + mal[i + 1][c] - 2 * mal[i][c]); v[i][c] = (v[i][c] + ((mal[i][c] - p[i][c]) * k + lap * 2600) * h) * d; } for (let i = 1; i < N; i++) p[i][c] += v[i][c] * h; } p[0] = [...mal[0]]; p[N] = [...mal[N]];
    for (let i = 1; i < N; i++) E = Math.max(E, Math.abs(v[i][0]) + Math.abs(v[i][1]), 5 * Math.hypot(p[i][0] - mal[i][0], p[i][1] - mal[i][1])); if (E < .004) { for (let i = 0; i <= N; i++) { p[i][0] = mal[i][0]; p[i][1] = mal[i][1]; } return false; } return true;
  }
  node(u) { return this.p[Math.round(u * N)]; }

  // ---------- hånda ----------
  // Hva ligger under (x, y)? r: hvor langt unna som godtas, i meter
  treff(x, y, r) {
    for (const e of ['a', 'b']) if (Math.hypot(x - this[e], y - TAK) < r * 1.5) return { feste: e }; let b = null, bd = Infinity; for (const o of this.lodd) { const n = this.node(o.u), s = storrelse(o.kg), d = Math.hypot(x - n[0], y - (n[1] - .28 - s)); if (d < Math.max(s * 1.25, r) && d < bd) { bd = d; b = { lodd: o, i: Math.round(o.u * N) }; } } if (b) return b;
    for (let i = 2; i < N - 1; i++) { const d = Math.hypot(x - this.p[i][0], y - this.p[i][1]); if (d < r && d < bd) { bd = d; b = { i }; } } return b;
  }
  ned(x, y, r) { const t = this.treff(x, y, r); if (!t || this.flipp) return false; this.drar = { ...t, x0: x, y0: y, r, dx: t.i !== undefined ? this.p[t.i][0] - x : 0, dy: t.i !== undefined ? this.p[t.i][1] - y : 0 }; return true; }
  flytt(x, y) {
    const d = this.drar; if (!d) return; if (!d.flyttet && Math.hypot(x - d.x0, y - d.y0) < d.r * .35) return; d.flyttet = true; if (d.feste) { this[d.feste] = d.feste === 'a' ? klem(x, -5.2, this.b - 2.4) : klem(x, this.a + 2.4, 5.2); this.regn(); } else { d.til = [x + d.dx, y + d.dy]; this.regn(); }
  }
  // Gir hva som skjedde: 'ny', 'tyngre', 'borte', 'slapp' eller null
  opp(av) {
    const d = this.drar; this.drar = null; if (!d) return null; let ut = d.flyttet ? 'slapp' : null; if (!d.flyttet && !av && d.i !== undefined) { if (d.lodd) { const k = VEKTER.indexOf(d.lodd.kg); if (k < VEKTER.length - 1) { d.lodd.kg = VEKTER[k + 1]; ut = 'tyngre'; } else { this.lodd = this.lodd.filter(o => o !== d.lodd); ut = 'borte'; } } else ut = this.heng(d.i / N) ? 'ny' : null; } this.regn(); return ut;
  }
  heng(u, kg = VEKTER[0]) { u = Math.round(klem(u, .14, .86) * N) / N; if (this.lodd.length >= 5 || this.lodd.some(o => Math.abs(o.u - u) < .075)) return false; this.lodd.push({ u, kg }); this.regn(); return true; }

  // ---------- buen ----------
  // Midtlinja til buen i den nye scenen, der gulvet er y = 0. rund: en halv ellipse med samme spenn og høyde
  linje(rund) { const y0 = this.h * 1.6, L = this.mal.map(q => [q[0], TAK - q[1] + y0]); if (!rund) return L; const f = Math.max(...L.map(p => p[1])) - y0, c = (this.a + this.b) / 2, r = this.spenn / 2; const P = []; for (let i = 0; i <= 720; i++) { const t = Math.PI * (1 - i / 720); P.push([c + r * Math.cos(t), y0 + f * Math.sin(t)]); } const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const ut = []; let k = 0; for (let i = 0; i <= N; i++) { const s = S[720] * i / N; while (k < 719 && S[k + 1] < s) k++; const e = klem((s - S[k]) / (S[k + 1] - S[k]), 0, 1); ut.push([P[k][0] + (P[k + 1][0] - P[k][0]) * e, P[k][1] + (P[k + 1][1] - P[k][1]) * e]); } return ut; }
  bygg({ rund = false } = {}) {
    const w = new World({ bredde: BREDDE, t: DYBDE, mat: this.mat, vist: .1 }), P = this.linje(rund), h = this.h, B = BREDDE, en = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; }, { H, V } = this.S, M = this.lam * this.L + this.lodd.reduce((s, o) => s + o.kg, 0); // retningen trykket kommer i, i hver fot
    const inn0 = rund ? en(P[1][0] - P[0][0], P[1][1] - P[0][1]) : en(H, V), inn1 = rund ? en(P[N - 1][0] - P[N][0], P[N - 1][1] - P[N][1]) : en(-H, M - V); w.add({ type: 'fast', flate: [[[-B * 1.6, -B * .06], [B * 1.6, -B * .06], [B * 1.6, 0], [-B * 1.6, 0]]] }).laast = 1;
    for (const [e, [tx, ty], s] of [[P[0], inn0, -1], [P[N], inn1, 1]]) { const n = [-ty * .95 * h * -s, tx * .95 * h * -s], inn = [e[0] - n[0] - tx * h * SPISS, e[1] - n[1] - ty * h * SPISS], ute = [e[0] + n[0] - tx * h * SPISS, e[1] + n[1] - ty * h * SPISS], topp = Math.max(.02, ute[1]), bunn = Math.max(.02, inn[1]); /* vederlaget: flata står på tvers av buen */ w.add({ type: 'fast', flate: G.union([[[inn[0], bunn], [ute[0], topp], [ute[0] + s * h * .9, topp - h * .25], [ute[0] + s * h * .9, 0], [inn[0], 0]]], [], 1e-6)[0] }).laast = 1; }
    const d = w.add({ type: 'del', mat: this.mat, flate: [leddBand(P, h, inn0, inn1)] }); d.merke = 'buen'; const xs = this.mal.map(q => q[0]);
    for (const o of this.lodd) { const x = xs[Math.round(o.u * N)]; let i = 1; while (i < N && P[i][0] < x) i++; const e = klem((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1), 0, 1), y = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * e, r = storrelse(o.kg), lengst = Math.max(.25, y - 1.88 * r - .2), klar = q => { const Y = y - q - r; for (const p of P) if (p[1] < y - .1 && Math.hypot(Math.max(0, Math.abs(p[0] - x) - .9 * r), Math.max(0, Math.abs(p[1] - Y) - r)) < h * .5 + .07) return false; return true; }; let fall = Math.min(.7, lengst); while (!klar(fall) && fall < lengst) fall += .05; /* loddet skal henge fritt fra beina */ const y0 = y - fall - 1.88 * r; const l = w.add({ type: 'lodd', x, y: y0, kg: o.kg, str: r }); w.join({ type: 'tau', a: [x, y], b: [x, y0 + 1.88 * r] }); l.merke = 'last'; }
    return w;
  }
  ramme(P = this.linje()) { return [this.a - .9, -.35, this.b + .9, Math.max(...P.map(p => p[1])) + .7]; }

  // ---------- tegningen ----------
  // sk(x, y) → piksler, k: piksler per meter, T: temaets farger, farge: materialets farge, naa: sekunder
  tegn(x, sk, k, T, farge, lys) {
    const f = this.flipp, e = f * f * (3 - 2 * f), cs = Math.cos(Math.PI * e), snu = y => y * cs, sti = P => { x.beginPath(); P.forEach((p, i) => { const q = sk(p[0], p[1]); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); }, [vx, sy] = sk(-BREDDE, 0), [hx] = sk(BREDDE, 0), [mx] = sk((this.a + this.b) / 2, 0), dyp = TAK * k;
    // speilet: en blank kant og et svakt skjær nedover
    const g = x.createLinearGradient(0, sy, 0, sy + dyp); g.addColorStop(0, lys ? 'rgba(60,90,120,.13)' : 'rgba(170,205,240,.10)'); g.addColorStop(1, 'rgba(170,205,240,0)'); x.fillStyle = g; x.fillRect(vx, sy, hx - vx, dyp); const s = x.createLinearGradient(mx - 6.4 * k, 0, mx + 6.4 * k, 0); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(.5, lys ? 'rgba(60,80,100,.75)' : 'rgba(225,240,255,.85)'); s.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = s; x.fillRect(vx, sy - .75, hx - vx, 1.5);
    // buen i speilet
    const P = this.p.map(q => [q[0], -q[1]]), ring = band(P, this.h); sti(ring); x.closePath(); x.globalAlpha = .72 + .28 * f; x.fillStyle = farge + (lys ? 'd8' : '9c'); x.fill(); x.lineWidth = 1.2; x.strokeStyle = lys ? 'rgba(40,36,28,.8)' : '#f4efe4'; x.stroke();
    x.globalAlpha = .38 * (.5 + .5 * f); x.lineWidth = 1; x.strokeStyle = lys ? '#3a352b' : '#0d0c0a'; const st = Math.max(2, Math.round(.42 / (this.L / N))); x.beginPath(); for (let i = st; i < N; i += st) { const p = sk(...ring[i]), q = sk(...ring[2 * N + 1 - i]); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); } x.stroke(); x.globalAlpha = 1;
    const gulv = sk(0, -TAK)[1]; x.strokeStyle = T.dempet; x.globalAlpha = .5; x.lineWidth = 1; x.beginPath(); x.moveTo(sk(this.a - 1.3, 0)[0], gulv); x.lineTo(sk(this.b + 1.3, 0)[0], gulv); x.stroke(); x.globalAlpha = 1;
    for (const o of this.lodd) { const n = this.node(o.u); this._lodd(x, sk, k, n[0], -n[1], o.kg, T, .3 + .4 * f, true); }
    // kjettingen: ledd av messing, annethvert på høykant
    const Q = this.p.map(q => sk(q[0], snu(q[1]))), S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const tot = S[N], len = klem(.17 * k, 7, 15), ant = Math.max(8, Math.round(tot / len / 2) * 2), d = tot / ant; let j = 0; const pkt = s => { while (j < N - 1 && S[j + 1] < s) j++; const u = klem((s - S[j]) / (S[j + 1] - S[j] || 1), 0, 1); return [Q[j][0] + (Q[j + 1][0] - Q[j][0]) * u, Q[j][1] + (Q[j + 1][1] - Q[j][1]) * u, Math.atan2(Q[j + 1][1] - Q[j][1], Q[j + 1][0] - Q[j][0])]; };
    const B = klem(len * .34, 2.4, 5), lk = lys ? ['#6d4d12', '#b98722', '#f0cf7e'] : ['#5a3f10', '#c8952c', '#ffe3a0']; x.globalAlpha = 1 - f * .9; x.lineCap = 'round';
    for (const hel of [false, true]) { j = 0; for (let i = 0; i < ant; i++) { const [a, b, v] = pkt((i + .5) * d); if ((i % 2 === 0) !== hel) continue; x.save(); x.translate(a, b); x.rotate(v); if (hel) { x.lineWidth = Math.max(1.6, B * .62); x.strokeStyle = lk[0]; x.beginPath(); x.ellipse(0, 0, d * .66, B, 0, 0, 7); x.stroke(); x.lineWidth = Math.max(1, B * .36); x.strokeStyle = lk[1]; x.beginPath(); x.ellipse(0, 0, d * .66, B, 0, 0, 7); x.stroke(); x.lineWidth = .9; x.strokeStyle = lk[2]; x.beginPath(); x.ellipse(0, 0, d * .66, B, 0, 3.6, 5.5); x.stroke(); } else { x.lineWidth = Math.max(2, B * .85); x.strokeStyle = lk[0]; x.beginPath(); x.moveTo(-d * .52, 0); x.lineTo(d * .52, 0); x.stroke(); x.lineWidth = Math.max(1, B * .4); x.strokeStyle = lk[1]; x.beginPath(); x.moveTo(-d * .5, -B * .12); x.lineTo(d * .5, -B * .12); x.stroke(); } x.restore(); } }
    for (const o of this.lodd) { const n = this.node(o.u); this._lodd(x, sk, k, n[0], snu(n[1]), o.kg, T, 1 - f * .8, false, this.over?.lodd === o); }
    for (const q of ['a', 'b']) { const [u, v] = sk(this[q], snu(TAK)), r = klem(.13 * k, 7, 11), gr = x.createRadialGradient(u - r * .35, v - r * .4, r * .1, u, v, r); gr.addColorStop(0, '#fff0c2'); gr.addColorStop(.45, '#c8952c'); gr.addColorStop(1, '#5a3f10'); x.fillStyle = gr; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); if (this.over?.feste === q || this.drar?.feste === q) { x.strokeStyle = T.na; x.lineWidth = 2; x.beginPath(); x.arc(u, v, r + 5, 0, 7); x.stroke(); } }
    if (this.over && this.over.i !== undefined && !this.over.lodd && !this.drar && !f && this.lodd.length < 5) { const [u, v] = sk(...this.p[this.over.i]); x.strokeStyle = T.na; x.lineWidth = 2; x.beginPath(); x.arc(u, v, 9, 0, 7); x.stroke(); x.beginPath(); x.moveTo(u - 4, v); x.lineTo(u + 4, v); x.moveTo(u, v - 4); x.lineTo(u, v + 4); x.stroke(); } x.globalAlpha = 1; x.lineCap = 'butt';
  }
  _lodd(x, sk, k, wx, wy, kg, T, alfa, svak, valgt) {
    const r = storrelse(kg), a = sk(wx, wy), c = sk(wx, wy - .28 - r); x.globalAlpha = alfa; x.strokeStyle = svak ? T.dempet : '#b98722'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(c[0], c[1] - r * k * .9); x.stroke(); x.beginPath(); loddform(r).forEach((p, i) => { const u = c[0] + p[0] * k, v = c[1] - p[1] * k; i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.closePath(); const R = r * k, g = x.createLinearGradient(c[0] - R, 0, c[0] + R, 0); g.addColorStop(0, '#6d4d12'); g.addColorStop(.28, '#e3b451'); g.addColorStop(.42, '#ffe9b0'); g.addColorStop(.62, '#c8952c'); g.addColorStop(1, '#4e360c'); x.fillStyle = g; x.fill(); if (valgt) { x.strokeStyle = T.na; x.lineWidth = 2; x.stroke(); }
    if (R > 9) { x.fillStyle = 'rgba(40,26,4,.85)'; x.font = `700 ${Math.round(klem(R * .62, 10, 17))}px "Schibsted Grotesk", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(kg >= 1000 ? `${kg / 1000} t` : `${kg}`, c[0], c[1] + R * .4); x.textAlign = 'start'; x.textBaseline = 'alphabetic'; } x.globalAlpha = 1;
  }
}
