// Seigt stoff. Stål ryker ikke når det blir for mye, det flyter: kornene glir på hverandre, og formen blir stående bøyd.
// Vi holder styr på hvor mye hvert punkt har glidd (e), og regner spenningen av det som er igjen: σ = D·(ε − e). Det gir tre ting på kjøpet:
// kreftene flytter seg til stoff som har mer å gi, den fjærer litt tilbake når du slipper, og det blir sittende spenning igjen inni.
import * as G from './geom.js';
import { Fem, LP, NP, WP, vonMises } from './fem.js';
const TAK = .004, VRI = .035; // så mye får et punkt gli, og så mye får stoffet dreie seg, på ett bilde
const VENT = .03;
const RUNDER = 10; // stål som er over grensen, siger. Rundene er både regnestykket og tida det tar

const ny = f => ({ e: new Float32Array(3 * NP * f.ne), ep: new Float32Array(NP * f.ne), tot: new Float32Array(3 * NP * f.ne), start: new Float32Array(NP * f.ne), vri: new Float32Array(f.ne), tak: TAK, mest: 0, punkt: 0, glir: 0, nytt: false, flytt: 0 });

// Kalles når spenningen er regnet. Punktene som har for mye, glir litt i den retningen de blir dratt, og så regnes alt på nytt med
// det som har glidd. Finnes det stoff som har mer å gi, stopper det av seg selv. Hvis ikke, siger den til den ryker.
export function flyt(w, t, om2) {
  const m = t.mat, f = t.fem, S = t.raa.s; let P = t.pl; if (!P) { let v = 0; for (let i = 0; i < f.n; i++) v = Math.max(v, vonMises(S[3 * i], S[3 * i + 1], S[3 * i + 2])); if (v <= m.fy) return; P = t.pl = ny(f); }
  const nær = w._naer(t), Et = t.t * m.E, it = 1 / t.t, iu = 1 / Et; P.start.set(P.ep); let glir = 0, forste = 0;
  for (let r = 0; r < RUNDER; r++) {
    const sum = glid(t, P, nær); glir = P.antall; if (!r) forste = sum; if (!glir || sum < .02 * forste) break;
    f.solve(t.laster || [], om2, t.raa, P.e, Et); const { u } = t.raa; for (let i = 0; i < S.length; i++) S[i] *= it; for (let i = 0; i < u.length; i++) u[i] *= iu;
  }
  for (let i = 0; i < f.n; i++) { const v = vonMises(S[3 * i], S[3 * i + 1], S[3 * i + 2]); if (v > m.ft) for (let h = 0; h < 3; h++) S[3 * i + h] *= m.ft / v; } // mer enn dette finnes ikke i stål
  P.glir = glir; if (forste > 0) P.nytt = true; mest(t, P); if (P.nytt) form(w, t, glir);
}
function glid(t, P, nær) {
  const { mat: m, fem: f } = t, { e, ep, tot, start } = P, D0 = m.E / (1 - m.nu * m.nu), D1 = m.nu * D0, D2 = (1 - m.nu) / 2 * D0, G3 = 3 * m.E / 2 / (1 + m.nu), H = Math.max(0, m.ft - m.fy) / .15; f.toyning(t.raa.u, tot); let sum = 0, antall = 0;
  for (let k = 0, i = 0; k < f.ne; k++) for (let g = 0; g < NP; g++, i++) {
    const j = 3 * i, x = tot[j] - e[j], y = tot[j + 1] - e[j + 1], a = D0 * x + D1 * y, b = D1 * x + D0 * y, c = D2 * (tot[j + 2] - e[j + 2]), vm = vonMises(a, b, c); if (vm <= .5 * m.fy) continue;
    let q = 1; if (nær) { const h = g < 6 ? nær[f.el[6 * k + g]] : nær[f.el[6 * k + 3]] | nær[f.el[6 * k + 4]] | nær[f.el[6 * k + 5]]; if (h) q = a + b < 0 ? .35 : h & 2 ? .6 : 1; } const o = q * vm - m.fy - H * ep[i]; if (!(o > 1e-4 * m.fy)) continue;
    const d = Math.min(start[i] + P.tak - ep[i], o / (G3 + H)); if (!(d > 0)) continue; const r = d / vm; e[j] += r * (a - .5 * b); e[j + 1] += r * (b - .5 * a); e[j + 2] += 3 * r * c; ep[i] += d; if (g > 5) { sum += d * WP[g] * f.G[7 * k + 6]; antall++; }
  } P.antall = antall; return sum;
}
// Hvor mye den trekanten som har glidd mest, har glidd i snitt. Er det mer enn stålet tåler, ryker det der
function mest(t, P) { const f = t.fem; P.mest = 0; for (let k = 0; k < f.ne; k++) { let q = 0; for (let g = 6; g < NP; g++) q += WP[g] * P.ep[NP * k + g]; if (q > P.mest) { P.mest = q; let b = -1; for (let g = 0; g < 6; g++) { const v = f.el[6 * k + g], e = P.ep[NP * k + g] + (f.onEdge[v] ? 1 : 0); if (e > b) { b = e; P.punkt = v; } } } } if (P.mest > (t.mat.duktil || .2)) P.ryker = true; }

// Hva glidningen har gjort med formen når ingenting drar i den. Det som er igjen av spenning da, er restspenning
function form(w, t, glir) {
  const f = t.fem, n = f.n, P = t.pl, Et = t.t * t.mat.E, U = P.U ||= { u: new Float32Array(2 * n), s: new Float32Array(3 * n) }, { u } = U; f.solve([], 0, U, P.e, Et); let stor = 0; for (let i = 0; i < 2 * n; i++) u[i] /= Et; for (const i of f.edgeNodes) stor = Math.max(stor, Math.hypot(u[2 * i], u[2 * i + 1]));
  if (glir && w.tid - (t._formtid ?? -9) < VENT) return; if (stor < (glir ? .0008 : .0002) * t.bbox) { if (!glir) P.nytt = false; return; }
  stille(t, u); f.toyning(u, P.tot, false, P.vri); let v = 0; for (let k = 0; k < f.ne; k++) v = Math.max(v, Math.abs(P.vri[k])); const q = Math.min(1, VRI / v, plass(w, t, stor) / stor); if (q < 1) for (let i = 0; i < 2 * n; i++) u[i] *= q; P.tak = Math.max(1e-4, Math.min(TAK, P.tak * (q < 1 ? Math.max(.5, q) : 1.15))); // tynne tråder svinger fort. Resten kommer i neste bilde
  const med = folge(w, t, u); if (!boy(w, t, u)) { P.nytt = false; return; } med(); P.nytt = glir > 0 || q < 1; P.flytt += stor * q; if (!P.meldt && P.flytt > .012 * t.bbox) { P.meldt = true; const i = P.punkt, g = t.fem, h = w._beskriv(t, i, [w._sprekk(t, [g.x[i], g.y[i]])], null); w.hendelser.push({ type: 'flyt', ...h, biter: [] }); }
}
// Sitter stålet fast i to bolter og ligger inntil noe som ikke gir seg, kan ikke begge deler få det som de vil. I en stiv kropp blir det bare en glipe
// i bolten. Her blir glipa til kraft: det den ligger mot, dytter til stålet har bøyd seg så mye at det får plass.
export function tvang(w, t) {
  const L = w.ledd.filter(l => l.pj && l.type !== 'tau' && (l.a === t || l.b === t) && !(l.a === t ? l.b : l.a)?.dyn); if (L.length < 2 || !w._last) return; let g = 0; const P = L.map(l => { const a = l.pj.getAnchorA(), b = l.pj.getAnchorB(), d = Math.hypot(a.x - b.x, a.y - b.y) / w.S; g = Math.max(g, d); return l.a === t ? l.la : l.lb; }); if (g < 3e-4 * w.bredde / 1.2) return;
  const K = w._last.filter(e => e.slag === 'k' && (e.a === t || e.b === t)); if (!K.length) return; let i = 0, j = 1, s = 0; for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (d > s) { s = d; i = a; j = b; } } if (!(s > 0)) return;
  const m = t.mat, h = t.fem.tykk, F = Math.min(4, g / (8e-4 * w.bredde / 1.2)) * m.fy * t.t * h * h / 4 / (.3 * t.bbox) / K.length, c = Math.cos(-t.a), q = Math.sin(-t.a), [A, B] = [P[i], P[j]], ux = (B[0] - A[0]) / s, uy = (B[1] - A[1]) / s;
  for (const e of K) { const sg = e.b === t ? 1 : -1, nx = sg * (c * e.nx - q * e.ny), ny = sg * (q * e.nx + c * e.ny), p = w._lok(t, [e.x, e.y]), fx = F * nx, fy = F * ny, R = -((p[0] - A[0]) * fy - (p[1] - A[1]) * fx) / s, bx = -uy * R, by = ux * R; t.laster.push({ x: p[0], y: p[1], fx, fy, w: w.lapp, mot: 0 }, { x: B[0], y: B[1], fx: bx, fy: by, w: w.lapp, inni: true, mot: 0 }, { x: A[0], y: A[1], fx: -fx - bx, fy: -fy - by, w: w.lapp, inni: true, mot: 0 }); }
}
// Så langt kan formen flytte seg i ett steg uten å hoppe over noe som er i nærheten
function plass(w, t, stor) {
  const med = new Set([t]); for (const l of w.ledd) if (l.a === t) med.add(l.b); else if (l.b === t) med.add(l.a); const b = G.bounds(w.verdensflate(t)), h = t.fem.tykk; let L = Infinity; for (const o of w.ting) { if (med.has(o) || !o.flate || (w.utenpaa && o.type === 'del')) continue; const k = .5 * (h + Math.min(o.fem?.tykk ?? Infinity, 3 * h)); if (k >= L || k >= stor) continue; const c = G.bounds(w.verdensflate(o)); if (c[0] < b[2] + stor && c[2] > b[0] - stor && c[1] < b[3] + stor && c[3] > b[1] - stor) L = k; } return L;
}
// Der den hviler på noe som står fast, skal den bli liggende. Resten av formen flytter seg i forhold til det
function stille(t, U) {
  const f = t.fem, P = (t.laster || []).filter(l => l.mot === 0 && !l.strom && Math.hypot(l.fx, l.fy) > 0).map(l => { const i = f._naermest(l); return [l.x, l.y, U[2 * i], U[2 * i + 1], l.inni ? 1e4 : 1]; }); if (!P.length) return; const bolt = P.some(p => p[4] > 1); let X = 0, Y = 0, ux = 0, uy = 0, V = 0; for (const p of P) { V += p[4]; X += p[4] * p[0]; Y += p[4] * p[1]; ux += p[4] * p[2]; uy += p[4] * p[3]; } X /= V; Y /= V; ux /= V; uy /= V; // en bolt holder fast, et underlag kan den skli på
  let a = 0, b = 0; for (const p of P) { const x = p[0] - X, y = p[1] - Y; a += p[4] * (x * (p[3] - uy) - y * (p[2] - ux)); b += p[4] * (x * x + y * y); } const v = b > V * ((bolt ? .008 : .05) * t.bbox) ** 2 ? a / b : 0; for (let i = 0; i < f.n; i++) { U[2 * i] -= ux - v * (f.y[i] - Y); U[2 * i + 1] -= uy + v * (f.x[i] - X); }
}
// Det som står på den, og det som henger i den, siger med. Ellers ville lasten falle ned på den for hvert lille steg, som et slag
function folge(w, t, U) {
  const f = t.fem, ca = Math.cos(t.a), sa = Math.sin(t.a), sett = new Map([[t, (x, y) => { const q = w._lok(t, [x, y]), i = f._naermest({ x: q[0], y: q[1] }); return [ca * U[2 * i] - sa * U[2 * i + 1], sa * U[2 * i] + ca * U[2 * i + 1]]; }]]), ko = [t], K = (w.kontakter || []).filter(k => Math.hypot(k.fx, k.fy) > 0).map(k => ({ a: k.a, b: k.b, x: k.x, y: k.y, v: Math.hypot(k.fx, k.fy) })); for (const l of w.ledd) if (l.b && l.type !== 'tau') { const p = w._ver(l.a, l.la); K.push({ a: l.a, b: l.b, x: p[0], y: p[1], v: 1 }); }
  while (ko.length) { const q = ko.pop(), felt = sett.get(q), P = new Map(); for (const k of K) { const o = k.a === q ? k.b : k.b === q ? k.a : null; if (!o?.dyn || sett.has(o)) continue; (P.get(o) || P.set(o, []).get(o)).push(k); }
    for (const [o, L] of P) { if (K.some(k => (k.a === o && !k.b?.dyn) || (k.b === o && !k.a?.dyn))) { sett.set(o, () => [0, 0]); continue; } /* står på noe fast også, og finner ut av det selv */ let X = 0, Y = 0, ux = 0, uy = 0, V = 0; const u = L.map(k => felt(k.x, k.y)); L.forEach((k, i) => { V += k.v; X += k.v * k.x; Y += k.v * k.y; ux += k.v * u[i][0]; uy += k.v * u[i][1]; }); X /= V; Y /= V; ux /= V; uy /= V; let a = 0, b = 0; L.forEach((k, i) => { const x = k.x - X, y = k.y - Y; a += k.v * (x * (u[i][1] - uy) - y * (u[i][0] - ux)); b += k.v * (x * x + y * y); }); const vri = b > V * w.lapp ** 2 ? a / b : 0; sett.set(o, (x, y) => [ux - vri * (y - Y), uy + vri * (x - X)]); o._vri = vri; ko.push(o); } }
  return () => { for (const [o, felt] of sett) if (o !== t) { const [dx, dy] = felt(o.x, o.y); if (!dx && !dy) continue; o.x += dx; o.y += dy; o.a += o._vri || 0; o.pb.setTransform({ x: o.x * w.S, y: o.y * w.S }, o.a); } };
}
// Et slag. Energien skal bli av et sted: U (joule) er det som er igjen når stålet har fjæret så mye det kan, og det går med til å bøye det
// der spenningen ville blitt for stor. Arbeidet i et punkt er flytespenning · glidning · volum. Gir 1 når stålet tok alt, og mindre når det ryker før det.
export function slaa(w, t, s, U) {
  if (w.tid - (t._formtid ?? -9) < .15 && U < .15 * (t._slagU || 0)) return 1; t._slagU = Math.max(U, w.tid - (t._formtid ?? -9) < .5 ? t._slagU || 0 : 0); const m = t.mat, f = t.fem, P = t.pl ||= ny(f), D = []; let W = 0;
  for (let k = 0, i = 0; k < f.ne; k++) for (let g = 0; g < NP; g++, i++) { let a = 0, b = 0, c = 0; for (let h = 0; h < 3; h++) { const v = 3 * f.el[6 * k + h], l = LP[g][h]; a += l * s[v]; b += l * s[v + 1]; c += l * s[v + 2]; } const vm = vonMises(a, b, c), v = vm / m.fy; if (v <= 1) continue; const d = v * v - 1; D.push([i, d, a / vm, b / vm, c / vm]); W += d * m.fy * WP[g] * f.G[7 * k + 6] * t.t; }
  if (!(W > 0)) return 1; const q = U / W, E = new Float32Array(f.ne); for (const [i, v] of D) E[Math.floor(i / NP)] += WP[i % NP] * q * v; let verst = 0; for (const v of E) verst = Math.max(verst, v); const tar = Math.max(.02, (m.duktil || .2) - P.mest); if (verst > 1.6 * tar) return 1.6 * tar / verst; /* bøyen sprer seg litt utover før det ryker */ for (const [i, v, a, b, c] of D) { const d = Math.min(.9 * tar, q * v); P.e[3 * i] += d * (a - .5 * b); P.e[3 * i + 1] += d * (b - .5 * a); P.e[3 * i + 2] += 3 * d * c; P.ep[i] += d; } P.nytt = true; mest(t, P); return 1;
}
// Flytt formen til en ting med forskyvningen U i punktene (meter), og ta med alt som sitter i den. Nettet er det samme, bare bøyd, så
// hver trekant beholder det den husker. Glidningen som formen har tatt opp i seg, trekkes fra; resten er det som låser spenning inne.
export function boy(w, t, U) {
  const f = t.fem, { x, y } = f, S = w.S, flytt = p => { const e = f.find(p[0], p[1]); if (e >= 0) { const { L1, L2, L3 } = f, N = [L1 * (2 * L1 - 1), L2 * (2 * L2 - 1), L3 * (2 * L3 - 1), 4 * L1 * L2, 4 * L2 * L3, 4 * L3 * L1]; let a = 0, b = 0; for (let i = 0; i < 6; i++) { const v = f.el[6 * e + i]; a += N[i] * U[2 * v]; b += N[i] * U[2 * v + 1]; } return [p[0] + a, p[1] + b]; } const i = f._naermest({ x: p[0], y: p[1] }); return [p[0] + U[2 * i], p[1] + U[2 * i + 1]]; };
  // Lange, rette kanter må få flere hjørner før de kan bli krumme
  const F0 = t._boyd ? t.flate : t.flate.map(r => { const o = []; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (.5 * f.h))); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; });
  const F = F0.map(r => r.map(flytt)), X = Float64Array.from(x, (v, i) => v + U[2 * i]), Y = Float64Array.from(y, (v, i) => v + U[2 * i + 1]), { el } = f; for (let k = 0; k < el.length; k += 6) { const a = el[k], b = el[k + 1], c = el[k + 2]; for (const [m, p, q] of [[el[k + 3], a, b], [el[k + 4], b, c], [el[k + 5], c, a]]) { X[m] = (X[p] + X[q]) / 2; Y[m] = (Y[p] + Y[q]) / 2; } const A = ((X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a])) / 2, A0 = f.A0 ? f.A0[k / 6] : f.G[7 * (k / 6) + 6]; if (A < .3 * A0 || A > 2.5 * A0) return false; }
  const c = G.centroid(F); for (let i = 0; i < X.length; i++) { X[i] -= c[0]; Y[i] -= c[1]; } const g = new Fem(null, f.nu, { som: f, x: X, y: Y }), P = t.pl; if (P) { f.toyning(U, P.tot, true, P.vri); const { e, tot } = P; for (let k = 0, i = 0; k < f.ne; k++) { const c2 = Math.cos(2 * P.vri[k]), s2 = Math.sin(2 * P.vri[k]); for (let h = 0; h < NP; h++, i += 3) { const a = e[i] - tot[i], b = e[i + 1] - tot[i + 1], d = e[i + 2] - tot[i + 2], m = (a + b) / 2, r = (a - b) / 2; e[i] = m + r * c2 - d / 2 * s2; e[i + 1] = m - r * c2 + d / 2 * s2; e[i + 2] = 2 * r * s2 + d * c2; } } } // det som er igjen, dreier med stoffet
  t.fem = g; t.flate = G.translate(F, -c[0], -c[1]); { let m = 0; for (const i of f.edgeNodes) m = Math.max(m, Math.hypot(U[2 * i], U[2 * i + 1])); t._boyd = (t._boyd || 0) + m; } t.areal = G.area(t.flate); t.rev++; t.bbox = Math.hypot(...(b => [b[2] - b[0], b[3] - b[1]])(G.bounds(t.flate)));
  // Kroppen er den samme, men med ny form. Bolter, tau og penner følger stoffet de sitter i
  const b = t.pb, ca = Math.cos(t.a), sa = Math.sin(t.a), rx = ca * c[0] - sa * c[1], ry = sa * c[0] + ca * c[1], v = b.getLinearVelocity(), om = b.getAngularVelocity(); t.x += rx; t.y += ry; w._nyeSkap(t); b.setPosition({ x: t.x * S, y: t.y * S }); b.setLinearVelocity({ x: v.x - om * ry * S, y: v.y + om * rx * S });
  const med = p => { const d = flytt(p); return [d[0] - c[0], d[1] - c[1]]; }, anker = (j, p) => { const q = j.getBodyA() === b ? j.m_localAnchorA : j.m_localAnchorB; if (q) { q.x = p[0] * S; q.y = p[1] * S; } };
  for (const l of w.ledd) { if (l.a === t) { l.la = med(l.la); if (l.pj) anker(l.pj, l.la); } if (l.b === t) { const p = l.lb || (l.pj ? (q => [q.x / S, q.y / S])(l.pj.getBodyA() === b ? l.pj.m_localAnchorA : l.pj.m_localAnchorB) : null); if (p) { const n = med(p); if (l.lb) l.lb = n; if (l.pj) anker(l.pj, n); } } }
  if (w.grip?.t === t) { w.grip.l = med(w.grip.l); anker(w.grip.j, w.grip.l); } for (const p of w.penner) if (p.t === t) p.l = med(p.l); if (t.laster) for (const l of t.laster) { const q = med([l.x, l.y]); l.x = q[0]; l.y = q[1]; } t._kf = t._kx = t._kl = t._nm = t._sm = null; t._formtid = w.tid; b.setAwake(true); return true;
}
// Knekker en søyle av stål, ryker den ikke. Den får en bøy, og lasten gjør resten
export function knekk(w, t) { const f = t.fem, x = t._kx, kl = t._kl; if (!x || x.length !== 2 * f.n || !kl) return false; let topp = 0; for (let i = 0; i < f.n; i++) topp = Math.max(topp, Math.hypot(x[2 * i], x[2 * i + 1])); if (!(topp > 0)) return false; const L = Math.hypot(kl.b.x - kl.a.x, kl.b.y - kl.a.y) || t.bbox, k = Math.max(.02 * L, .3 * f.tykk) / topp * Math.sign(kl.A || 1), U = new Float32Array(2 * f.n); let mx = 0, my = 0; for (let i = 0; i < f.n; i++) { U[2 * i] = k * x[2 * i]; U[2 * i + 1] = k * x[2 * i + 1]; mx += f.m1[i] * U[2 * i]; my += f.m1[i] * U[2 * i + 1]; } mx /= f.area; my /= f.area; for (let i = 0; i < f.n; i++) { U[2 * i] -= mx; U[2 * i + 1] -= my; } const e = t.pl?.e.slice(); if (!boy(w, t, U)) return false; if (e) t.pl.e.set(e); return true; }

// Det stålet husker, må følge med når byggverket lagres: nettet det er bøyd med, hvor mye hvert punkt har glidd, og hvor hardt det er blitt.
// Uten det ville det flyte forfra hver gang, og bøye seg litt til av den samme lasten. Tallene pakkes tett, som tekst.
const tekst = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); }, tall = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }, tett = a => { let m = 1e-9; for (const v of a) m = Math.max(m, Math.abs(v)); return [+m.toPrecision(7), tekst(Int16Array.from(a, v => Math.round(v / m * 32767)))]; }, vidt = ([m, s]) => Float32Array.from(tall(s, Int16Array), v => v / 32767 * m);
export function pakk(t) { const f = t.fem, P = t.pl; if (!P || !(P.mest > 0) || f.nv > 65000) return null; const nr = new Map(), xy = [], T = new Uint16Array(3 * f.ne); for (let k = 0; k < f.ne; k++) for (let h = 0; h < 3; h++) { const v = f.el[6 * k + h]; let q = nr.get(v); if (q === undefined) { nr.set(v, q = nr.size); xy.push(f.x[v], f.y[v]); } T[3 * k + h] = q; } const I = [], e = [], ep = [], g = .02 * t.mat.fy / t.mat.E; for (let k = 0; k < f.ne; k++) { const a = P.e.subarray(3 * NP * k, 3 * NP * (k + 1)), b = P.ep.subarray(NP * k, NP * (k + 1)); if (a.some(v => Math.abs(v) > g) || b.some(v => v > g)) { I.push(k); e.push(...a); ep.push(...b); } } if (!I.length) return null; /* bare trekantene som har noe å huske */ return { h: +f.h.toPrecision(5), n: tekst(Float32Array.from(xy)), t: tekst(T), i: tekst(Uint16Array.from(I)), e: tett(e), ep: tett(ep), f: +P.flytt.toPrecision(4), b: +(t._boyd || 0).toPrecision(4), ...(P.meldt && { m: 1 }) }; }
// Gir nettet og setter glidningen på plass. Stemmer det ikke med formen, sier den nei, og delen begynner på nytt
export function pakkUt(t, o) {
  try { const xy = tall(o.n, Float32Array), T = tall(o.t, Uint16Array), n = xy.length / 2, ne = T.length / 3; if (!(n > 2) || !(ne > 0) || T.some(v => v >= n) || !(o.h > 0)) return false; const f = new Fem(null, t.mat.nu, { mesh: { x: Float64Array.from({ length: n }, (_, i) => xy[2 * i]), y: Float64Array.from({ length: n }, (_, i) => xy[2 * i + 1]), tri: Int32Array.from(T), h: o.h, hakk: [] } }), I = tall(o.i, Uint16Array), e = vidt(o.e), ep = vidt(o.ep); if (!(Math.abs(f.area / t.areal - 1) < .03) || I.some(k => k >= ne) || e.length !== 3 * NP * I.length || ep.length !== NP * I.length || !e.every(Number.isFinite)) return false;
    const P = ny(f); I.forEach((k, i) => { P.e.set(e.subarray(3 * NP * i, 3 * NP * (i + 1)), 3 * NP * k); P.ep.set(ep.subarray(NP * i, NP * (i + 1)), NP * k); }); P.flytt = +o.f || 0; P.meldt = !!o.m; t._boyd = +o.b || 0; mest({ fem: f, mat: t.mat }, P); t.ferdig = { f, P }; return true; } catch { return false; }
}
