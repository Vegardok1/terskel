// Hva ting klinger i. Formen og materialet bestemmer svingningene: K·φ = ω²·M·φ, med samme trekanter som spenningen regnes med.
// Kontrollert mot håndboka i test/tone.mjs: fri stav 3,5608·√(EI/ρA)/L², innspent stav 0,5596·√(EI/ρA)/L².
import * as G from './geom.js';

// Hvor mye av svingningen som går tapt per runde (tapsfaktor). Glass og stål synger, akryl sier klakk.
const TAP = { glass: .0009, staal: .0005, gran: .009, betong: .012, is: .004, akryl: .035, pla: .03, pepperkake: .09 };
const NOTER = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B', 'H']; // norsk: H er hvit tangent, B er svart

export const midi = hz => 69 + 12 * Math.log2(hz / 440), hzFor = m => 440 * 2 ** ((m - 69) / 12);
export function note(hz) { const m = midi(hz), n = Math.round(m); return { n, navn: NOTER[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1), cent: Math.round((m - n) * 100) }; }
export const cent = (hz, mal) => 1200 * Math.log2(hz / mal);

// De laveste svingningene til en form. fast: [{x, y, stiv}] i formens egne koordinater, der den sitter fast (stiv: kan ikke svinge om punktet).
// Gir [{ lam, u }] der ω² = lam·E/ρ, og u er bevegelsen, normert så ∫u² = 1.
export function svingninger(f, { antall = 6, fast = [] } = {}) {
  const n = f.n, N = 2 * n, { x, y, m1, mx, my, cx, cy, area: A, J } = f, naer = (p, r = 0) => { let b = 0, bd = Infinity; for (let i = 0; i < n; i++) { const d = Math.abs(Math.hypot(x[i] - p.x, y[i] - p.y) - r); if (d < bd) { bd = d; b = i; } } return b; };
  const C = []; for (const p of fast) { const i = naer(p); C.push([i, 0], [i, 1]); if (p.stiv) { const j = naer({ x: x[i], y: y[i] }, Math.max(p.r || 0, 2.2 * f.h)); if (j !== i) C.push([j, 0], [j, 1]); } }
  const pendel = C.length === 2, px = pendel ? x[C[0][0]] : cx, py = pendel ? y[C[0][0]] : cy, prikk = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; };
  // Ta ut den stive bevegelsen som er igjen: alt når den henger fritt, svingen om bolten når den har én bolt
  const stiv = v => {
    let ux = 0, uy = 0, r = 0; if (!C.length) { for (let i = 0; i < n; i++) { ux += m1[i] * v[2 * i]; uy += m1[i] * v[2 * i + 1]; } ux /= A; uy /= A; for (let i = 0; i < n; i++) r += (mx[i] - cx * m1[i]) * v[2 * i + 1] - (my[i] - cy * m1[i]) * v[2 * i]; r /= J; }
    else if (pendel) { for (let i = 0; i < n; i++) r += (mx[i] - px * m1[i]) * v[2 * i + 1] - (my[i] - py * m1[i]) * v[2 * i]; r /= J + A * ((cx - px) ** 2 + (cy - py) ** 2); } else return v;
    for (let i = 0; i < n; i++) { v[2 * i] -= ux - r * (y[i] - py); v[2 * i + 1] -= uy + r * (x[i] - px); } return v;
  };
  const R = pendel ? 2 : 3, Rv = (k, i, d) => (k < 2 ? (k === d ? 1 : 0) : d ? x[i] - cx : -(y[i] - cy)), Z = C.map(([i, d]) => { const v = new Float64Array(N); v[2 * i + d] = 1; return f.los(v); }), q = C.length;
  const S = q ? Array.from({ length: q + R }, (_, a) => Array.from({ length: q + R }, (_, b) => (a < q && b < q ? Z[b][2 * C[a][0] + C[a][1]] : a < q ? Rv(b - q, ...C[a]) : b < q ? Rv(a - q, ...C[b]) : 0))) : null;
  const ned = new Float64Array(N), baklengs = v => { // K⁻¹·M·v med det som sitter fast
    f.masse(v, ned); const u = Float64Array.from(ned); f.los(u); if (q) { const h = new Array(q + R).fill(0); for (let a = 0; a < q; a++) h[a] = -u[2 * C[a][0] + C[a][1]]; for (let i = 0; i < n; i++) { h[q] -= ned[2 * i]; h[q + 1] -= ned[2 * i + 1]; if (R > 2) h[q + 2] -= (x[i] - cx) * ned[2 * i + 1] - (y[i] - cy) * ned[2 * i]; } const l = gauss(S, h); for (let a = 0; a < q; a++) { const z = Z[a], c = l[a]; for (let i = 0; i < N; i++) u[i] += c * z[i]; } for (let i = 0; i < n; i++) { u[2 * i] += l[q] - (R > 2 ? l[q + 2] * (y[i] - cy) : 0); u[2 * i + 1] += l[q + 1] + (R > 2 ? l[q + 2] * (x[i] - cx) : 0); } } return stiv(u);
  };
  // Lanczos med full opprydding: et trettitalls løsninger gir de laveste svingningene med mange sifre
  const kk = Math.min(Math.max(26, 4 * antall + 10), N - 4), V = [], MV = [], al = [], be = []; let v = new Float64Array(N); for (let i = 0; i < n; i++) { const a = (x[i] - cx) / f.h, b = (y[i] - cy) / f.h; v[2 * i] = Math.sin(1.7 * a + .3) + .4 * Math.cos(.61 * b); v[2 * i + 1] = Math.cos(1.3 * a + .5 * b) + .5 * Math.sin(.37 * a); } v = baklengs(stiv(v));
  for (let k = 0; k < kk; k++) { const mv = f.masse(v, new Float64Array(N)), l = Math.sqrt(prikk(v, mv)); if (!(l > 0) || (k && l < 1e-11 * Math.abs(al[0]))) break; if (k) be.push(l); for (let i = 0; i < N; i++) { v[i] /= l; mv[i] /= l; } V.push(v); MV.push(mv); const w = baklengs(v); al.push(prikk(w, mv)); for (let o = 0; o < 2; o++) for (let j = V.length - 1; j >= 0; j--) { const c = prikk(w, MV[j]), vj = V[j]; for (let i = 0; i < N; i++) w[i] -= c * vj[i]; } v = w; }
  const { d, Q } = jacobi(al, be), ut = d.map((e, i) => [e, i]).filter(([e]) => e > 0).sort((a, b) => b[0] - a[0]).slice(0, antall);
  return ut.map(([e, i]) => { const u = new Float64Array(N); for (let j = 0; j < V.length; j++) { const c = Q[j][i], vj = V[j]; for (let k = 0; k < N; k++) u[k] += c * vj[k]; } return { lam: 1 / e, u }; });
}
function gauss(S, h) { const n = h.length, A = S.map((r, i) => [...r, h[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; if (!A[i][i]) continue; for (let k = i + 1; k < n; k++) { const m = A[k][i] / A[i][i]; if (m) for (let j = i; j <= n; j++) A[k][j] -= m * A[i][j]; } } const u = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * u[j]; u[i] = A[i][i] ? s / A[i][i] : 0; } return u; }
function jacobi(a, b) { // egenverdiene til en liten, symmetrisk matrise med tre diagonaler
  const n = a.length, M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? a[i] : Math.abs(i - j) === 1 ? b[Math.min(i, j)] : 0))), Q = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
  for (let s = 0; s < 60; s++) { let av = 0, di = 0; for (let i = 0; i < n; i++) { di += M[i][i] ** 2; for (let j = 0; j < i; j++) av += M[i][j] ** 2; } if (av <= 1e-26 * di) break; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { const g = M[p][q]; if (!g) continue; const t = (M[q][q] - M[p][p]) / (2 * g), h = Math.sign(t || 1) / (Math.abs(t) + Math.hypot(1, t)), c = 1 / Math.hypot(1, h), z = h * c; for (let k = 0; k < n; k++) { const u = M[k][p], w = M[k][q]; M[k][p] = c * u - z * w; M[k][q] = z * u + c * w; } for (let k = 0; k < n; k++) { const u = M[p][k], w = M[q][k]; M[p][k] = c * u - z * w; M[q][k] = z * u + c * w; } for (let k = 0; k < n; k++) { const u = Q[k][p], w = Q[k][q]; Q[k][p] = c * u - z * w; Q[k][q] = z * u + c * w; } } }
  return { d: M.map((r, i) => r[i]), Q };
}

// Det som holder tingen fast til veggen eller noe som står fast. Tau og det den ligger på, lar den klinge.
export function festene(w, t) { return w.ledd.filter(l => l.type !== 'tau' && (l.a === t || l.b === t) && !(l.a === t ? l.b : l.a)?.dyn).map(l => { const p = w._lok(t, [l.x, l.y]); return { x: p[0], y: p[1], stiv: l.type === 'feste', r: w.boltR * 1.9 }; }); }

// Klangen til en ting i verdenen: { hz: [grunntone, overtoner …], modi, tau: [sekunder] }. Husker svaret til formen eller festene endrer seg.
export function klang(w, t, antall = 6) {
  if (!t?.fem) return null; const F = festene(w, t), id = F.map(p => [p.x, p.y].map(v => (v / w.bredde).toFixed(4)) + (p.stiv ? 's' : '')).join(';'); if (t._klang?.id === id && t._klang.fem === t.fem) return t._klang;
  const modi = svingninger(t.fem, { antall, fast: F }), c = t.mat.E / t.mat.rho, hz = modi.map(m => Math.sqrt(m.lam * c) / (2 * Math.PI)), tap = TAP[t.mat.id] ?? .02; return (t._klang = { id, fem: t.fem, modi, hz, tau: hz.map(f => Math.min(3.2, 1 / (Math.PI * f * tap))), fast: F.length });
}
// Et slag i punktet (x, y) i tingens egne koordinater: hvor sterkt hver deltone svarer. Der en svingning står stille, høres den ikke.
export function slag(t, k, x, y, hard = 1) {
  const f = t.fem, i = f._naermest({ x, y }); let nx = 0, ny = 1, bd = Infinity; for (let e = 0; e < f.edges.length; e += 3) { const a = f.edges[e], c = f.edges[e + 1], b = f.edges[e + 2], d = Math.hypot(f.x[c] - x, f.y[c] - y); if (d < bd) { bd = d; const l = Math.hypot(f.x[b] - f.x[a], f.y[b] - f.y[a]) || 1; nx = (f.y[b] - f.y[a]) / l; ny = -(f.x[b] - f.x[a]) / l; } }
  const A = k.modi.map((m, j) => { const g = m.u[2 * i] * nx + m.u[2 * i + 1] * ny, h = k.hz[j]; return g * (h / k.hz[0]) ** -.3 * Math.exp(-((h / (5200 * hard)) ** 2) * .5 - (h / k.hz[0] - 1) * .055 / hard); }), m = Math.max(...A.map(Math.abs)) || 1; return A.map(a => a / m);
}
// Øret hører fra rundt 20 Hz til 16 000 Hz. Utenfor det flyttes tonen hele oktaver, så du hører den likevel. Gir antall oktaver opp (eller ned).
export function oktaver(hz) { let o = 0; while (hz * 2 ** o < 70) o++; while (hz * 2 ** o > 7000) o--; return o; }
// Hvor høy (tykk) en fri, rett stav må være for å klinge i hz
export const stavhoyde = (hz, L, mat) => hz * L * L / (3.5608 * Math.sqrt(mat.E / mat.rho / 12));
export const stavlengde = (hz, h, mat) => Math.sqrt(3.5608 * h * Math.sqrt(mat.E / mat.rho / 12) / hz);
