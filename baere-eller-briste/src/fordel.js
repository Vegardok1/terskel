// Fordeler kreftene slik et elastisk system gjør det. Fysikkmotoren behandler tingene som stive, og da finnes det
// uendelig mange måter å fordele lasten på når noe hviler på tre støtter. Naturen velger den som gir minst energi
// i materialet (Castigliano). Her løses nettopp det, med to regler: kontakter kan bare dytte, og friksjonen har en grense.

const enhet = (d, l) => { // forhåndsregnet svar på en enhetslast på en del
  const f = d.fem, q = f.h * .3, qx = Math.round(l.x / q) * q, qy = Math.round(l.y / q) * q, key = `${Math.round(l.x / q)},${Math.round(l.y / q)},${l.fx},${l.fy},${l.m || 0},${l.inni ? 1 : 0},${(l.w / q) | 0}`, C = f._enhet || (f._enhet = new Map());
  let e = C.get(key); if (e) { C.delete(key); C.set(key, e); return e; }
  const tmp = f._tmp || (f._tmp = new Float64Array(2 * f.n)); tmp.fill(0); f.spread({ ...l, x: qx, y: qy }, tmp); const i = [], v = []; for (let k = 0; k < tmp.length; k++) if (tmp[k]) { i.push(k); v.push(tmp[k]); }
  e = { i: Int32Array.from(i), v: Float64Array.from(v), u: f.solve([{ ...l, x: qx, y: qy }]).u }; C.set(key, e); if (C.size > 90) C.delete(C.keys().next().value); return e;
};

// kon: [{a, b, x, y, nx, ny, fn, ft, mu, slag: 'k'|'bolt'|'feste'|'tau'}]. Kraften virker på b. dyn(ting) sier om den kan flytte seg.
// Endrer fn, ft (og m for feste) til den elastiske fordelingen. Rører ingenting hvis noe ikke går opp.
export function fordel(kon, w) {
  // Del opp i øyer som henger sammen
  const par = new Map(), finn = t => { let r = t; while (par.get(r) !== r) r = par.get(r); while (par.get(t) !== r) { const n = par.get(t); par.set(t, r); t = n; } return r; }, dyn = t => t && t.dyn;
  for (const k of kon) { for (const t of [k.a, k.b]) if (dyn(t) && !par.has(t)) par.set(t, t); if (dyn(k.a) && dyn(k.b)) par.set(finn(k.a), finn(k.b)); }
  const oy = new Map(); for (const k of kon) { const t = dyn(k.a) ? k.a : dyn(k.b) ? k.b : null; if (!t) continue; const r = finn(t); (oy.get(r) || oy.set(r, []).get(r)).push(k); }
  let n = 0; for (const [r, ks] of oy) { const ting = [...par.keys()].filter(t => finn(t) === r); if (ks.length <= 44 && ting.length <= 16 && ting.some(t => t.fem) && !ting.some(t => t.tann) /* hjul som går rundt, er sjelden holdt på mer enn én måte */ && en(ks, ting, w)) n++; } return n;
}

function en(ks, ting, w) {
  const nr = new Map(ting.map((t, i) => [t, i])), raw = []; // rå ukjente: {k, dx, dy, m}
  ks.forEach(k => { k._r = raw.length; if (k.slag === 'tau') raw.push({ k, dx: k.nx, dy: k.ny, v: k.fn }); else if (k.slag === 'k') raw.push({ k, dx: k.nx, dy: k.ny, v: k.fn }, { k, dx: -k.ny, dy: k.nx, v: k.ft }); else { raw.push({ k, dx: 1, dy: 0, v: k.fx }, { k, dx: 0, dy: 1, v: k.fy }); if (k.slag === 'feste') raw.push({ k, dx: 0, dy: 0, m: 1, v: k.m }); } });
  const m = raw.length, nb = ting.length, L = w.bredde; if (m > 96) return false;
  // Likevekt: A·λ skal være det samme som fysikkmotoren fant (da beholdes akselerasjonene)
  const A = new Float64Array(3 * nb * m), side = (t, s, j, r) => { if (!dyn_(t)) return; const o = 3 * nr.get(t), lx = r.k.x - t.x, ly = r.k.y - t.y; A[o * m + j] += s * r.dx; A[(o + 1) * m + j] += s * r.dy; A[(o + 2) * m + j] += s * ((lx * r.dy - ly * r.dx) + (r.m || 0)) / L; };
  raw.forEach((r, j) => { side(r.k.a, -1, j, r); if (r.k.slag === 'tau') { const o = r.k; side({ ...proxy(r.k.b) }, 0, j, r); if (dyn_(o.b)) { const q = 3 * nr.get(o.b), lx = o.x2 - o.b.x, ly = o.y2 - o.b.y; A[q * m + j] += r.dx; A[(q + 1) * m + j] += r.dy; A[(q + 2) * m + j] += (lx * r.dy - ly * r.dx) / L; } } else side(r.k.b, 1, j, r); });
  // Ettergivenhet: forskyvning i retning i av en enhetslast j
  const C = new Float64Array(m * m); let sum = 0, cnt = 0;
  for (const t of ting) if (t.fem) {
    const c = Math.cos(-t.a), s = Math.sin(-t.a), inv = 1 / (t.mat.E * t.t), E = [];
    raw.forEach((r, j) => { for (const [q, sg] of [[r.k.a, -1], [r.k.b, 1]]) if (q === t) { const px = r.k.slag === 'tau' && sg > 0 ? r.k.x2 : r.k.x, py = r.k.slag === 'tau' && sg > 0 ? r.k.y2 : r.k.y, X = px - t.x, Y = py - t.y; const q8 = v => Math.round(v * 64) / 64; E.push([j, sg, enhet(t, { x: c * X - s * Y, y: s * X + c * Y, fx: q8(c * r.dx - s * r.dy), fy: q8(s * r.dx + c * r.dy), m: r.m || 0, w: r.k.w, inni: r.k.slag !== 'k' })]); } });
    for (const [i, si, ei] of E) for (const [j, sj, ej] of E) if (j <= i) { let q = 0; const I = ei.i, V = ei.v, U = ej.u; for (let k = 0; k < I.length; k++) q += V[k] * U[I[k]]; q *= inv * si * sj; C[i * m + j] += q; if (i !== j) C[j * m + i] += q; else { sum += q; cnt++; } }
  }
  if (!cnt || !(sum > 0)) return false; const sc = cnt / sum; for (let i = 0; i < m * m; i++) C[i] *= sc; for (let i = 0; i < m; i++) C[i * m + i] += 3e-4 + (raw[i].dx * raw[i].k.nx + raw[i].dy * raw[i].k.ny ? 0 : 3e-4);
  const rhs0 = new Float64Array(3 * nb); for (let i = 0; i < 3 * nb; i++) for (let j = 0; j < m; j++) rhs0[i] += A[i * m + j] * raw[j].v;
  // Aktivt sett: 0 av, 1 sitter, 2/3 glir i hver sin retning
  // En fjær trekker med en kraft som er gitt av hvor lang den er. Den er med som last, men ikke som noe ukjent
  const gitt = raw.map((r, j) => (r.k.fjaer ? j : -1)).filter(j => j >= 0);
  const st = ks.map(k => k.fjaer ? 0 : (k.slag === 'k' || k.slag === 'tau') ? (k.fn > 0 ? 1 : 0) : 1), lam = new Float64Array(m); let good = false;
  for (let it = 0; it < 9; it++) {
    const P = [], R = [], myk = []; ks.forEach((k, i) => { const r = k._r; if (!st[i]) return; if (k.slag === 'k') { if (st[i] === 1) { P.push([[r, 1]], [[r + 1, 1]]); R.push(r, r + 1); } else { myk.push(P.length + 1); P.push([[r, 1], [r + 1, st[i] === 2 ? k.mu : -k.mu]], [[r + 1, 1]]); R.push(r, r + 1); } } else { const c = k.slag === 'tau' ? 1 : k.slag === 'feste' ? 3 : 2; for (let q = 0; q < c; q++) { P.push([[r + q, 1]]); R.push(r + q); } } });
    const z = P.length, N = z + 3 * nb, K = new Float64Array(N * N), b = new Float64Array(N); if (!z) return false;
    for (let i = 0; i < z; i++) { for (let j = 0; j < z; j++) { let q = 0; for (const [c, v] of P[j]) q += C[R[i] * m + c] * v; K[i * N + j] = q; } for (let e = 0; e < 3 * nb; e++) K[i * N + z + e] = A[e * m + R[i]]; }
    for (const i of myk) K[i * N + i] += 3000; // den som glir, kan så vidt gi etter, ellers går ikke likevekten alltid opp
    for (let e = 0; e < 3 * nb; e++) { for (let j = 0; j < z; j++) { let q = 0; for (const [c, v] of P[j]) q += A[e * m + c] * v; K[(z + e) * N + j] = q; } K[(z + e) * N + z + e] = -1e-9; b[z + e] = rhs0[e]; }
    for (const j of gitt) { for (let i = 0; i < z; i++) b[i] -= C[R[i] * m + j] * raw[j].v; for (let e = 0; e < 3 * nb; e++) b[z + e] -= A[e * m + j] * raw[j].v; }
    if (!lu(K, b, N)) return false; lam.fill(0); for (const j of gitt) lam[j] = raw[j].v; for (let j = 0; j < z; j++) for (const [c, v] of P[j]) lam[c] += b[j] * v;
    let ch = false, big = 0; for (let j = 0; j < m; j++) big = Math.max(big, Math.abs(lam[j]));
    ks.forEach((k, i) => { const r = k._r; if (k.fjaer || (k.slag !== 'k' && k.slag !== 'tau')) return; if (st[i] && lam[r] < -1e-6 * big) { st[i] = 0; ch = true; return; } if (!st[i]) { let g = 0; for (let j = 0; j < m; j++) g += C[r * m + j] * lam[j]; for (let e = 0; e < 3 * nb; e++) g += A[e * m + r] * b[z + e]; if (g < -1e-6 * big && it < 6) { st[i] = 1; ch = true; } return; } if (k.slag === 'k' && st[i] > 1 && it < 6 && Math.abs(lam[r + 1]) < k.mu * lam[r] * .97) { st[i] = 1; ch = true; return; } /* den trengte ikke gli likevel */ if (k.slag === 'k' && st[i] === 1 && Math.abs(lam[r + 1]) > k.mu * lam[r] * 1.0001 + 1e-9 * big) { st[i] = lam[r + 1] > 0 ? 2 : 3; ch = true; } });
    if (!ch) { good = true; break; }
  }
  if (!good) return false;
  // Sjekk at likevekten faktisk holder før noe tas i bruk
  let e2 = 0, r2 = 0; for (let i = 0; i < 3 * nb; i++) { let q = -rhs0[i]; for (let j = 0; j < m; j++) q += A[i * m + j] * lam[j]; e2 += q * q; r2 += rhs0[i] ** 2; } let tot = 0; for (let j = 0; j < m; j++) tot += lam[j] ** 2; if (!(e2 <= 1e-6 * (r2 + tot * 1e-2))) return false;
  for (const k of ks) { const r = k._r; if (k.slag === 'k') { k.fn = Math.max(0, lam[r]); k.ft = lam[r + 1]; } else if (k.fjaer) continue; else if (k.slag === 'tau') k.fn = Math.max(0, lam[r]); else { k.fx = lam[r]; k.fy = lam[r + 1]; if (k.slag === 'feste') k.m = lam[r + 2]; } }
  return true;
}
const dyn_ = t => t && t.dyn, proxy = () => ({});

function lu(K, b, n) {
  for (let c = 0; c < n; c++) {
    let p = c, v = Math.abs(K[c * n + c]); for (let r = c + 1; r < n; r++) { const q = Math.abs(K[r * n + c]); if (q > v) { v = q; p = r; } } if (v < 1e-13) return false;
    if (p !== c) { for (let k = c; k < n; k++) { const t = K[c * n + k]; K[c * n + k] = K[p * n + k]; K[p * n + k] = t; } const t = b[c]; b[c] = b[p]; b[p] = t; }
    const d = 1 / K[c * n + c]; for (let r = c + 1; r < n; r++) { const f = K[r * n + c] * d; if (f) { for (let k = c + 1; k < n; k++) K[r * n + k] -= f * K[c * n + k]; b[r] -= f * b[c]; } }
  }
  for (let r = n - 1; r >= 0; r--) { let q = b[r]; for (let k = r + 1; k < n; k++) q -= K[r * n + k] * b[k]; b[r] = q / K[r * n + r]; if (!Number.isFinite(b[r])) return false; } return true;
}
