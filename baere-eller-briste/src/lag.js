// Former som verktøyene lager for deg: perfekte buer, fagverk, bokstaver, runde hjørner og mønster inni en del.
// Alt er ren geometri i meter, uten nettleser. En «flate» er [ytterring, hull …] som i geom.js.
import * as G from './geom.js';
import Delaunator from '../lib/delaunator.js';

const PI = Math.PI, hyp = Math.hypot, klem = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- bue ----------
// Du tegner en bue på frihånd, og den blir til en bit av en perfekt sirkel mellom de samme endene. Arealet mellom
// streken og korden avgjør hvor krum den er, så skjelvinger jevner seg ut. Går du helt rundt, blir det en ring.
export function finnBue(P, a = P[0], b = P[P.length - 1]) {
  let l = 0; for (let i = 1; i < P.length; i++) l += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const L = hyp(b[0] - a[0], b[1] - a[1]);
  if (P.length > 8 && L < .16 * l) { // en ring: minste kvadraters sirkel
    let sx = 0, sy = 0; for (const p of P) { sx += p[0]; sy += p[1]; } sx /= P.length; sy /= P.length; let uu = 0, uv = 0, vv = 0, u3 = 0, v3 = 0; for (const p of P) { const u = p[0] - sx, v = p[1] - sy, q = u * u + v * v; uu += u * u; uv += u * v; vv += v * v; u3 += u * q; v3 += v * q; }
    const d = uu * vv - uv * uv; if (!(d > 1e-18)) return null; const x = (u3 * vv - v3 * uv) / 2 / d, y = (v3 * uu - u3 * uv) / 2 / d; return { ring: true, x: sx + x, y: sy + y, R: Math.sqrt(x * x + y * y + (uu + vv) / P.length), v: 2 * PI, L: 0 };
  }
  if (!(L > 0)) return null; let A = 0; const Q = [a, ...P.slice(1, -1), b]; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; A += p[0] * q[1] - q[0] * p[1]; } A /= 2;
  const k = Math.abs(A) / L / L; let lo = 1e-4, hi = 2 * PI * .93; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (m - Math.sin(m)) / (8 * Math.sin(m / 2) ** 2) < k ? (lo = m) : (hi = m); }
  let v = lo; for (const n of [PI, PI / 2, PI * 2 / 3, PI / 3]) if (Math.abs(v - n) < n * (n === PI ? .09 : .045)) v = n; return { ...bueMed(a, b, v, A > 0 ? 1 : -1) };
}
// Buen fra a til b som svinger vinkelen v. side 1: den buer til høyre for retningen a → b
export function bueMed(a, b, v, side = 1) {
  const L = hyp(b[0] - a[0], b[1] - a[1]), R = L / 2 / Math.sin(v / 2), h = R * Math.cos(v / 2), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, x = (a[0] + b[0]) / 2 - side * uy * h, y = (a[1] + b[1]) / 2 + side * ux * h; return { x, y, R, v, side, L, a, b, a0: Math.atan2(a[1] - y, a[0] - x) };
}
const delt = (R, v, fin) => Math.max(3, Math.min(72, Math.ceil(v / (2 * Math.acos(1 - Math.min(.3, fin / R))))));
export function bueflate(B, w, fin, forleng = [0, 0]) {
  const { x, y, R } = B, r = Math.max(0, R - w / 2), Y = R + w / 2; if (B.ring) { const n = Math.max(28, delt(Y, 2 * PI, fin)), f = G.circle(x, y, Y, n); if (r > w * .12) f.push(G.circle(x, y, r, n)[0].reverse()); return f; }
  const s = B.side, e0 = forleng[0] / R, e1 = forleng[1] / R, v0 = B.a0 - s * e0, v = B.v + e0 + e1, n = delt(Y, v, fin), P = q => Array.from({ length: n + 1 }, (_, i) => [x + q * Math.cos(v0 + s * v * i / n), y + q * Math.sin(v0 + s * v * i / n)]);
  if (B.R <= w / 2) return G.stroke(P(B.R), w, fin)[0]; const o = [...P(Y), ...P(r).reverse()]; return [G.ringArea(o) < 0 ? o.reverse() : o];
}

// ---------- fagverk ----------
export const FAGVERK = [{ id: 'trekant', navn: 'Trekanter' }, { id: 'n', navn: 'N-fagverk' }, { id: 'kryss', navn: 'Kryss' }, { id: 'buet', navn: 'Buet' }, { id: 'tak', navn: 'Takstol' }];
// Stavene i et fagverk som fyller ruta x0,y0 – x1,y1, målt til ytterkant av staver med bredde w. Den lengste siden er lengderetningen.
export function fagverk(x0, y0, x1, y1, w, type = 'trekant', antall = 0) {
  [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)]; x0 += w / 2; x1 -= w / 2; y0 += w / 2; y1 -= w / 2; const B = x1 - x0, H = y1 - y0; if (Math.min(B, H) < w * 1.2) return null;
  const staa = H > B * 1.15 && type !== 'buet' && type !== 'tak', L = staa ? H : B, h = staa ? B : H, felt = Math.max(h * (type === 'trekant' ? 1.1 : .95), w * 3.2), par = type !== 'trekant' && type !== 'kryss'; let n = antall || klem(Math.round(L / felt), type === 'trekant' ? 1 : 2, 14); if (par) n = Math.max(type === 'n' ? 4 : 2, 2 * Math.round(n / 2)); const d = L / n, S = [], K = [], P = (s, t) => (staa ? [x0 + t * h, y0 + s] : [x0 + s, y0 + t * h]), st = (a, b) => S.push([a, b]);
  const u = [], o = []; for (let i = 0; i <= n; i++) u.push(P(i * d, 0));
  if (type === 'trekant') { for (let i = 0; i < n; i++) o.push(P((i + .5) * d, 1)); for (let i = 0; i < n; i++) { st(u[i], u[i + 1]); st(u[i], o[i]); st(o[i], u[i + 1]); if (i) st(o[i - 1], o[i]); } }
  else if (type === 'kryss') { for (let i = 0; i <= n; i++) o.push(P(i * d, 1)); for (let i = 0; i <= n; i++) { st(u[i], o[i]); if (i < n) { st(u[i], u[i + 1]); st(o[i], o[i + 1]); st(u[i], o[i + 1]); st(o[i], u[i + 1]); } } }
  else {
    const hoy = i => (type === 'n' ? 1 : type === 'tak' ? 1 - Math.abs(2 * i / n - 1) : 4 * (i / n) * (1 - i / n)); for (let i = 1; i < n; i++) o[i] = P(i * d, hoy(i)); o[0] = u[0]; o[n] = u[n];
    for (let i = 0; i < n; i++) { st(u[i], u[i + 1]); st(o[i], o[i + 1]); if (i) st(u[i], o[i]); if (type === 'tak') { if (i && i < n / 2) st(o[i], u[i + 1]); else if (i > n / 2) st(o[i], u[i - 1]); } else if (i && i < n / 2) st(o[i], u[i + 1]); else if (i > n / 2) st(o[i], u[i - 1]); }
  }
  for (const s of S) for (const p of s) if (!K.some(q => hyp(q[0] - p[0], q[1] - p[1]) < w * .05)) K.push(p); return { staver: S, knuter: K, n, w };
}
// Alt i ett stykke, med litt ekstra stoff i knutene der stavene møtes i spisse vinkler
export function fagverkflate(F, tol) { const c = [...F.staver.map(s => G.stroke(s, F.w, tol)[0]), ...F.knuter.map(k => G.circle(k[0], k[1], F.w * .78, 26))]; return G.union(c[0], c.slice(1), tol).reduce((a, b) => (G.area(b) > G.area(a) ? b : a)); }

// ---------- tannhjul ----------
// Evolventtenner med 20° trykkvinkel, som i ekte girkasser: kraften mellom to hjul går langs samme linje hele tiden, og hjulene går jevnt.
// z tenner, modul m (delingsdiameteren er z·m), f er vinkelen til midten av den første tannen. klaring er hvor mye som skal være ledig mellom tennene, i moduler.
export function tannhjul(z, m, f = 0, { klaring = .05, hull = true } = {}) {
  const r = z * m / 2, a0 = PI / 9, rb = r * Math.cos(a0), ra = r + m, rf = Math.max(r - 1.25 * m, m), inv = a => Math.tan(a) - a, halv = PI / 2 / z - klaring / z + inv(a0), th = q => halv - inv(Math.acos(Math.min(1, rb / q))), rs = Math.max(rb, rf + m * .22), n = 6, ut = [], P = (q, v) => ut.push([q * Math.cos(v), q * Math.sin(v)]);
  for (let i = 0; i < z; i++) { const c = f + 2 * PI * i / z, b = Math.min(th(rs) + .16 * m / rs, PI / z * .98); P(rf, c - b); for (let k = 0; k < n; k++) { const q = rs + (ra - rs) * k / (n - 1); P(q, c - th(q)); } for (let k = n - 1; k >= 0; k--) { const q = rs + (ra - rs) * k / (n - 1); P(q, c + th(q)); } P(rf, c + b); }
  const F = [ut], R = rf * .62; if (hull && z >= 18) { const k = z >= 40 ? 6 : 5, h = Math.min((rf - 2.2 * m - rf * .26) / 2 * .86, PI * R / k * .66); if (h > m * .7) for (let i = 0; i < k; i++) F.push(G.circle(R * Math.cos(f + (i + .5) * 2 * PI / k), R * Math.sin(f + (i + .5) * 2 * PI / k), h, 30)[0].reverse()); } return F;
}
// Hvordan det andre hjulet må stå for å gå inn i det første: b er tannhjulet i (x, y) med z tenner, og a alt står der. Gir vinkelen f til b.
export function inngrep(a, b) { const v = Math.atan2(b.y - a.y, b.x - a.x), u = (v - a.f) * a.z / 2 / PI, brok = u - Math.floor(u); return v + PI + (brok - .5) * 2 * PI / b.z * 1; }

// ---------- bokstaver ----------
// Teksten som flater, med underkanten i y = 0 og venstre kant i x = 0. h: høyden på store bokstaver.
// sammen: bokstavene rykkes inntil hverandre og prikker får en liten hals, så hele ordet er ett stykke.
export function skrift(tekst, h, FONT, { sammen = false } = {}) {
  const k = h / 703, tol = h * .004, D = []; let x = 0; const hule = [];
  for (const c of tekst) {
    if (c === ' ') { x += (sammen ? 130 : 260) * k; hule.push(D.length); continue; } const g = FONT[c] || FONT[c.toUpperCase()]; if (!g) continue;
    const R = g.slice(1).map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] * k, r[i + 1] * k]); return o; }), ytre = R.filter(r => G.ringArea(r) < 0).map(r => [[...r].reverse()]), hull = R.filter(r => G.ringArea(r) > 0).map(r => [r]);
    if (!ytre.length) continue; let f = G.union(ytre[0], ytre.slice(1), tol); if (hull.length) f = f.flatMap(q => G.difference(q, hull, tol)); let dx = x;
    if (sammen && D.length && hule[hule.length - 1] !== D.length) { const forrige = D[D.length - 1]; dx = x - glipe(forrige, f, x) - h * .06; } // rykk inntil den forrige
    f = f.map(q => G.translate(q, dx, 0)); D.push(f); x = dx + g[0] * k;
  }
  if (!D.length) return []; const x0 = Math.min(...D.flat().map(q => G.bounds(q)[0])), ut = D.map(f => f.map(q => G.translate(q, -x0, 0)));
  if (!sammen) return ut.flat();
  let alle = ut.flat(), s = G.union(alle[0], alle.slice(1), tol); for (let i = 0; i < 40 && s.length > 1; i++) { // de som ennå er løse, får en bro til naboen
    let best = null; const a = s.reduce((p, q) => (G.area(q) < G.area(p) ? q : p)); for (const b of s) if (b !== a) { const n = naermest(a, b); if (!best || n.d < best.d) best = { ...n, b }; }
    const w = Math.min(h * .14, Math.sqrt(G.area(a)) * .7), ux = (best.q[0] - best.p[0]) / (best.d || 1), uy = (best.q[1] - best.p[1]) / (best.d || 1), m = best.d < tol ? h * .05 : w * .6, u = G.union(a, [best.b, G.beam([best.p[0] - ux * m, best.p[1] - uy * m], [best.q[0] + ux * m, best.q[1] + uy * m], w)], tol); if (u.length > 1) break; s = [u[0], ...s.filter(q => q !== a && q !== best.b)];
  } return s.map(f => { const o = rundAlle(f, h * .045, h * .002, true).flate; return G.clean(o, tol * .5) || f; }); // støpt, ikke saget: skarpe hakk mellom bokstavene ville røket først
}
// Minste vannrette glipe mellom to bokstaver når den andre står i x
function glipe(A, B, x) { let m = Infinity; const kant = (F, y, hoyre) => { let v = hoyre ? -Infinity : Infinity; for (const f of F) for (const r of f) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if ((p[1] > y) !== (q[1] > y)) { const u = p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]); v = hoyre ? Math.max(v, u) : Math.min(v, u); } } return v; }, b = [...A, ...B].map(f => G.bounds(f)), y0 = Math.min(...b.map(q => q[1])), y1 = Math.max(...b.map(q => q[3])); for (let i = 1; i < 40; i++) { const y = y0 + (y1 - y0) * i / 40, d = kant(B, y, false) + x - kant(A, y, true); if (d < m) m = d; } return Number.isFinite(m) ? m : 0; }
function naermest(a, b) { let o = { d: Infinity }; const g = (A, B, snu) => { for (const p of A[0]) for (let i = 0, r = B[0]; i < r.length; i++) { const c = r[i], e = r[(i + 1) % r.length], dx = e[0] - c[0], dy = e[1] - c[1], l = dx * dx + dy * dy, t = l ? klem(((p[0] - c[0]) * dx + (p[1] - c[1]) * dy) / l, 0, 1) : 0, q = [c[0] + t * dx, c[1] + t * dy], d = hyp(q[0] - p[0], q[1] - p[1]); if (d < o.d) o = snu ? { d, p: q, q: p } : { d, p, q }; } }; g(a, b, false); g(b, a, true); return o; }

// ---------- runde hjørner ----------
// Hjørnene i en flate: [{ ring, i, x, y, v }] der v er svingen (negativ: innvendig hjørne)
export function hjorner(f, minst = .4) { const ut = []; f.forEach((r, ring) => { const n = r.length; for (let i = 0; i < n; i++) { const v = sving(r, i); if (Math.abs(v) > minst) ut.push({ ring, i, x: r[i][0], y: r[i][1], v }); } }); return ut; }
const sving = (r, i) => { const n = r.length, a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1]; return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); };
// Runder hjørnet med radius R. Sirkelen skal tangere kantene på begge sider, også når kanten er en kurve. null når det ikke er plass.
export function rundHjorne(f, h, R, fin = R * .02) {
  const r = f[h.ring], n = r.length, s = Math.sign(h.v), P = k => r[((k % n) + n) % n], seg = (k, d) => { const a = d > 0 ? P(k) : P(k + 1), b = d > 0 ? P(k + 1) : P(k), l = hyp(P(k + 1)[0] - P(k)[0], P(k + 1)[1] - P(k)[1]), ux = (P(k + 1)[0] - P(k)[0]) / l, uy = (P(k + 1)[1] - P(k)[1]) / l; return { k, a: P(k), l, ux, uy, nx: -uy * s, ny: ux * s, fra: a, til: b }; };
  const maks = Math.floor(n / 2), bak = [], fram = []; for (let j = 0, l = 0, v = 0; j < maks && l < R * 12; j++) { const q = seg(h.i - 1 - j, -1); if (j) { const w = sving(r, ((h.i - j) % n + n) % n); if (Math.abs(w) > .4) break; v += w; if (Math.abs(v) > 1.4) break; } bak.push(q); l += q.l; } for (let j = 0, l = 0, v = 0; j < maks && l < R * 12; j++) { const q = seg(h.i + j, 1); if (j) { const w = sving(r, (h.i + j) % n); if (Math.abs(w) > .4) break; v += w; if (Math.abs(v) > 1.4) break; } fram.push(q); l += q.l; }
  for (let sum = 0; sum < bak.length + fram.length; sum++) for (let i = 0; i <= sum; i++) { const p = bak[i], q = fram[sum - i]; if (!p || !q) continue; const d = p.ux * q.uy - p.uy * q.ux; if (Math.abs(d) < 1e-6) continue; const ax = p.a[0] + p.nx * R, ay = p.a[1] + p.ny * R, bx = q.a[0] + q.nx * R, by = q.a[1] + q.ny * R, t = ((bx - ax) * q.uy - (by - ay) * q.ux) / d, u = ((bx - ax) * p.uy - (by - ay) * p.ux) / d; if (t < -1e-9 || t > p.l + 1e-9 || u < -1e-9 || u > q.l + 1e-9) continue;
    const c = [ax + t * p.ux, ay + t * p.uy], T1 = [p.a[0] + t * p.ux, p.a[1] + t * p.uy], T2 = [q.a[0] + u * q.ux, q.a[1] + u * q.uy], v0 = Math.atan2(T1[1] - c[1], T1[0] - c[0]); let dv = Math.atan2(T2[1] - c[1], T2[0] - c[0]) - v0; dv = Math.atan2(Math.sin(dv), Math.cos(dv)); if (Math.sign(dv) !== s) continue; const m = Math.max(3, Math.min(20, Math.ceil(Math.abs(dv) / (2 * Math.acos(1 - Math.min(.3, fin / R)))))), bue = Array.from({ length: m + 1 }, (_, j) => [c[0] + R * Math.cos(v0 + dv * j / m), c[1] + R * Math.sin(v0 + dv * j / m)]);
    const ny = [...bue]; for (let k = q.k + 1; ; k++) { const j = ((k % n) + n) % n; ny.push([...r[j]]); if (j === ((p.k % n) + n) % n) break; if (ny.length > n + m + 4) return null; } return { flate: f.map((x, j) => (j === h.ring ? ny : x)), bue, senter: c, R };
  } return null;
}
// Største radius det er plass til i hjørnet, opp til R
export function rundInntil(f, h, R, fin) { let o = rundHjorne(f, h, R, fin); if (o) return o; let lo = 0, hi = R; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, q = rundHjorne(f, h, m, fin); q ? ((lo = m), (o = q)) : (hi = m); } return lo > R * .04 ? o : null; }
// Alle hjørnene i en flate, de innvendige først siden det er der det ryker
export function rundAlle(f, R, fin, bareInne = false) { let n = 0; for (let runde = 0; runde < 400; runde++) { const H = hjorner(f).filter(h => !bareInne || h.v < 0), h = H.find(h => !(h.hoppet = hoppet.has(nok(h)))); if (!h) break; hoppet.add(nok(h)); const o = rundInntil(f, h, R, fin); if (o) { f = o.flate; n++; } } hoppet.clear(); return { flate: f, n }; }
const hoppet = new Set(), nok = h => `${h.x.toPrecision(9)}|${h.y.toPrecision(9)}`;

export const speil = (f, x) => f.map(r => r.map(p => [2 * x - p[0], p[1]]).reverse());

// ---------- mønster inni en del ----------
export const MONSTRE = [{ id: 'bikube', navn: 'Bikube' }, { id: 'trekant', navn: 'Trekanter' }, { id: 'ruter', navn: 'Ruter' }, { id: 'svamp', navn: 'Svamp' }, { id: 'bein', navn: 'Som bein' }];
// Runder av hjørnene i et hull. m er hvor mye av hver kant som går med (0,25 gir nesten en sirkel)
const jevn = (p, m = .25) => { let q = p; for (let k = 0; k < 2; k++) { const u = k ? .28 : m, o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; o.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])], [b[0] + u * (a[0] - b[0]), b[1] + u * (a[1] - b[1])]); } q = o; } return q; };
const rnd = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Hullene som gjør en hel flate om til et gitter. rute: avstanden mellom hullene, stoff: hvor stor del som skal bli igjen (0–1).
// last(x, y) → 0–1 sier hvor hardt stoffet er belastet. «Som bein» gir da små ruter og tykke vegger der det trengs, og store og tynne ellers.
export function monster(f, { type = 'bikube', rute, stoff = .4, last = null, spar = [], tol = rute * .01, runde = true } = {}) {
  const [x0, y0, x1, y1] = G.bounds(f), C = [], a = rute, legg = (p, x, y, st = stoff) => C.push({ p, x, y, st }); if (((x1 - x0) / a) * ((y1 - y0) / a) > 2600) return [];
  if (type === 'bikube') { const s = a / Math.sqrt(3), m = [(x0 + x1) / 2, (y0 + y1) / 2]; for (let j = -Math.ceil((y1 - y0) / 2 / (1.5 * s)) - 1; j <= Math.ceil((y1 - y0) / 2 / (1.5 * s)) + 1; j++) for (let i = -Math.ceil((x1 - x0) / 2 / a) - 1; i <= Math.ceil((x1 - x0) / 2 / a) + 1; i++) { const x = m[0] + (i + (j & 1 ? .5 : 0)) * a, y = m[1] + j * 1.5 * s; legg(Array.from({ length: 6 }, (_, k) => [x + s * Math.cos(PI / 6 + k * PI / 3), y + s * Math.sin(PI / 6 + k * PI / 3)]), x, y); } }
  else if (type === 'trekant') { const s = a * 1.32, h = s * .8660254, m = [(x0 + x1) / 2, (y0 + y1) / 2 - h / 2]; for (let j = -Math.ceil((y1 - y0) / 2 / h) - 2; j <= Math.ceil((y1 - y0) / 2 / h) + 1; j++) for (let i = -Math.ceil((x1 - x0) / 2 / s) - 2; i <= Math.ceil((x1 - x0) / 2 / s) + 2; i++) { const x = m[0] + (i + (j & 1 ? .5 : 0)) * s, y = m[1] + j * h; for (const p of [[[x, y], [x + s, y], [x + s / 2, y + h]], [[x + s / 2, y + h], [x + s, y], [x + 1.5 * s, y + h]]]) legg(p, (p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3); } }
  else if (type === 'ruter') { const s = a, m = [(x0 + x1) / 2, (y0 + y1) / 2], q = s / Math.SQRT2; for (let j = -Math.ceil((y1 - y0) / 2 / q) - 1; j <= Math.ceil((y1 - y0) / 2 / q) + 1; j++) for (let i = -Math.ceil((x1 - x0) / 2 / (2 * q)) - 1; i <= Math.ceil((x1 - x0) / 2 / (2 * q)) + 1; i++) { const x = m[0] + (2 * i + (j & 1)) * q, y = m[1] + j * q; legg([[x + q, y], [x, y + q], [x - q, y], [x, y - q]], x, y); } }
  else for (const c of celler(f, [x0 - a, y0 - a, x1 + a, y1 + a], a, type === 'bein' ? last : null)) legg(c.p, c.x, c.y, type === 'bein' && last ? klem(stoff * (.55 + 1.15 * c.last), .12, .88) : stoff);
  const ut = [], vegg = a * (1 - Math.sqrt(1 - stoff)) * .62, K = f.flatMap(r => r.map((p, i) => [p, r[(i + 1) % r.length]])); // skallet rundt er litt tykkere enn veggene
  for (const c of C) {
    if (c.x < x0 - a || c.x > x1 + a || c.y < y0 - a || c.y > y1 + a) continue; const v = c.v || vegg, k = Math.sqrt(1 - c.st); let p = c.p.map(q => [c.x + k * (q[0] - c.x), c.y + k * (q[1] - c.y)]); const A = Math.abs(G.ringArea(p)), b = G.bounds([p]), naer = K.filter(([q, r]) => Math.min(q[0], r[0]) < b[2] + v && Math.max(q[0], r[0]) > b[0] - v && Math.min(q[1], r[1]) < b[3] + v && Math.max(q[1], r[1]) > b[1] - v && treffer(p, q, r, v)), vern = spar.filter(s => p.some(q => hyp(q[0] - s.x, q[1] - s.y) < s.r) || G.inRing(p, s.x, s.y) || p.some((q, i) => G.segDist(s.x, s.y, ...q, ...p[(i + 1) % p.length]) < s.r));
    let D; if (!naer.length && !vern.length) { if (!G.inside(f, c.x, c.y)) continue; D = [[p]]; } else { D = G.intersection([p], [f], tol); const kutt = [...naer.map(([q, r]) => kapsel(q, r, v)), ...vern.map(s => G.circle(s.x, s.y, s.r, 28))]; D = D.flatMap(d => G.difference(d, kutt, tol)); }
    for (const d of D) { const q = d[0]; if (d.length > 1) continue; const B = Math.abs(G.ringArea(q)); if (B < A * .1 || 2 * B / G.ringLength(q) < Math.sqrt(A) * .1) continue; let s = G.cleanRing(q, tol); if (s.length < 3) continue; if (runde) { s = jevn(s, type === 'svamp' || type === 'bein' ? .25 : .14); s = G.cleanRing(s, tol * .5); } ut.push([G.ringArea(s) < 0 ? [...s].reverse() : s]); }
  } return ut;
}
const treffer = (p, a, b, v) => { for (let i = 0; i < p.length; i++) { const c = p[i], d = p[(i + 1) % p.length]; if (G.segDist(...c, ...a, ...b) < v || G.segDist(...a, ...c, ...d) < v || G.segDist(...b, ...c, ...d) < v) return true; const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true; } return G.inRing(p, ...a); };
const kapsel = (a, b, r) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), o = []; for (let k = 0; k <= 7; k++) { const q = t - PI / 2 + PI * k / 7; o.push([b[0] + r * Math.cos(q), b[1] + r * Math.sin(q)]); } for (let k = 0; k <= 7; k++) { const q = t + PI / 2 + PI * k / 7; o.push([a[0] + r * Math.cos(q), a[1] + r * Math.sin(q)]); } return [o]; };
// Celler som i en svamp: frø spredt tilfeldig, men aldri for tett, og jevnet ut to ganger. last gjør cellene mindre der stoffet jobber hardt.
export function celler(f, [x0, y0, x1, y1], a, last = null) {
  const R = rnd(7), L = (x, y) => (last ? klem(last(x, y), 0, 1) : .4), r = (x, y) => (last ? a * (1.45 - .85 * L(x, y)) : a) * .84, P = [], g = a * .5, W = Math.ceil((x1 - x0) / g) + 1, celle = new Map(), n = Math.min(26000, 40 * ((x1 - x0) / a) * ((y1 - y0) / a) * (last ? 2.2 : 1));
  for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), d = r(x, y), ix = Math.floor((x - x0) / g), iy = Math.floor((y - y0) / g), m = Math.ceil(d / g); let ok = true; for (let v = -m; v <= m && ok; v++) for (let u = -m; u <= m && ok; u++) for (const j of celle.get(ix + u + (iy + v) * W) || []) if (hyp(P[j][0] - x, P[j][1] - y) < d) { ok = false; break; } if (!ok) continue; const k = ix + iy * W; celle.has(k) ? celle.get(k).push(P.length) : celle.set(k, [P.length]); P.push([x, y]); }
  if (P.length < 4) return []; let C = voronoi(P, [x0, y0, x1, y1]); for (let k = 0; k < 2; k++) { P.forEach((p, i) => { if (!C[i]) return; const c = G.centroid([C[i]]); p[0] = c[0]; p[1] = c[1]; }); C = voronoi(P, [x0, y0, x1, y1]); }
  return P.map((p, i) => { if (!C[i]) return null; const c = G.centroid([C[i]]); return { p: C[i], x: c[0], y: c[1], last: L(...c) }; }).filter(Boolean);
}
export function voronoi(P, [x0, y0, x1, y1]) {
  const D = Delaunator.from(P), N = P.map(() => new Set()); for (let e = 0; e < D.triangles.length; e++) { const i = D.triangles[e], j = D.triangles[e % 3 === 2 ? e - 2 : e + 1]; N[i].add(j); N[j].add(i); }
  return P.map((p, i) => { let c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (const j of N[i]) { const q = P[j], nx = q[0] - p[0], ny = q[1] - p[1], m = (q[0] * q[0] + q[1] * q[1] - p[0] * p[0] - p[1] * p[1]) / 2, o = []; for (let k = 0; k < c.length; k++) { const a = c[k], b = c[(k + 1) % c.length], da = nx * a[0] + ny * a[1] - m, db = nx * b[0] + ny * b[1] - m; if (da <= 0) o.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); o.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } } c = o; if (c.length < 3) return null; } return c; });
}
