// «Slank den»: fjerner stoffet som gjør minst nytte, litt og litt, til det som er igjen, bærer lasten så vidt med god margin.
// Metoden heter BESO (toveis evolusjonær optimering). Den er i slekt med hvordan bein vokser: det som brukes, blir, resten forsvinner.
// Kjernen er en frittstående funksjon, så den kan kjøre i en egen tråd uten å laste noe.
import * as G from './geom.js';

export function kjerne() {
  // inn: { nx, ny, c, x0, y0, med: Uint8Array (nx·ny, 1 = del av formen), laster, nu, ft, fc, fy, t, grense, er, rmin }
  const nodeNr = (i, j, nx, ny, ned) => (ned ? i * (ny + 1) + j : j * (nx + 1) + i);
  function ke(nu) { // firkant med fire hjørner, plan spenning, E = t = 1 (størrelsen forsvinner i 2D)
    const k = [1 / 2 - nu / 6, 1 / 8 + nu / 8, -1 / 4 - nu / 12, -1 / 8 + 3 * nu / 8, -1 / 4 + nu / 12, -1 / 8 - nu / 8, nu / 6, 1 / 8 - 3 * nu / 8], r = [[0, 1, 2, 3, 4, 5, 6, 7], [1, 0, 7, 6, 5, 4, 3, 2], [2, 7, 0, 5, 6, 3, 4, 1], [3, 6, 5, 0, 7, 2, 1, 4], [4, 5, 6, 7, 0, 1, 2, 3], [5, 4, 3, 2, 1, 0, 7, 6], [6, 3, 4, 1, 2, 7, 0, 5], [7, 2, 1, 4, 3, 6, 5, 0]]; return r.map(q => q.map(i => k[i] / (1 - nu * nu)));
  }
  return function start(p) {
    const { nx, ny, c, med, nu } = p, ned = ny <= nx, ne = nx * ny, nn = (nx + 1) * (ny + 1), n = 2 * nn, bw = 2 * ((ned ? ny : nx) + 2) + 1, KE = ke(nu), K = new Float64Array(n * (bw + 1)), F = new Float64Array(n), u = new Float64Array(n), x = Uint8Array.from(med), fast = new Uint8Array(ne), dof = new Int32Array(ne * 8);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = i + j * nx, q = [nodeNr(i, j, nx, ny, ned), nodeNr(i + 1, j, nx, ny, ned), nodeNr(i + 1, j + 1, nx, ny, ned), nodeNr(i, j + 1, nx, ny, ned)]; q.forEach((v, k) => { dof[e * 8 + 2 * k] = 2 * v; dof[e * 8 + 2 * k + 1] = 2 * v + 1; }); }
    const ex = e => p.x0 + (e % nx + .5) * c, ey = e => p.y0 + (Math.floor(e / nx) + .5) * c, nX = new Float64Array(nn), nY = new Float64Array(nn), m = new Float64Array(nn); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const v = nodeNr(i, j, nx, ny, ned); nX[v] = p.x0 + i * c; nY[v] = p.y0 + j * c; }
    // Laster på knutene, og stoffet rundt dem får aldri forsvinne
    const paaF = l => { const r = Math.max(l.w || 0, c * 1.3); let S = 0; const I = []; for (let e = 0; e < ne; e++) if (med[e]) { const d = Math.hypot(ex(e) - l.x, ey(e) - l.y); if (d < Math.max(r + c * .9, 2.1 * c, l.vern || 0)) fast[e] = 1; } for (let g = r, k = 0; k < 6 && !I.length; k++, g *= 1.6) { S = 0; const sett = new Set(); for (let e = 0; e < ne; e++) if (med[e]) for (let q = 0; q < 4; q++) { const v = dof[e * 8 + 2 * q] >> 1; if (sett.has(v)) continue; const d = ((nX[v] - l.x) ** 2 + (nY[v] - l.y) ** 2) / (g * g); if (d < 1) { sett.add(v); I.push([v, 1 - d]); S += 1 - d; } } } let mx = 0, my = 0, rr = 0; for (const q of I) { q[1] /= S; mx += q[1] * nX[q[0]]; my += q[1] * nY[q[0]]; } for (const [v, w] of I) rr += w * ((nX[v] - mx) ** 2 + (nY[v] - my) ** 2); const M = (l.x - mx) * l.fy - (l.y - my) * l.fx + (l.m || 0), k = rr > 1e-18 ? M / rr : 0; for (const [v, w] of I) { F0[2 * v] += w * (l.fx - k * (nY[v] - my)); F0[2 * v + 1] += w * (l.fy + k * (nX[v] - mx)); } };
    const F0 = new Float64Array(n); for (const l of p.laster) paaF(l); const sp = e => e - e % nx + nx - 1 - e % nx; if (p.sym) for (let e = 0; e < ne; e++) if (fast[e]) fast[sp(e)] = med[sp(e)];
    // Vekter for å jevne ut følsomheten: styrer hvor tynne deler som får lov til å bli
    const R = Math.ceil(p.rmin), W = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const w = p.rmin - Math.hypot(i, j); if (w > 0) W.push([i, j, w]); }
    const a = new Float64Array(ne), af = new Float64Array(ne), forr = new Float64Array(ne), sig = new Float64Array(ne); let total = 0; for (let e = 0; e < ne; e++) total += med[e]; let V = 1, runde = 0, rolig = 0, stopp = false;
    function regn() {
      K.fill(0); const E0 = 1e-5; for (let e = 0; e < ne; e++) if (med[e]) { const s = x[e] ? 1 : E0, o = e * 8; for (let i = 0; i < 8; i++) { const r = dof[o + i]; for (let j = 0; j < 8; j++) { const q = dof[o + j]; if (q <= r) K[r * (bw + 1) + q - r + bw] += s * KE[i][j]; } } }
      // Det som mangler på likevekt, er tyngden (eller akselerasjonen) og fordeles på massen
      m.fill(0); let A = 0, sx = 0, sy = 0; for (let e = 0; e < ne; e++) if (x[e]) { A++; for (let k = 0; k < 4; k++) m[dof[e * 8 + 2 * k] >> 1] += .25; } for (let v = 0; v < nn; v++) { sx += m[v] * nX[v]; sy += m[v] * nY[v]; } sx /= A; sy /= A; let J = 0, fx = 0, fy = 0, M = 0; for (let v = 0; v < nn; v++) { J += m[v] * ((nX[v] - sx) ** 2 + (nY[v] - sy) ** 2); fx += F0[2 * v]; fy += F0[2 * v + 1]; M += (nX[v] - sx) * F0[2 * v + 1] - (nY[v] - sy) * F0[2 * v]; } for (let v = 0; v < nn; v++) { F[2 * v] = F0[2 * v] - m[v] * (fx / A - M / J * (nY[v] - sy)); F[2 * v + 1] = F0[2 * v + 1] - m[v] * (fy / A + M / J * (nX[v] - sx)); }
      let p0 = -1, p1 = 0, b = -1; for (let e = 0; e < ne; e++) if (fast[e] && x[e]) { if (p0 < 0) p0 = dof[e * 8] >> 1; const v = dof[e * 8] >> 1, d = Math.hypot(nX[v] - nX[p0], nY[v] - nY[p0]); if (d > b) { b = d; p1 = v; } } const lodd = Math.abs(nX[p1] - nX[p0]) > Math.abs(nY[p1] - nY[p0]) ? 1 : 0; for (const d of [2 * p0, 2 * p0 + 1, 2 * p1 + lodd]) K[d * (bw + 1) + bw] += 1e6;
      const B = bw + 1; for (let i = 0; i < n; i++) if (!K[i * B + bw]) { K[i * B + bw] = 1; F[i] = 0; }
      for (let i = 0; i < n; i++) { const j0 = Math.max(0, i - bw), ri = i * B + bw - i; let d = K[ri + i]; for (let j = j0; j < i; j++) { let q = K[ri + j]; const rj = j * B + bw - j; for (let k = Math.max(j0, j - bw); k < j; k++) q -= K[ri + k] * K[rj + k]; if (q !== 0) { q *= K[rj + j]; K[ri + j] = q; d -= q * q; } } K[ri + i] = d > 0 ? 1 / Math.sqrt(d) : 0; }
      for (let i = 0; i < n; i++) { const ri = i * B + bw - i; let q = F[i]; for (let k = Math.max(0, i - bw); k < i; k++) q -= K[ri + k] * u[k]; u[i] = q * K[ri + i]; } for (let i = n - 1; i >= 0; i--) { const ri = i * B + bw - i, q = u[i] *= K[ri + i]; for (let k = Math.max(0, i - bw); k < i; k++) u[k] -= K[ri + k] * q; }
      // Følsomhet (energi per bit) og hvor nær brudd hver bit er
      const D = 1 / (1 - nu * nu), g = 1 / (2 * c); let S = []; for (let e = 0; e < ne; e++) { a[e] = 0; sig[e] = 0; if (!med[e]) continue; const o = e * 8, U = [0, 1, 2, 3, 4, 5, 6, 7].map(k => u[dof[o + k]]); let en = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) en += U[i] * KE[i][j] * U[j]; if (x[e]) { a[e] = en / 2; const xx = g * (-U[0] + U[2] + U[4] - U[6]), yy = g * (-U[1] - U[3] + U[5] + U[7]), xy = g * (-U[0] - U[2] + U[4] + U[6] - U[1] + U[3] + U[5] - U[7]), q = D / p.t, s1 = q * (xx + nu * yy), s2 = q * (yy + nu * xx), s3 = q * (1 - nu) / 2 * xy, m0 = (s1 + s2) / 2, r = Math.hypot((s1 - s2) / 2, s3), A1 = m0 + r, A2 = m0 - r; sig[e] = p.fy ? Math.sqrt(A1 * A1 - A1 * A2 + A2 * A2) / p.fy : A2 >= 0 ? A1 / p.ft : A1 <= 0 ? -A2 / p.fc : A1 / p.ft - A2 / p.fc; if (!fast[e]) S.push(sig[e]); } }
      S.sort((p, q) => q - p); return S[Math.floor(S.length * .0015)] || 0;
    }
    // Henger alle lastpunktene fortsatt sammen gjennom stoff?
    const gml = new Uint8Array(ne), sett = new Uint8Array(ne); let sist = null; function henger() { let s = -1; for (let e = 0; e < ne && s < 0; e++) if (fast[e]) s = e; if (s < 0) return true; sett.fill(0); const k = [s]; sett[s] = 1; while (k.length) { const e = k.pop(), i = e % nx; for (const f of [i ? e - 1 : -1, i < nx - 1 ? e + 1 : -1, e - nx, e + nx]) if (f >= 0 && f < ne && x[f] && !sett[f]) { sett[f] = 1; k.push(f); } } for (let e = 0; e < ne; e++) if (fast[e] && !sett[e]) return false; for (let e = 0; e < ne; e++) if (x[e] && !sett[e]) x[e] = 0; return true; }
    function steg() {
      const bruk = regn(); if (runde && bruk > p.grense && !stopp) stopp = true;
      for (let e = 0; e < ne; e++) { af[e] = 0; if (!med[e]) continue; const i = e % nx, j = (e - i) / nx; let s = 0, w = 0; for (const [di, dj, q] of W) { const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; const f = I + J * nx; if (!med[f]) continue; s += q * a[f]; w += q; } af[e] = s / w; if (runde) af[e] = (af[e] + forr[e]) / 2; } if (p.sym) for (let e = 0; e < ne; e++) { const f = sp(e); if (f > e && med[e] && med[f]) af[e] = af[f] = (af[e] + af[f]) / 2; } forr.set(af);
      const VN = stopp ? V : Math.max(p.minst, V * (1 - p.er)), hold = Math.round(VN * total), s = []; let lov = 0; for (let e = 0; e < ne; e++) if (med[e]) { if (fast[e]) lov++; else s.push(af[e]); } s.sort((p, q) => q - p); const th = s[Math.max(0, Math.min(s.length - 1, hold - lov))] || 0; let endret = 0; gml.set(x); for (let e = 0; e < ne; e++) if (med[e]) { const v = fast[e] || af[e] > th ? 1 : 0; if (v !== x[e]) endret++; x[e] = v; }
      if (!henger()) { x.set(gml); if (sist) { stopp = true; rolig++; runde++; return { ...sist, runde, ferdig: true }; } } // gikk den i stykker, er forrige steg svaret
      V = VN; runde++; if (stopp || V <= p.minst) rolig++;
      const felt = new Float32Array(ne); for (let e = 0; e < ne; e++) felt[e] = !med[e] ? NaN : fast[e] ? 1 : Math.max(-1, Math.min(1, Math.log((af[e] + 1e-300) / (th + 1e-300)) * .7)); return sist = { felt, V, bruk, runde, ferdig: rolig > 7 || runde > 110 || (rolig > 2 && !endret) };
    }
    return { steg };
  };
}

// Gjør klar et rutenett for en del. laster er i delens eget koordinatsystem (t.laster).
export function gjorKlar(flate, laster, { t, mat }, { ruter = 5200, kort = 62, grense = .5, er = .03, minst = .06 } = {}) {
  const b = G.bounds(flate), B = b[2] - b[0], H = b[3] - b[1]; let c = Math.sqrt(G.area([[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]]) / ruter); c = Math.max(c, Math.min(B, H) / kort); const nx = Math.max(4, Math.round(B / c)), ny = Math.max(4, Math.round(H / c)); c = Math.max(B / nx, H / ny); const x0 = (b[0] + b[2]) / 2 - nx * c / 2, y0 = (b[1] + b[3]) / 2 - ny * c / 2, med = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) med[i + j * nx] = G.inside(flate, x0 + (i + .5) * c, y0 + (j + .5) * c) ? 1 : 0;
  // Sitter lasten i et boret hull, må hele ringen rundt hullet bli stående
  const vern = l => { const h = flate.slice(1).find(q => G.inRing(q, l.x, l.y)); return h ? Math.max(...h.map(q => Math.hypot(q[0] - l.x, q[1] - l.y))) + Math.max(3.2 * c, Math.sqrt(Math.abs(G.ringArea(h)) / Math.PI) * .7) : 0; };
  // Er både formen og lastene like på hver side, skal svaret også være det
  let ulik = 0, F = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) ulik += med[i + j * nx] !== med[nx - 1 - i + j * nx]; const X = b[0] + b[2], naer = (x, y, sg) => { let fx = 0, fy = 0; for (const l of laster) { const w = Math.exp(-(((sg > 0 ? l.x : X - l.x) - x) ** 2 + (l.y - y) ** 2) / (B * .07) ** 2); fx += w * l.fx * sg; fy += w * l.fy; } return [fx, fy]; }; for (const l of laster) F += Math.hypot(l.fx, l.fy) / 2;
  const sym = ulik < nx * ny * .01 && laster.every(l => { const p = naer(l.x, l.y, 1), q = naer(l.x, l.y, -1); return Math.hypot(p[0] - q[0], p[1] - q[1]) < .12 * F; });
  return { sym, nx, ny, c, x0, y0, med, laster: laster.map(l => ({ x: l.x, y: l.y, fx: l.fx, fy: l.fy, m: l.m || 0, w: l.w || 0, vern: vern(l) })), nu: mat.nu, ft: mat.ft, fc: mat.fc, fy: mat.fy || 0, t, grense, er, minst, rmin: Math.max(2.1, Math.hypot(B, H) * .011 / c) };
}

// Fra rutenettets felt (−1 … 1, NaN utenfor) til en jevn flate, klippet mot den opprinnelige formen.
export function omriss(felt, p, flate, tol) {
  const { nx, ny, c, x0, y0 } = p, w = nx + 4, h = ny + 4, f = new Float32Array(w * h).fill(NaN); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[i + 2 + (j + 2) * w] = felt[i + j * nx];
  for (let r = 0; r < 2; r++) { const g = Float32Array.from(f); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = i + j * w; if (!Number.isNaN(f[k])) continue; let s = 0, n = 0; for (const [a, b, q] of [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1]]) { const v = f[k + a + b * w]; if (!Number.isNaN(v)) { s += v * q; n += q; } } if (n) g[k] = s / n; } f.set(g); }
  for (let k = 0; k < f.length; k++) if (Number.isNaN(f[k])) f[k] = -1; for (let i = 0; i < w; i++) f[i] = f[i + (h - 1) * w] = -1; for (let j = 0; j < h; j++) f[j * w] = f[w - 1 + j * w] = -1;
  const ringer = konturer(f, w, h, i => x0 + (i - 1.5) * c, j => y0 + (j - 1.5) * c).filter(r => r.length > 5).map(jevn);
  const ytre = ringer.filter(r => G.ringArea(r) > 0).sort((a, b) => G.ringArea(b) - G.ringArea(a)), hull = ringer.filter(r => G.ringArea(r) < -c * c * 3); if (!ytre.length) return null; const Y1 = ytre[0], inne = hull.filter(r => G.inRing(Y1, r[0][0], r[0][1])); let ut = [Y1, ...inne].map(r => G.cleanRing(r, Math.max(tol, c * .07))).filter(r => r.length > 2);
  const klippet = G.intersection(ut, [flate], tol).sort((a, b) => G.area(b) - G.area(a)); return klippet[0] || null;
}
// Ringene der et felt skifter fortegn. Ytterringer går mot klokka når Y vokser oppover, hull med klokka.
export function konturer(f, w, h, X, Y) {
  // Marsjerende ruter: bit for bit av grensen der feltet er null, koblet til ringer
  const neste = new Map(), pt = new Map(), kant = (i, j, d) => (i + j * w) * 2 + d, P = (k) => pt.get(k), punkt = (i, j, d) => { const k = kant(i, j, d); if (!pt.has(k)) { const a = f[i + j * w], b = d ? f[i + (j + 1) * w] : f[i + 1 + j * w], q = a / (a - b); pt.set(k, d ? [X(i), Y(j + q)] : [X(i + q), Y(j)]); } return k; }, seg = (a, b) => neste.set(a, b);
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const A = f[i + j * w] > 0, B = f[i + 1 + j * w] > 0, C = f[i + 1 + (j + 1) * w] > 0, D = f[i + (j + 1) * w] > 0, s = A | B << 1 | C << 2 | D << 3; if (!s || s === 15) continue; const n = () => punkt(i, j, 0), o = () => punkt(i + 1, j, 1), t = () => punkt(i, j + 1, 0), v = () => punkt(i, j, 1), midt = f[i + j * w] + f[i + 1 + j * w] + f[i + 1 + (j + 1) * w] + f[i + (j + 1) * w] > 0;
    switch (s) { case 1: seg(n(), v()); break; case 2: seg(o(), n()); break; case 3: seg(o(), v()); break; case 4: seg(t(), o()); break; case 6: seg(t(), n()); break; case 7: seg(t(), v()); break; case 8: seg(v(), t()); break; case 9: seg(n(), t()); break; case 11: seg(o(), t()); break; case 12: seg(v(), o()); break; case 13: seg(n(), o()); break; case 14: seg(v(), n()); break; case 5: if (midt) { seg(n(), o()); seg(t(), v()); } else { seg(n(), v()); seg(t(), o()); } break; case 10: if (midt) { seg(v(), n()); seg(o(), t()); } else { seg(o(), n()); seg(v(), t()); } break; } }
  const ringer = []; while (neste.size) { const s = neste.keys().next().value, r = []; let k = s; while (neste.has(k)) { r.push(P(k)); const n = neste.get(k); neste.delete(k); k = n; } if (r.length > 2) ringer.push(r); }
  return ringer;
}
export function jevn(r) { for (let k = 0; k < 6; k++) { const l = k % 2 ? -.34 : .33, n = r.length; r = r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; return [p[0] + l * ((a[0] + b[0]) / 2 - p[0]), p[1] + l * ((a[1] + b[1]) / 2 - p[1])]; }); } return r; }

// Kjører kjernen i en egen tråd når det går, ellers i små porsjoner her. paa(steg) kalles for hvert steg. Gir en funksjon som avbryter.
export function kjor(p, paa) {
  let av = false; const her = () => { const s = kjerne()(p), g = () => { if (av) return; const r = s.steg(); paa(r); if (!r.ferdig) setTimeout(g, 30); }; setTimeout(g, 0); };
  try {
    const url = URL.createObjectURL(new Blob([`const lag=(${kjerne})();onmessage=e=>{const s=lag(e.data);let r;do{r=s.steg();postMessage(r)}while(!r.ferdig)}`], { type: 'text/javascript' })), w = new Worker(url); let svar = false; w.onmessage = e => { svar = true; if (!av) paa(e.data); if (e.data.ferdig) { w.terminate(); URL.revokeObjectURL(url); } }; w.onerror = () => { w.terminate(); if (!svar && !av) her(); }; w.postMessage(p); return () => { av = true; w.terminate(); };
  } catch { her(); return () => { av = true; }; }
}
