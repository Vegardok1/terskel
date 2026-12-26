// Tegn momentet: du tegner momentdiagrammet for hånd, og så blir diagrammet til bjelken. Den lages akkurat så høy hvert sted
// som momentet ditt sier at den må være (h = √(6 · M / (b · σ))). Er diagrammet riktig, er den like hardt brukt hele veien.
// Er det for lite et sted, ryker den der. Selve skjermbildet er i momentvis.js, og fasiten er regn() i egenbjelke.js.
import { World } from './world.js';
import * as G from './geom.js';
import { regn } from './egenbjelke.js';
import { MATERIALER } from './materials.js';
import { kraft, tall } from './tall.js';
import { terning } from './dalen.js';

const g = 9.81, klem = (v, a, b) => Math.max(a, Math.min(b, v));
export const MARGIN = 1.2, H0 = .36; // bjelken lages 20 % sterkere enn diagrammet sier. Der momentet er null, må den fortsatt tåle skjærkraften, så den blir aldri tynnere enn dette mot det tykkeste
const steg = (r, a, b, d) => +(a + Math.floor(r() * (Math.round((b - a) / d) + 1)) * d).toFixed(4);

// Oppgavene. lag(R) gir støtter og laster i samme form som «Din egen bjelke»
export const TYPER = {
  midt: { navn: 'Én last', nivaa: 1, lag: R => { const L = steg(R, .9, 1.5, .3), x = steg(R, .3, L - .3, .1); return { L, laster: [{ F: steg(R, 2, 6, .5) * 1e3, x }] }; } },
  jevn: { navn: 'Jevn last', nivaa: 1, lag: R => ({ L: steg(R, .9, 1.5, .3), laster: [], q: steg(R, 3, 8, 1) * 1e3 }) },
  to: { navn: 'To laster', nivaa: 2, lag: R => { const L = steg(R, 1.2, 1.5, .3), x = steg(R, .2, .5, .1); return { L, laster: [{ F: steg(R, 2, 5, 1) * 1e3, x }, { F: steg(R, 1, 4, 1) * 1e3, x: +(x + steg(R, .3, .6, .1)).toFixed(2) }] }; } },
  fast: { navn: 'Fast i veggen', nivaa: 2, lag: R => { const L = steg(R, .6, .9, .1), to = R() < .5; return { stotte: 'fast', L, laster: [{ F: steg(R, 1, 3, .5) * 1e3, x: L }, ...(to ? [{ F: steg(R, 1, 3, .5) * 1e3, x: +(L / 2).toFixed(2) }] : [])] }; } },
  utstikk: { navn: 'Utstikk', nivaa: 3, lag: R => { const L = 1.5, c = steg(R, .9, 1.1, .1); return { L, c, laster: [{ F: steg(R, 3, 6, 1) * 1e3, x: +(c / 2).toFixed(2) }, { F: steg(R, 1, 2, .5) * 1e3, x: L }] }; } },
  delvis: { navn: 'Last på en del', nivaa: 3, lag: R => { const L = 1.2, a = steg(R, .4, .6, .1), h = R() < .5; return { L, laster: [{ q: steg(R, 4, 8, 1) * 1e3, x: h ? L - a : 0, x2: h ? L : a }, { F: steg(R, 1, 3, 1) * 1e3, x: h ? .3 : L - .3 }] }; } },
};
const NIVAA = n => Object.keys(TYPER).filter(k => TYPER[k].nivaa === n);
export const dagnr = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
export function dagens(dag = dagnr()) { return [1, 2, 3].map(n => { const L = NIVAA(n); return [L[(dag + n) % L.length], dag * 31 + n * 977]; }); }
export const tilfeldig = (type = null) => { const L = Object.keys(TYPER); return [type || L[Math.floor(Math.random() * L.length)], 1 + Math.floor(Math.random() * 1e6)]; };

// o: støtter og laster. Tykkelsen velges så den ferdige bjelken blir passe høy
export function sett(o, slag = 'M') {
  o = { stotte: 'to', a: 0, c: o.L, q: 0, egen: false, mat: 'glass', ...o }; { const f = v => +v.toFixed(6); /* 1,2 − 0,3 er 0,8999999, og da havner lasten på feil side av sitt eget knekkpunkt */ o.L = f(o.L); o.a = f(o.a); o.c = f(o.c); o.laster = o.laster.map(l => ({ ...l, x: f(l.x), ...(l.x2 !== undefined && { x2: f(l.x2) }) })); } delete o.prof; delete o.holder; o.h = o.L / 9; o.b = .01; const M = Math.abs(regn(o).Mm), tykk = () => 6 * M * MARGIN / (MATERIALER[o.mat].ft * o.h ** 2); if (tykk() < o.L / 280) o.mat = 'is'; /* små laster: glass ville blitt tynnere enn papir */ o.b = klem(Math.ceil(tykk() * 1e3) / 1e3, o.L / 300, o.L / 6); const r = regn(o);
  const K = [...new Set([0, o.L, ...(r.fast ? [] : [o.a, o.c]), ...r.P.map(l => l.x), ...r.D.flatMap(l => [l.x, l.x2]), ...r.Y.map(l => l.x)].map(x => +x.toFixed(6)))].sort((a, b) => a - b), e = 1e-9 * o.L;
  const S = K.slice(1).map((x1, i) => { const x0 = K[i], q = r.alleQ.reduce((s, l) => s + (l.x <= x0 + e && l.x2 >= x1 - e ? l.q : 0), 0); return { x0, x1, q, a: r.M(x0, false), b: r.M(x1, true), c: q * (x1 - x0) ** 2 / 8 }; });
  if (slag === 'V') for (const s of S) { s.a = r.V(s.x0, false); s.b = r.V(s.x1, true); s.c = 0; } // skjærkraften: flat uten last, rett og skrå under jevn last, og et hopp ved hver kraft
  const topp = slag === 'V' ? Math.abs(r.Vm) : Math.abs(r.Mm), p = 10 ** Math.floor(Math.log10(topp)), maks = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20].map(v => v * p).find(v => v >= topp * 1.28), hopp = K.map((x, i) => i > 0 && i < K.length - 1 && (slag === 'V' ? !r.Y.some(l => Math.abs(l.x - x) < e) : r.Y.some(l => Math.abs(l.x - x) < e))); // hopp: her kan diagrammet gjøre et sprang
  return { o, r, K, S, topp, maks, hopp, slag, sann: slag === 'V' ? x => r.V(x) : x => r.M(x) };
}
export function oppgave(type, fro, slag = 'M') { const O = sett(TYPER[type].lag(terning(fro * 7717 + 13)), slag); return Object.assign(O, { type, fro, navn: TYPER[type].navn }); }

// ---------- det du tegner: ett stykke mellom hvert knekkpunkt, med verdi i hver ende og en bue på midten ----------
export const tomt = O => O.S.map(() => null);
export const verdi = (d, u) => (d.knekk ? (u < d.knekk[0] ? d.a + (d.knekk[1] - d.a) * u / d.knekk[0] : d.knekk[1] + (d.b - d.knekk[1]) * (u - d.knekk[0]) / (1 - d.knekk[0])) : d.a + (d.b - d.a) * u + d.c * 4 * u * (1 - u)); // knekk: [u, verdi], når noen tegner to rette streker der det skulle vært en bue
export function M(O, D, x) { const S = O.S; let i = S.findIndex(s => x <= s.x1); if (i < 0) i = S.length - 1; const d = D[i]; return d ? verdi(d, klem((x - S[i].x0) / (S[i].x1 - S[i].x0), 0, 1)) : 0; }
export const helt = D => D.every(Boolean);
// En frihåndsstrek blir til rene stykker. P: [[x, M] …]. Et stykke tas med når streken dekker det meste av det
export function tolk(O, D, P) {
  if (P.length < 2) return D; const ny = D.map(d => d && { ...d }), n = 121, L = O.o.L, Y = new Float64Array(n).fill(NaN); for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], [p, q] = a[0] <= b[0] ? [a, b] : [b, a]; for (let k = Math.max(0, Math.ceil(p[0] / L * (n - 1) - 1e-9)); k <= Math.min(n - 1, q[0] / L * (n - 1) + 1e-9); k++) { const x = k / (n - 1) * L; Y[k] = q[0] > p[0] ? p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]) : q[1]; } }
  const tatt = []; O.S.forEach((s, i) => { const l = s.x1 - s.x0, U = []; for (let k = 0; k < n; k++) { const x = k / (n - 1) * L; if (x >= s.x0 - 1e-9 && x <= s.x1 + 1e-9 && Y[k] === Y[k]) U.push([(x - s.x0) / l, Y[k]]); } if (O.slag === 'V') for (let k = U.length - 1; k >= 0; k--) if (U.length > 4 && (U[k][0] < .1 || U[k][0] > .9)) U.splice(k, 1); /* helt ut mot endene er streken på vei opp eller ned i hoppet */ const u0 = U[0]?.[0] ?? 1, u1 = U.at(-1)?.[0] ?? 0; if (U.length < 3 || u1 - u0 < .6) return; tatt.push(i);
    // minste kvadrater for a, b og c
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0]; for (const [u, y] of U) { const f = [1 - u, u, 4 * u * (1 - u)]; for (let j = 0; j < 3; j++) { B[j] += f[j] * y; for (let k = 0; k < 3; k++) A[j][k] += f[j] * f[k]; } } const los = m => { const Q = A.slice(0, m).map((r, j) => [...r.slice(0, m), B[j]]); for (let j = 0; j < m; j++) { const p = Q[j][j] || 1e-12; for (let k = j + 1; k < m; k++) { const f = Q[k][j] / p; for (let t = j; t <= m; t++) Q[k][t] -= f * Q[j][t]; } } const v = []; for (let j = m - 1; j >= 0; j--) { let s = Q[j][m]; for (let k = j + 1; k < m; k++) s -= Q[j][k] * v[k]; v[j] = s / (Q[j][j] || 1e-12); } return v; };
    if (O.slag === 'V') { const v = los(2), flat = Math.abs(v[1] - v[0]) < Math.max(.09 * O.maks, .16 * Math.abs(v[0] + v[1]) / 2), m = (v[0] + v[1]) / 2; ny[i] = flat ? { a: m, b: m, c: 0 } : { a: v[0], b: v[1], c: 0 }; return; } const tre = los(3), rett = Math.abs(tre[2]) < (s.q ? .016 * O.maks : Math.max(.035 * O.maks, .09 * Math.abs(tre[1] - tre[0]))), v = rett ? los(2) : tre; /* nesten rett var ment å være rett */ ny[i] = { a: v[0], b: v[1], c: rett ? 0 : v[2] };
    // var det to rette streker og ikke en bue? Da skal de stå slik, så den som gjorde feilen, får vite det
    const rms = d => Math.sqrt(U.reduce((s, [u, y]) => s + (verdi(d, u) - y) ** 2, 0) / U.length), e0 = rms(ny[i]); if (!rett && e0 > .012 * O.maks) { let b = null, be = e0 * .6; const linje = Q => { let n = 0, su = 0, sy = 0, uu = 0, uy = 0; for (const [u, y] of Q) { n++; su += u; sy += y; uu += u * u; uy += u * y; } const d = n * uu - su * su || 1e-12, k = (n * uy - su * sy) / d; return [(sy - k * su) / n, k]; }; for (let k = 4; k < U.length - 4; k++) { const [p, q] = linje(U.slice(0, k + 1)), [r, t] = linje(U.slice(k)), uk = Math.abs(q - t) < 1e-9 ? -1 : (r - p) / (q - t); if (uk < .12 || uk > .88) continue; const d = { a: p, b: r + t, c: 0, knekk: [uk, p + q * uk] }, e = rms(d); if (e < be) { be = e; b = d; } } if (b) ny[i] = b; }
    // endene: der streken begynte eller sluttet på null, er det null
    if (U[0][0] < .05 && Math.abs(U[0][1]) < .035 * O.maks) ny[i].a = 0; if (U.at(-1)[0] > .95 && Math.abs(U.at(-1)[1]) < .035 * O.maks) ny[i].b = 0; });
  if (!tatt.length) return D; const nn = v => (Math.abs(v) < .03 * O.maks ? 0 : v); // nesten null var ment å være null
  for (let i = 0; i < O.K.length; i++) { const v = ny[i - 1], h = ny[i]; if (v && h && !O.hopp[i]) { const vt = tatt.includes(i - 1), ht = tatt.includes(i), y = nn(vt === ht ? (v.b + h.a) / 2 : vt ? v.b : h.a); v.b = h.a = y; } else { if (v) v.b = nn(v.b); if (h) h.a = nn(h.a); } } return ny;
}
// Flytt et punkt. side: 'v' eller 'h' når det er et sprang der
export function flytt(O, D, i, y, side = null) { const ny = D.map(d => d && { ...d }), v = ny[i - 1], h = ny[i]; if (v && (!O.hopp[i] || side !== 'h')) v.b = y; if (h && (!O.hopp[i] || side !== 'v')) h.a = y; return ny; }

// ---------- bjelken ----------
export const hoyde = (O, m) => Math.sqrt(6 * Math.abs(m) * MARGIN / (O.o.b * MATERIALER[O.o.mat].ft));
// Profilen: [x, høyde] fra ende til ende, litt glattet, og flat over støttene
export function profil(O, D, n = 90) {
  const L = O.o.L, hm = hoyde(O, O.topp), h0 = H0 * hm, tak = L / 3.2, P = [], h = x => { const m = Math.abs(M(O, D, klem(x, 0, L))); return Math.sqrt(hoyde(O, m) ** 2 + h0 ** 2 * Math.max(0, 1 - m / O.topp) ** 2); }; /* myk overgang, for et hakk ville samlet kreftene */ for (let i = 0; i <= n; i++) { const x = i / n * L; let s = 0; for (const [d, v] of [[-.024, .15], [-.012, .2], [0, .3], [.012, .2], [.024, .15]]) s += v * h(x + d * L); P.push([x, klem(s, h0, tak)]); }
  if (!O.r.fast) for (const s of [O.o.a, O.o.c]) { const N = P.filter(p => Math.abs(p[0] - s) < .026 * L), h = Math.max(...N.map(p => p[1])); for (const p of N) p[1] = h; }
  O.K.forEach((x, i) => { if (!O.hopp[i]) return; const h = Math.max(...P.filter(p => Math.abs(p[0] - x) < .03 * L).map(p => p[1])); for (const p of P) { const d = Math.abs(p[0] - x) / L, u = klem((d - .045) / .13, 0, 1); p[1] = Math.max(p[1], h * (1 - u * u * (3 - 2 * u))); } }); /* der et ytre moment gjør et sprang, går høyden mykt over */ return P;
}
export const hVed = (P, x) => { const L = P.at(-1)[0], t = klem(x / L * (P.length - 1), 0, P.length - 1), i = Math.min(P.length - 2, Math.floor(t)); return P[i][1] + (P[i + 1][1] - P[i][1]) * (t - i); };

export function bord(O, P = null) {
  const { o, r } = O, L = o.L, u = L * 1.25, y = .62 * u, X = x => x - L / 2, r0 = .02 * L, sok = .075 * L, e = .035 * L, hm = hoyde(O, O.topp); P ||= [[0, H0 * hm], [L, H0 * hm]]; const Fm = Math.max(...r.P.map(l => l.F), 1);
  const w = new World({ bredde: L * 1.5, t: o.b, mat: o.mat, g, uvekt: 1 }), under = P.map(([x, h]) => [X(x), y - h]), venstre = r.fast ? -.05 * L : -e, flate = [[X(venstre), y], [X(venstre), y - P[0][1]], ...under, [X(L + e), y - P.at(-1)[1]], [X(L + e), y]];
  const b = w.add({ type: 'del', flate: [flate], mat: o.mat, treg: Math.max(1, 1.5 * (r.S / g + r.Y.reduce((s, l) => s + Math.abs(l.M), 0) / L / g * 4) / (L * hm * o.b * r.m.rho)) });
  if (r.fast) { const v = w.add({ type: 'fast', flate: G.rect(X(0) - .075 * L, y - .5 * hm, .15 * L, 3.4 * hm) }); w.join({ type: 'feste', x: X(0), y: y - hVed(P, 0) / 2, ting: [b, v] }); }
  else for (const [i, x] of [o.a, o.c].entries()) { const n = y - hVed(P, x); w.add({ type: 'fast', flate: G.circle(X(x), n - r0, r0, 40), mu: i ? 0 : .8 }); w.add({ type: 'fast', flate: G.rect(X(x), n - 2 * r0 - sok / 2, .075 * L, sok) }); }
  for (const l of r.P) w.add({ type: 'lodd', x: X(l.x), y, kg: l.F / g, str: .052 * L * Math.max(.62, Math.cbrt(l.F / Fm)) });
  for (const l of r.alleQ) { const n = Math.max(4, Math.round(13 * (l.x2 - l.x) / L)), d = (l.x2 - l.x) / n; for (let i = 0; i < n; i++) w.add({ type: 'lodd', x: X(l.x + (i + .5) * d), y, kg: l.q * d / g, str: d * .4 }); }
  if (r.Y.length) b.vri = r.Y.map(l => ({ x: X(l.x) - b.x, y: y - .5 * hVed(P, l.x) - b.y, M: l.M, w: hm * .45 })); for (const t of w.ting) t.laast = 1; return { w, y, X, del: b, hm, under: y - hm - 2 * r0 - sok, stotter: r.fast ? [] : [['A', o.a], ['B', o.c]].map(([n, x]) => [n, X(x), y - hVed(P, x) - 2 * r0 - sok / 2]) };
}
// Lasten legges rolig på: tyngden i verdenen vokser, og momentene med den. f = 1 er lasten i oppgaven
export function last(w, del, f, pl) { w.g = g * f; w.pw.setGravity(pl.Vec2(0, -w.g * w.S)); for (const t of w.ting) if (t.dyn) t.pb.setAwake(true); if (del?.vri) for (const v of del.vri) { v.M0 ??= v.M; v.M = v.M0 * f / Math.min(1, Math.max(.02, w.tid / .5)); } }

// ---------- dommen ----------
export function dom(O, D) {
  if (O.slag === 'V') { const B = skrastag(O, D), v = B.reduce((a, q) => (q.taaler < a.taaler ? q : a)), k = 240, L = O.o.L; let feil = 0, sum = 0; for (let i = 0; i < k; i++) { const x = (i + .5) / k * L; feil += Math.abs(M(O, D, x) - O.r.V(x)); sum += Math.abs(O.r.V(x)); } const e = feil / (sum || 1); return { e, form: Math.round(100 * klem(1 - (e - .03) / .72, 0, 1)), verst: { x: v.x, q: v.taaler, d: v.v, s: v.s, feil: v.feil }, taaler: v.taaler }; }
  const P = profil(O, D), W = O.o.b * MATERIALER[O.o.mat].ft / 6; // hva den ferdige bjelken tåler hvert sted
  const n = 240, L = O.o.L; let feil = 0, sum = 0, verst = { q: 1e9, x: 0 }; for (let i = 0; i <= n; i++) { const x = i / n * L, s = O.r.M(x), d = M(O, D, x); feil += Math.abs(d - s); sum += Math.abs(s); if (Math.abs(s) > .1 * O.topp) { const q = W * hVed(P, x) ** 2 / Math.abs(s); if (q < verst.q) verst = { q, x, d, s }; } }
  const e = feil / (sum || 1), form = Math.round(100 * klem(1 - (e - .03) / .72, 0, 1)); return { e, form, verst, taaler: verst.q };
}
const rent = s => s.replace(/(,\d*?)0+(?=\D|$)/, '$1').replace(/,(?=\D|$)/, ''), n = v => rent(tall(v, 3)), kNm = (O, m) => { const u = O.slag === 'V' ? 'N' : 'Nm'; return O.maks >= 1e3 ? `${n(m / 1e3)}\u00a0k${u}` : `${n(m)}\u00a0${u}`; };
// Momentet i x regnet fra den enden der det er færrest ledd. Krefter opp gir pluss, krefter ned gir minus, fra begge sider
export function snitt(O, x) {
  if (O.slag === 'V') return snittV(O, x);
  const { r, o } = O, e = 1e-9 * o.L, lag = venstre => { const L = [], inn = v => (venstre ? v < x - e : v > x + e), arm = v => Math.abs(x - v); if (r.fast) { if (venstre) return null; } else for (const [k, v] of [[r.A, o.a], [r.B, o.c]]) if (inn(v)) L.push([Math.sign(k), Math.abs(k), arm(v)]); for (const l of r.P) if (inn(l.x)) L.push([-1, l.F, arm(l.x)]); for (const l of r.alleQ) { const a = venstre ? l.x : Math.max(l.x, x), b = venstre ? Math.min(l.x2, x) : l.x2; if (b - a > e) L.push([-1, l.q * (b - a), arm((a + b) / 2), 1]); } if (r.Y.some(l => inn(l.x))) return null; return { venstre, L }; }, V = [lag(true), lag(false)].filter(q => q?.L.length).sort((a, b) => a.L.length - b.L.length)[0]; if (!V) return null; const M = V.L.reduce((s, [f, F, d]) => s + f * F * d, 0);
  return { M, tekst: `Regn fra ${V.venstre ? 'venstre' : 'høyre'}: ${V.L.map(([f, F, d], i) => `${f < 0 ? '−' : i ? '+' : ''}${i || f < 0 ? '\u00a0' : ''}${rent(kraft(F))}\u00a0·\u00a0${n(d)}\u00a0m`).join(' ')} = ${kNm(O, M)}.` };
}
// Skjærkraften rett til høyre for x: alt som virker opp til venstre for snittet, minus alt som virker ned
function snittV(O, x) { const { r, o } = O, e = 1e-9 * o.L, L = []; if (r.fast) L.push([1, r.A]); else for (const [k, v] of [[r.A, o.a], [r.B, o.c]]) if (v <= x + e) L.push([Math.sign(k), Math.abs(k), v]); for (const l of r.P) if (l.x <= x + e) L.push([-1, l.F, l.x]); for (const l of r.alleQ) { const b = Math.min(l.x2, x); if (b - l.x > e) L.push([-1, l.q * (b - l.x), l.x]); } L.sort((a, b) => (a[2] || 0) - (b[2] || 0)); if (!L.length) return null; const V = L.reduce((s, [f, F]) => s + f * F, 0); return { M: V, tekst: L.length > 1 || r.fast ? `Regn fra venstre: ${L.map(([f, F], i) => `${f < 0 ? '−' : i ? '+' : ''}${i || f < 0 ? '\u00a0' : ''}${rent(kraft(F))}`).join(' ')} = ${kNm(O, V)}.` : `Til venstre er det bare støttekraften ${kNm(O, V)}.` }; }
// Hva som er feil, sagt slik en god øvingslærer ville sagt det. Det viktigste først, høyst tre
export function rad(O, D) {
  if (O.slag === 'V') return radV(O, D);
  const { S, K, r, o, topp } = O, ut = [], T = .12 * topp, sted = x => `${String(+x.toFixed(2)).replace('.', ',')} m`; const st = (i, s = S[i]) => (S.length === 1 ? 'Hele veien' : `Mellom ${sted(s.x0)} og ${sted(s.x1)}`);
  for (const q of snudd(O, D)) ut.push([10 + q.andel, `${q.x0 < .02 * o.L && q.x1 > .98 * o.L ? 'Hele veien' : `Mellom ${sted(q.x0)} og ${sted(q.x1)}`} er fortegnet snudd. Der er det ${q.m > 0 ? 'undersiden' : 'oversiden'} som strekkes.`]);
  S.forEach((s, i) => { const d = D[i]; if (!d) return; if (!s.q && (d.knekk || Math.abs(d.c) > .09 * topp)) ut.push([6, `${st(i)} står det ingen last. Da er diagrammet en rett strek.`]); else if (s.q && s.c > .04 * topp && (d.knekk || d.c < .35 * s.c)) ut.push([9.5, `${st(i)} ligger det jevn last. Da er diagrammet en bue, ikke ${d.knekk ? 'to rette streker' : 'en rett strek'}.`]); });
  if (Math.abs(D[0]?.a || 0) > T && Math.abs(S[0].a) < 1e-6 * topp) ut.push([8, r.fast ? '' : 'I venstre ende er det ingenting som holder igjen mot dreining, så momentet er null der.']); const z = D.at(-1), e = S.at(-1); if (Math.abs(z?.b || 0) > T && Math.abs(e.b) < 1e-6 * topp) ut.push([8, 'I høyre ende er det ingenting som holder igjen mot dreining, så momentet er null der.']);
  K.forEach((x, i) => { const s = i ? S[i - 1].b : S[0].a, d = i ? D[i - 1]?.b : D[0]?.a; if (d === undefined || Math.abs(s) < .1 * topp || s * d < 0) return; const f = d / s; if (f < .86 || f > 1.16) { const q = snitt(O, x), hvor = r.fast && i === 0 ? 'I veggen' : !r.fast && Math.abs(x - o.a) < 1e-9 ? 'Over støtte A' : !r.fast && Math.abs(x - o.c) < 1e-9 ? 'Over støtte B' : r.P.some(l => Math.abs(l.x - x) < 1e-9) ? `Under lasten på ${rent(kraft(r.P.find(l => Math.abs(l.x - x) < 1e-9).F))}` : `${sted(x)} fra venstre`; ut.push([7 * Math.abs(Math.log(Math.max(.05, Math.abs(f)))) + 1, `${hvor} er momentet ${kNm(O, s)}, og du tegnet ${kNm(O, d)}. ${q ? q.tekst : ''}`.trim()]); } }); return [...new Set(ut.filter(q => q[1]).sort((a, b) => b[0] - a[0]).map(q => q[1]))].slice(0, 2);
}
// Strekningene der fortegnet er snudd, og hvor stor del av diagrammet de er
export function snudd(O, D) { const L = O.o.L, n = 200, ut = []; let naa = null, sum = 0; for (let i = 0; i <= n; i++) { const x = klem(i / n * L, 1e-6 * L, L * (1 - 1e-6)), s = O.sann(x), d = M(O, D, x), gal = s * d < 0 && Math.abs(s) > .05 * O.topp && Math.abs(d) > .04 * O.topp; sum += Math.abs(s); if (gal) { naa ||= { x0: x, m: 0, andel: 0 }; naa.x1 = x; naa.m += s; naa.andel += Math.abs(s); } else if (naa) { ut.push(naa); naa = null; } } if (naa) ut.push(naa); for (const q of ut) q.andel /= sum || 1; return ut.filter(q => q.andel > .02); }
function radV(O, D) {
  const { S, r, topp } = O, ut = [], sted = x => `${n(x)}\u00a0m`, st = s => (S.length === 1 ? 'Hele veien' : `Mellom ${sted(s.x0)} og ${sted(s.x1)}`);
  S.forEach((s, i) => { const d = D[i]; if (!d) return; const m = (s.a + s.b) / 2, k = (d.a + d.b) / 2, w = (s.x1 - s.x0) / O.o.L; if (Math.abs(m) > .1 * topp && k * m < 0 && Math.abs(k) > .06 * topp) ut.push([10 + w, `${st(s)} er fortegnet snudd. ${m > 0 ? 'Der er det mer opp enn ned til venstre for snittet, så skjærkraften er pluss.' : 'Der er det mer ned enn opp til venstre for snittet, så skjærkraften er minus.'}`]); else if (!s.q && Math.abs(d.b - d.a) > .1 * topp) ut.push([7 + w, `${st(s)} står det ingen last. Da er skjærkraften den samme hele veien, og streken er flat.`]); else if (s.q && Math.abs(s.b - s.a) > .12 * topp && Math.abs(d.b - d.a) < .35 * Math.abs(s.b - s.a)) ut.push([9 + w, `${st(s)} ligger det jevn last. Da synker skjærkraften jevnt, og streken er skrå.`]); else for (const [d_, s_, x] of s.q ? [[d.a, s.a, s.x0], [d.b, s.b, s.x1 - 1e-6 * O.o.L]] : [[k, m, s.x0]]) if (Math.abs(s_) > .08 * topp && (Math.abs(d_ / s_) < .86 || Math.abs(d_ / s_) > 1.16)) { const q = snittV(O, x); ut.push([4 * Math.abs(Math.log(Math.max(.05, Math.abs(d_ / s_)))) + w, `${s.q ? `${sted(x)} fra venstre` : st(s)} er skjærkraften ${kNm(O, s_)}, og du tegnet ${kNm(O, d_)}. ${q ? q.tekst : ''}`.trim()]); } }); return [...new Set(ut.sort((a, b) => b[0] - a[0]).map(q => q[1]))].slice(0, 2);
}

// ---------- skjærkraften blir til skråstag ----------
// Et fagverk med ledd: over- og undergurten tar momentet, og hvert skråstag tar skjærkraften i sitt felt, S = V / sin(vinkelen).
// Skråstaget lages så tykt som diagrammet ditt sier, og det heller den veien fortegnet sier. Da får det strekk når du har rett, og trykk når du har snudd det
const BV = 'akryl', TM = .03;
export function felt(O) { const L = O.o.L, Ms = Math.max(...O.K.map(x => Math.abs(O.r.M(klem(x, 1e-6, L * .9999)))), Math.abs(O.r.Mm)), hT = klem(Ms / Math.abs(O.topp) / 3, L / 6, L / 3.4), X = [0]; O.S.forEach(q => { const k = Math.max(1, Math.round((q.x1 - q.x0) / (hT * 1.05))); for (let i = 1; i <= k; i++) X.push(q.x0 + (q.x1 - q.x0) * i / k); }); const midt = X.slice(1).map((x, i) => (x + X[i]) / 2), sin = X.slice(1).map((x, i) => Math.sin(Math.atan2(hT, x - X[i]))), ft = MATERIALER[BV].ft, Vf = Math.max(...midt.map((x, i) => Math.abs(O.r.V(x)) / sin[i])), b = Vf * MARGIN / (TM * L * ft); return { hT, X, midt, sin, b, ft, Ms }; }
// Hvor tykt hvert skråstag blir av det du tegnet, og hvor stor del av lasten det da tåler
export function skrastag(O, D, F = felt(O)) { return F.midt.map((x, i) => { const v = M(O, D, x), t = Math.max(.0065 * O.o.L, Math.abs(v) * MARGIN / (F.sin[i] * F.b * F.ft)), s = O.r.V(x), feil = v * s < 0 && Math.abs(s) > .03 * O.topp, taaler = Math.abs(s) < 1e-6 * O.topp ? 99 : t * F.sin[i] * F.b * F.ft / Math.abs(s), l = Math.hypot(F.hT, F.X[i + 1] - F.X[i]), eul = Math.PI ** 2 * MATERIALER[BV].E * F.b * t ** 3 / 12 / l ** 2 * F.sin[i] / Math.max(1e-9, Math.abs(s)); return { x, v, t, s, feil, taaler: feil ? Math.min(taaler, eul) : taaler }; }); }
export function bordV(O, D = null) {
  const { o, r } = O, L = o.L, F = felt(O), { hT, b, ft } = F, Xl = F.X, X = x => x - L / 2, y1 = .86 * L, y0 = y1 - hT, eul = (N, l) => Math.cbrt(2 * N * 12 * l * l / (Math.PI ** 2 * MATERIALER[BV].E * b)) /* så tykk at den ikke knekker ut før to ganger lasten */, Vt = O.topp, dl = Math.max(...Xl.slice(1).map((x, i) => x - Xl[i])), tc = Math.max(.026 * L, F.Ms / hT * 1.7 / (b * ft), eul(F.Ms / hT, dl)), tv = Math.max(.028 * L, eul(Vt, hT)), w = new World({ bredde: L * 1.5, t: b, mat: BV, g, uvekt: 1, utenpaa: 1 }), ved = new Map(), nk = p => p.map(v => v.toFixed(6)).join(), eks = 2e-4 * L;
  const stav = (p, q, t, navn) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l * t / 2, (q[1] - p[1]) / l * t / 2], d = w.add({ type: 'del', mat: BV, flate: G.stroke([[p[0] - u[0], p[1] - u[1]], [q[0] + u[0], q[1] + u[1]]], t, eks)[0], treg: 60 }); d.merke = navn; for (const e of [p, q]) { const k = nk(e); if (!ved.has(k)) ved.set(k, [e, []]); ved.get(k)[1].push(d); } return d; };
  const top = Xl.map(x => [X(x), y1]), bun = Xl.map(x => [X(x), y0]), k = Xl.length, dg = [], stag = D && skrastag(O, D, F); if (D) for (let i = 1; i < k; i++) dg.push(stag[i - 1].v >= 0 ? stav(top[i - 1], bun[i], stag[i - 1].t, 'skrastag') : stav(bun[i - 1], top[i], stag[i - 1].t, 'skrastag'));
  for (let i = 1; i < k; i++) { stav(top[i - 1], top[i], tc, 'gurt'); stav(bun[i - 1], bun[i], tc, 'gurt'); } for (let i = 0; i < k; i++) stav(bun[i], top[i], tv, 'stender'); for (const [p, S] of ved.values()) for (let i = 1; i < S.length; i++) w.join({ type: 'bolt', x: p[0], y: p[1], ting: [S[0], S[i]] });
  const paa = p => ved.get(nk(p))[1][0], naer = x => Xl.reduce((a, q, i) => (Math.abs(q - x) < Math.abs(Xl[a] - x) ? i : a), 0), stotter = []; let nede = y0 - tc / 2;
  if (r.fast) { w.add({ type: 'fast', flate: G.rect(X(0) - Math.max(tc, tv) - .08 * L, (y0 + y1) / 2, .13 * L, hT + tc + .08 * L) }); /* veggen rører ikke stavene. Boltene gjør jobben */ for (const p of [top[0], bun[0]]) w.join({ type: 'bolt', x: p[0], y: p[1], ting: [paa(p)] }); nede = y0 - .06 * L; }
  else { const a = bun[naer(o.a)], c = bun[naer(o.c)], pl_ = tc / 2 + .07 * L; w.join({ type: 'bolt', x: a[0], y: a[1], ting: [paa(a)] }); w.add({ type: 'fast', flate: G.rect(a[0], a[1] - pl_ - .03 * L, .075 * L, .06 * L) }); w.add({ type: 'fast', flate: [[[a[0] - .03 * L, a[1] - pl_], [a[0] + .03 * L, a[1] - pl_], [a[0], a[1] - tc / 2 - .012 * L]]] }); const P = w.add({ type: 'del', mat: 'staal', uknuselig: 1, flate: G.stroke([c, [c[0], c[1] - pl_]], .018 * L, eks)[0] }); P.merke = 'pendel'; w.join({ type: 'bolt', x: c[0], y: c[1], ting: [paa(c), P] }); w.join({ type: 'bolt', x: c[0], y: c[1] - pl_, ting: [P] }); w.add({ type: 'fast', flate: G.rect(c[0], c[1] - pl_ - .04 * L, .075 * L, .05 * L) }); stotter.push(['A', a[0], a[1] - pl_ - .03 * L], ['B', c[0], c[1] - pl_ - .04 * L]); nede = y0 - pl_ - .065 * L; }
  const last = new Map(), legg = (i, f) => last.set(i, (last.get(i) || 0) + f); for (const l of r.P) legg(naer(l.x), l.F); for (const l of r.alleQ) for (let i = 1; i < k; i++) { const a = Math.max(l.x, Xl[i - 1]), c = Math.min(l.x2, Xl[i]); if (c > a) { legg(i - 1, l.q * (c - a) / 2); legg(i, l.q * (c - a) / 2); } }
  const Fm = Math.max(...last.values()), merk = []; for (const [i, f] of last) { const str = .046 * L * Math.max(.55, Math.cbrt(f / Fm)), p = bun[i], ved_ = !r.fast && (i === naer(o.a) || i === naer(o.c)); if (ved_) continue; /* rett over en støtte går lasten rett ned */ const q = w.add({ type: 'lodd', x: p[0], y: y0 - tc / 2 - .045 * L - str * 1.7, kg: f / g, str }); w.join({ type: 'tau', a: p, b: [p[0], q.y + q.str * .8], A: paa(p), B: q }); nede = Math.min(nede, q.y - str); if (r.P.some(l => naer(l.x) === i)) merk.push([p[0] + str * 1.1 + .01 * L, q.y + str * .3, r.P.filter(l => naer(l.x) === i).reduce((s, l) => s + l.F, 0)]); }
  for (const t of w.ting) t.laast = 1; for (const l of w.ledd) l.laast = 1; return { w, y: y1 + tc / 2, X, del: null, dg, stag, stotter, under: nede, F, merk, top, bun, tc };
}
