// Berg-og-dal-banen: én strek blir til en bane, og vogna er en perle på en snor. Den sitter fast i skinnene, så farten følger høyden,
// og det du kjenner i setet, følger bøyen: g = cos(helling) + v²·krumning/9,81.
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
export const G0 = 9.81, BREDDE = 100, TAK = 46, BUNN = 1.3, STASJON = [[-47.5, 1.6], [-43.5, 1.6], [-40, 1.7]], DS = .25, KNUTE = 5.5, KJETTING = 7;
export const MOTSTAND = { rull: .012, luft: .00035 }, VOGN = 900; // en vogn med fire om bord, i kilo
export const GRENSE = { opp: 6, ned: -2, god: 4.6, sug: .3 };

// Gjennom knutene går en naturlig kubisk spline. Krumningen er sammenhengende, så ingen får et rykk i setet
function spline(u, y) { const n = u.length, m = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n); for (let i = 1; i < n - 1; i++) { const a = u[i] - u[i - 1], b = u[i + 1] - u[i], q = 2 * (a + b) - a * c[i - 1]; c[i] = b / q; d[i] = (6 * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a) - a * d[i - 1]) / q; } for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1]; return m; }
export function kurve(P, ds = DS) {
  const n = P.length, u = new Float64Array(n); for (let i = 1; i < n; i++) u[i] = u[i - 1] + Math.max(1e-3, Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const X = P.map(p => p[0]), Y = P.map(p => p[1]), mx = spline(u, X), my = spline(u, Y), x = [], y = [], th = [], k = [], s = [], kn = []; let L = 0, v0 = null;
  const inn = (i, t) => { const h = u[i + 1] - u[i], a = 1 - t, f = (Q, m) => a * Q[i] + t * Q[i + 1] + h * h / 6 * ((a * a * a - a) * m[i] + (t * t * t - t) * m[i + 1]), g = (Q, m) => (Q[i + 1] - Q[i]) / h + h / 6 * ((1 - 3 * a * a) * m[i] + (3 * t * t - 1) * m[i + 1]), w = m => a * m[i] + t * m[i + 1]; return [f(X, mx), f(Y, my), g(X, mx), g(Y, my), w(mx), w(my)]; };
  for (let i = 0; i < n - 1; i++) { kn.push(x.length); const h = u[i + 1] - u[i], m = Math.max(1, Math.round(h / ds)); for (let j = 0; j < m + (i === n - 2 ? 1 : 0); j++) { const [px, py, dx, dy, ax, ay] = inn(i, j / m), f = Math.hypot(dx, dy) || 1e-9; if (x.length) L += Math.hypot(px - x.at(-1), py - y.at(-1)); let v = Math.atan2(dy, dx); if (v0 !== null) v += Math.round((v0 - v) / 6.283185307) * 6.283185307; v0 = v; x.push(px); y.push(py); s.push(L); th.push(v); k.push((dx * ay - dy * ax) / (f * f * f)); } }
  kn.push(x.length - 1); return { x, y, s, th, k, L, n: x.length, kn };
}
const paa = (P, d) => { const ut = [P[0]]; let a = P[0], rest = d; for (let i = 1; i < P.length; i++) { const b = P[i]; for (;;) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < rest) { rest -= l; a = b; break; } const t = rest / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; ut.push(a); rest = d; } } return ut; };
const myk = (P, sig, d) => { const m = Math.ceil(3 * sig / d), W = Array.from({ length: m + 1 }, (_, i) => Math.exp(-((i * d / sig) ** 2) / 2)), n = P.length; return P.map((p, i) => { const r = Math.min(m, i, n - 1 - i); let a = 0, b = 0, w = 0; for (let j = -r; j <= r; j++) { const q = W[Math.abs(j)]; a += q * P[i + j][0]; b += q * P[i + j][1]; w += q; } return [a / w, b / w]; }); }; // endene ligger i ro
export const inne = p => [klem(p[0], -BREDDE / 2 + 1, BREDDE / 2 - 1), klem(p[1], BUNN, TAK)];
// Fra en skjelvende strek til knuter med jevn avstand. Null når det ikke er noe å bygge på
export function fraStrek(R) {
  const S = STASJON.at(-1); let P = R.filter(p => p.every(Number.isFinite)).map(inne); while (P.length && P[0][0] < S[0] + 2 && P[0][1] < S[1] + 3) P.shift(); if (P.length < 2) return null; P = myk(paa([S, ...P], .4), 1.9, .4); let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L < 25) return null;
  const n = klem(Math.round(L / KNUTE), 5, 90), K = paa(P, L / n * .9999).slice(1, n + 1).map(inne); return [...STASJON, ...K];
}

// ---------- turen ----------
const ved = (B, s) => { let i = klem(Math.floor(s / B.L * (B.n - 1)), 0, B.n - 2); while (i > 0 && B.s[i] > s) i--; while (i < B.n - 2 && B.s[i + 1] < s) i++; const t = klem((s - B.s[i]) / (B.s[i + 1] - B.s[i] || 1), 0, 1); return { i, t }; };
export const sted = (B, s) => { const { i, t } = ved(B, s), f = A => A[i] + (A[i + 1] - A[i]) * t; return { x: f(B.x), y: f(B.y), th: f(B.th), k: f(B.k), i }; };
// Kjettingen drar til den første toppen, der banen begynner å falle
export const topp = B => { let i = 1; while (i < B.n - 1 && B.y[i] < 3) i++; while (i < B.n - 1 && Math.sin(B.th[i]) > .01) i++; return i; };
export const paaBakken = B => B.y[B.n - 1] < 3.6 && Math.abs(Math.sin(B.th[B.n - 1])) < .45 && Math.cos(B.th[B.n - 1]) > 0;
export function tur(B, { rull = MOTSTAND.rull, luft = MOTSTAND.luft, v0 = 0, kjetting = KJETTING, maks = 150 } = {}) {
  const it = kjetting ? topp(B) : 0, sk = B.s[it], T = [], gs = new Float32Array(B.n).fill(NaN), vs = new Float32Array(B.n).fill(NaN), dt = 1 / 240; let s = v0 ? 0 : .5, v = v0, n = 0, stille = 0, slutt = null, lengst = -1, snudd = 0;
  for (; n < maks * 240; n++) {
    const q = sted(B, s), drar = s < sk && kjetting; let a = -G0 * Math.sin(q.th), an = v * v * q.k + G0 * Math.cos(q.th); a -= Math.sign(v) * (rull * Math.abs(an) + luft * v * v); const g = an / G0;
    if (drar) { const m = kjetting; if (v < m) v = Math.min(m, v + 3.2 * dt); else v += a * dt; } else { const f = v + a * dt; v = v && Math.sign(f) !== Math.sign(v) && Math.abs(G0 * Math.sin(q.th)) < rull * Math.abs(an) + .02 ? 0 : f; }
    if (n % 4 === 0) T.push([n * dt, s, v, g]); for (let i = lengst + 1; i <= q.i; i++) { gs[i] = (v * v * B.k[i]) / G0 + Math.cos(B.th[i]); vs[i] = v; lengst = i; }
    s += v * dt; if (s >= B.L) { slutt = 'framme'; break; } if (!drar && v < 0 && s <= sk + .3) { slutt = 'tilbake'; break; } if (s < 0) { slutt = 'tilbake'; break; } stille = Math.abs(v) < .03 ? stille + dt : 0; if (v < 0 && !drar) snudd ||= n * dt; if (stille > .6 || (snudd && n * dt - snudd > 9)) { slutt = 'stille'; break; } /* gynger den fram og tilbake, har vi sett nok etter ni sekunder */
  }
  if (slutt === 'framme') { for (let i = lengst + 1; i < B.n; i++) { gs[i] = v * v * B.k[i] / G0 + Math.cos(B.th[i]); vs[i] = v; } if (!paaBakken(B)) slutt = 'luft'; } slutt ||= 'stille'; T.push([n * dt, Math.min(s, B.L), v, T.at(-1)?.[3] ?? 1]);
  return { T, gs, vs, slutt, sk, it, sek: n * dt, ut: v, ...maal(B, T, sk) };
}
function maal(B, T, sk) {
  let hoy = -9, lav = 9, sug = 0, fart = 0, sH = 0, sL = 0, svimmel = 0, opp = 0, ned = false, glid = null; const R = [];
  for (let i = 1; i < T.length; i++) { const [t, s, v, g] = T[i], dt = t - T[i - 1][0]; if (s < 6) continue; glid = glid === null ? g : glid + (g - glid) * Math.min(1, dt / .04); if (glid > hoy) { hoy = glid; sH = s; } if (glid < lav) { lav = glid; sL = s; } if (Math.abs(v) > fart) fart = Math.abs(v); if (s > sk * .98 && glid < GRENSE.sug) { sug += dt; R.push(s); } if (glid > 5) svimmel += dt; const c = Math.cos(sted(B, s).th); if (!ned && c < -.75 && v > 0) { ned = true; opp++; } else if (c > 0) ned = false; }
  let y = 0; for (const q of B.y) if (q > y) y = q; return { hoyest: hoy, lavest: lav, sH, sL, sug, fart, svimmel, loop: opp, hoyde: y, lengde: B.L };
}
// Hvor mye som mangler når den ikke kommer over: høyden på toppen minus det farten rakk til
export function mangler(B, R) { let sM = 0; for (const q of R.T) if (q[1] > sM) sM = q[1]; const a = sted(B, sM); let y = a.y; for (let i = a.i; i < B.n; i++) { if (B.y[i] > y) y = B.y[i]; else if (B.y[i] < y - .3) break; } return { s: sM, x: a.x, y: a.y, h: Math.max(.1, y - a.y) }; }

// ---------- stolpene ----------
// Stålrør med vegg på en førtidel av bredden, leddet i begge ender: skinna holder toppen sidelengs. Lange stolper knekker ut, korte flyter
export const STAAL = { E: 2.1e11, fy: 2.35e8, rho: 7850 }, SKINNE = 260, TOG = 3 * VOGN, ROR = [.08, .5];
export const ror = D => { const t = D / 40, d = D - 2 * t; return { A: Math.PI / 4 * (D * D - d * d), I: Math.PI / 64 * (D ** 4 - d ** 4) }; };
export const taaler = (D, L) => { const { A, I } = ror(D); return Math.min(Math.PI ** 2 * STAAL.E * I / (L * L), STAAL.fy * A); };
// Stolper fra banen og ned, men ikke der den henger opp ned, og ikke gjennom et spor som går rett under
export function stolper(K) {
  const S = []; let nx = 5; for (let i = 0; i < K.n; i++) { if (K.s[i] < nx) continue; if (Math.cos(K.th[i]) < .45 || K.y[i] < 2.4) continue; let fri = true; for (let j = 0; j < K.n; j += 3) if (Math.abs(K.x[j] - K.x[i]) < 1.1 && K.y[j] < K.y[i] - 1.5) { fri = false; break; } if (!fri || S.some(q => Math.abs(q.x - K.x[i]) < 3.2)) continue; S.push({ x: K.x[i], y: K.y[i], s: K.s[i], L: K.y[i] - .5 }); nx = K.s[i] + 6.5; }
  return S;
}
// Den tynneste som er nok når den verste skal være høyst så mye brukt. Lasten fra toget er den samme for alle tykkelser, så den regnes bare én gang
export function passe(K, R, S, brukt = .6) {
  const F = belast(K, R, S, .3).F, L = S.map((q, i) => ((i < S.length - 1 ? S[i + 1].s : K.L) - (i ? S[i - 1].s : 0)) / 2 * SKINNE * G0); let D = .12; for (; D < ROR[1]; D += .01) { const A = ror(D).A; if (S.every((q, i) => L[i] + STAAL.rho * A * q.L * G0 / 2 + F[i] <= brukt * taaler(D, q.L))) break; } return +D.toFixed(3);
}
// Toget og skinna fordeles på stolpen foran og den bak. Gir hvor mye hver av dem får på det meste, og når den første gir etter
export function belast(K, R, S, D) {
  const n = S.length, N0 = new Float64Array(n), N = new Float64Array(n), Ft = new Float64Array(n), T = S.map(q => taaler(D, q.L)); let ryk = null, kg = 0; const A = ror(D).A; for (let i = 0; i < n; i++) { const a = i ? S[i - 1].s : 0, b = i < n - 1 ? S[i + 1].s : K.L; N0[i] = SKINNE * G0 * (b - a) / 2 + STAAL.rho * A * S[i].L * G0 / 2; N[i] = N0[i]; kg += STAAL.rho * A * S[i].L; }
  let j = 0; for (const [t, s, , g] of R.T) { while (j < n - 1 && S[j + 1].s < s) j++; while (j > 0 && S[j].s > s) j--; if (!n || s < S[0].s || j >= n - 1) continue; const u = (s - S[j].s) / (S[j + 1].s - S[j].s), F = TOG * G0 * Math.max(0, g) * Math.abs(Math.cos(sted(K, s).th)); for (const [i, w] of [[j, 1 - u], [j + 1, u]]) { const q = N0[i] + F * w; if (q > N[i]) { N[i] = q; Ft[i] = F * w; } if (!ryk && q > T[i]) ryk = { i, t, s, N: q, L: S[i].L, g }; } }
  let verst = 0, hvem = -1; for (let i = 0; i < n; i++) if (N[i] / T[i] > verst) { verst = N[i] / T[i]; hvem = i; } for (let i = 0; i < n && !ryk; i++) if (N0[i] > T[i]) ryk = { i, t: 0, s: S[i].s, N: N0[i], L: S[i].L, g: 1 }; return { N, T, N0, F: Ft, ryk, verst, hvem, kg };
}

// ---------- glatt den ut ----------
// Flytter knutene dit tallene blir snillere, litt om gangen. Ingen har fortalt den at en loop skal være en dråpe
export class Glatter {
  constructor(P, { maks = GRENSE.god, min = -.9, fra = 0 } = {}) { this.P0 = P.map(p => [...p]); this.P = P.map(p => [...p]); this.maks = maks; this.min = min; this.m = P.map(() => [0, 0]); this.n2 = P.map(() => [0, 0]); this.i = 0; this._ny(); this.forst = this.R.hoyest; let j = STASJON.length; while (j < P.length - 2 && this.B.s[this.B.kn[j]] < this.R.sk) j++; this.fra = Math.max(STASJON.length, j - (min > 0 ? 4 : 1)); this.vn = min > 0 ? 5 : 1.6; this.tak = this.P[Math.max(this.fra - 1, 0)][1]; for (const p of P) this.tak = Math.max(this.tak, p[1]); this.til = P.length - (paaBakken(this.B) ? 2 : 0); if (fra) this.fra = Math.max(this.fra, fra); }
  _ny() { this.B = kurve(this.P); this.R = tur(this.B); this.V2 = Float64Array.from(this.B.x, (_, i) => { const v = this.R.vs[i]; return Number.isFinite(v) ? v * v + 2 * G0 * this.B.y[i] : NaN; }); }
  // Straffen rundt en knute, med farten som følger høyden
  _lokal(j) {
    const a = Math.max(0, j - 5), b = Math.min(this.P.length, j + 6), Q = this.P.slice(a, b), C = kurve(Q, .6), j0 = this.B.kn[a], j1 = this.B.kn[b - 1]; let E = 0, k0 = null; const u0 = 1.2, uN = C.L - 1.2;
    for (let i = 0; i < C.n; i++) { if (C.s[i] < u0 && a > 0 || C.s[i] > uN && b < this.P.length) continue; const e = this.V2[Math.round(j0 + (j1 - j0) * C.s[i] / C.L)]; if (!(e > 0)) continue; const v2 = Math.max(1, e - 2 * G0 * C.y[i]), g = v2 * C.k[i] / G0 + Math.cos(C.th[i]), o = Math.max(0, g - this.maks), n = Math.max(0, this.min - g); E += (o * o + this.vn * n * n) * .6; if (k0 !== null) E += 60 * (C.k[i] - k0) ** 2 / .6; k0 = C.k[i]; if (C.y[i] < BUNN) E += 9 * (BUNN - C.y[i]) ** 2; }
    const p = this.P[j], q = this.P0[j], f = this.P[j - 1], e = this.P[j + 1] || p, d = Math.hypot(p[0] - f[0], p[1] - f[1]) - Math.hypot(e[0] - p[0], e[1] - p[1]); return E + .006 * ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) + (e === p ? 0 : .05 * d * d) + 9 * Math.max(0, p[1] - this.tak) ** 2;
  }
  steg() {
    const { P } = this, h = .03, fast = this.fra, D = P.map(() => [0, 0]); for (let j = fast; j < this.til; j++) for (const d of [0, 1]) { const p = P[j][d]; P[j][d] = p + h; const a = this._lokal(j); P[j][d] = p - h; const b = this._lokal(j); P[j][d] = p; D[j][d] = (a - b) / 2 / h; }
    this.i++; for (let j = fast; j < this.til; j++) { const g = D[j], l = Math.hypot(...g); for (const d of [0, 1]) { const x = l > 40 ? g[d] * 40 / l : g[d]; this.m[j][d] = .85 * this.m[j][d] + .15 * x; this.n2[j][d] = .95 * this.n2[j][d] + .05 * x * x; P[j][d] -= .2 * this.m[j][d] / (1 - .85 ** this.i) / (Math.sqrt(this.n2[j][d] / (1 - .95 ** this.i)) + .15); } P[j] = inne(P[j]); }
    this._ny(); return this.ferdig = this.i > 160 || (this.i > 12 && this.R.hoyest <= this.maks + .12 && this.R.lavest >= this.min - (this.min > 0 ? .1 : .15));
  }
}
