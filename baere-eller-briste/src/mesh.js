// Deler en vilkårlig flate i trekanter som passer til styrkeregning: jevne inni, tettere ved innvendige hjørner og små hull.
import Delaunator from '../lib/delaunator.js';
import { area, perimeter, inside, segDist, ringLength, cleanRing } from './geom.js';

// Hvor store trekantene skal være. maxTri holder regnetiden nede, minTri holder nøyaktigheten oppe.
export function pickSize(f, { minTri = 240, maxTri = 800 } = {}) {
  const A = area(f), thick = 2 * A / perimeter(f), lo = Math.sqrt(A / (.433 * maxTri)), hi = Math.sqrt(A / (.433 * minTri));
  return Math.max(lo, Math.min(hi, thick * .56));
}

export function mesh(f, opts = {}) {
  const h = opts.h || pickSize(f, opts), fine = opts.fine ?? .34, src = [], hakk = [];
  // Runde kanter trenger ikke flere punkter enn trekantene kan bruke
  f = f.map(r => { const q = cleanRing(r, Math.min(h * .02, ringLength(r) * .0018)); return q.length > 2 ? q : r; });
  // Kilder til finere nett: innvendige hjørner og krappe kurver
  for (const r of f) {
    const n = r.length, L = ringLength(r), sving = [];
    for (let i = 0; i < n; i++) {
      const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
      const turn = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); // negativ = innover i materialet
      sving.push(turn);
      if (turn < -.35) src.push([b[0], b[1], h * Math.max(fine, Math.min(1, fine * 1.1 / Math.min(1.2, -turn)))]);
      else if (turn < -.02) { const R = Math.min(lu, lv) / -turn; const s = Math.max(h * fine, Math.min(h, R * .55)); if (s < h * .95) src.push([b[0], b[1], s]); }
    }
    // Hakk: innvendige hjørner, også når spissen er laget av flere små. Total sving og lengden av buen gir hvor skarp den er.
    for (let i = 0; i < n; i++) if (sving[i] < -.12) {
      let tot = sving[i], bue = 0, m = [i], j = i; while (m.length < n) { const a = r[j], b = r[j = (j + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (bue + d > h * .3 || sving[j] > -.02) break; bue += d; tot += sving[j]; m.push(j); }
      if (tot > -.7) continue; tot = Math.min(3.1, -tot); const w = tot > 2.6 ? 1 : tot > 1.57 ? .8 + .2 * (tot - 1.57) / 1.03 : .8 * (tot - .7) / .87, rho = m.length > 1 ? bue / tot : 0; for (const q of m) hakk.push([r[q][0], r[q][1], w, rho]); i += m.length - 1;
    }
    if (L < h * 7) { const v = Math.max(h * .07, L / 18); for (const p of r) src.push([p[0], p[1], v]); }
  }
  // Kildene ligger i ruter på 4h, så det går fort også når formen har hundrevis av hull
  const kr = new Map(), kc = 4 * h, kn = (x, y) => Math.floor(x / kc) * 73856093 + Math.floor(y / kc); for (const q of src) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = kn(q[0] + i * kc, q[1] + j * kc), g = kr.get(k); g ? g.push(q) : kr.set(k, [q]); }
  const size = (x, y) => { let s = h; const nær = kr.get(kn(x, y)); if (nær) for (const q of nær) { const d = Math.abs(x - q[0]) + Math.abs(y - q[1]); if (d < 4 * h) { const e = q[2] + .3 * Math.hypot(x - q[0], y - q[1]); if (e < s) s = e; } } return s; };

  // Randen deles i biter som følger størrelsen
  const X = [], Y = []; let segs = [];
  for (const r of f) {
    const start = X.length, n = r.length;
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); X.push(a[0]); Y.push(a[1]);
      // integrer 1/størrelse langs kanten og legg punktene jevnt i det målet
      const m = Math.max(4, Math.ceil(l / (h * .25))), cum = [0]; for (let k = 0; k < m; k++) { const t = (k + .5) / m; cum.push(cum[k] + l / m / size(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))); }
      const k = Math.max(1, Math.round(cum[m] * 1.02)); for (let j = 1, c = 0; j < k; j++) { const want = cum[m] * j / k; while (cum[c + 1] < want) c++; const t = (c + (want - cum[c]) / (cum[c + 1] - cum[c])) / m; X.push(a[0] + t * (b[0] - a[0])); Y.push(a[1] + t * (b[1] - a[1])); }
    }
    for (let i = start; i < X.length; i++) segs.push([i, i + 1 < X.length ? i + 1 : start]);
  }
  const nb0 = X.length;

  // Punkter inni: et sekskantnett som tynnes der trekantene kan være store
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of f[0]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const cell = h, gw = Math.ceil((x1 - x0) / cell) + 3, grid = new Map(), key = (x, y) => (Math.floor((x - x0) / cell) + 1) + (Math.floor((y - y0) / cell) + 1) * gw, put = i => { const k = key(X[i], Y[i]); const g = grid.get(k); g ? g.push(i) : grid.set(k, [i]); };
  const sgrid = new Map(); segs.forEach(([a, b], i) => { const n = Math.max(1, Math.ceil(Math.hypot(X[a] - X[b], Y[a] - Y[b]) / cell)); const seen = new Set(); for (let j = 0; j <= n; j++) { const k = key(X[a] + (X[b] - X[a]) * j / n, Y[a] + (Y[b] - Y[a]) * j / n); if (!seen.has(k)) { seen.add(k); const g = sgrid.get(k); g ? g.push(i) : sgrid.set(k, [i]); } } });
  const nearSeg = (x, y) => { const k = key(x, y); let d = Infinity; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const g = sgrid.get(k + i + j * gw); if (g) for (const s of g) { const [a, b] = segs[s]; d = Math.min(d, segDist(x, y, X[a], Y[a], X[b], Y[b])); } } return d; };
  const nearPt = (x, y) => { const k = key(x, y); let d = Infinity; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const g = grid.get(k + i + j * gw); if (g) for (const p of g) d = Math.min(d, Math.hypot(x - X[p], y - Y[p])); } return d; };
  for (let i = 0; i < nb0; i++) put(i);
  const hs = [h]; let least = h; for (const q of src) least = Math.min(least, q[2]); if (!(least > h / 300)) least = h / 300; /* en form som krysser seg selv, ville ellers bedt om uendelig små trekanter */ while (hs[0] > least * 1.25) hs.unshift(Math.max(least, hs[0] / 1.55));
  for (const s of hs) { // fine punkter først
    const dy = s * .866; let row = 0;
    for (let y = y0 + dy * .5; y < y1; y += dy, row++) for (let x = x0 + (row & 1 ? s * .5 : 0); x < x1; x += s) {
      const want = size(x, y); if (want > s * 1.6 && s < h) continue; if (nearPt(x, y) < want * .8) continue; const d = nearSeg(x, y); if (d < want * .6) continue; if (!inside(f, x, y)) continue; X.push(x); Y.push(y); put(X.length - 1);
    }
  }

  // Trekantnett. Mangler en bit av randen, deles den og vi prøver igjen.
  let tri = []; const inner = X.length;
  const triangulate = () => {
    const c = new Float64Array(X.length * 2); for (let i = 0; i < X.length; i++) { c[2 * i] = X[i]; c[2 * i + 1] = Y[i]; }
    const t = new Delaunator(c).triangles, out = [];
    for (let i = 0; i < t.length; i += 3) { let a = t[i], b = t[i + 1], d = t[i + 2]; const q = (X[b] - X[a]) * (Y[d] - Y[a]) - (X[d] - X[a]) * (Y[b] - Y[a]); if (Math.abs(q) < h * h * 1e-5) continue; if (!inside(f, (X[a] + X[b] + X[d]) / 3, (Y[a] + Y[b] + Y[d]) / 3)) continue; q > 0 ? out.push(a, b, d) : out.push(a, d, b); }
    return out;
  };
  const N = 1 << 20, ek = (a, b) => a < b ? a * N + b : b * N + a;
  const conform = () => { for (let it = 0; it < 8; it++) { tri = triangulate(); const E = new Set(); for (let i = 0; i < tri.length; i += 3) { E.add(ek(tri[i], tri[i + 1])); E.add(ek(tri[i + 1], tri[i + 2])); E.add(ek(tri[i + 2], tri[i])); } const next = []; let miss = 0; for (const [a, b] of segs) { if (E.has(ek(a, b)) || Math.hypot(X[a] - X[b], Y[a] - Y[b]) < h * .02) next.push([a, b]); else { miss++; X.push((X[a] + X[b]) / 2); Y.push((Y[a] + Y[b]) / 2); next.push([a, X.length - 1], [X.length - 1, b]); } } segs = next; if (!miss) return; } };
  conform();
  // Glatting av punktene inni, så trekantene blir jevnere
  for (let it = 0; it < 3; it++) {
    const sx = new Float64Array(X.length), sy = new Float64Array(X.length), w = new Float64Array(X.length);
    for (let i = 0; i < tri.length; i += 3) { const a = tri[i], b = tri[i + 1], c = tri[i + 2], A = Math.abs((X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a])), gx = (X[a] + X[b] + X[c]) / 3, gy = (Y[a] + Y[b] + Y[c]) / 3; for (const p of [a, b, c]) { sx[p] += A * gx; sy[p] += A * gy; w[p] += A; } }
    for (let i = nb0; i < inner; i++) if (w[i]) { X[i] += .8 * (sx[i] / w[i] - X[i]); Y[i] += .8 * (sy[i] / w[i] - Y[i]); }
  }
  conform();

  // Behold bare det største sammenhengende stykket, og nummerer om
  const adj = new Map(); for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { const e = ek(tri[i + k], tri[i + (k + 1) % 3]); const g = adj.get(e); g ? g.push(i / 3) : adj.set(e, [i / 3]); }
  const nt = tri.length / 3, comp = new Int32Array(nt).fill(-1); let best = -1, bestN = 0, nc = 0;
  for (let s = 0; s < nt; s++) if (comp[s] < 0) { let c = 0; const st = [s]; comp[s] = nc; while (st.length) { const t = st.pop(); c++; for (let k = 0; k < 3; k++) for (const u of adj.get(ek(tri[t * 3 + k], tri[t * 3 + (k + 1) % 3]))) if (comp[u] < 0) { comp[u] = nc; st.push(u); } } if (c > bestN) { bestN = c; best = nc; } nc++; }
  const map = new Int32Array(X.length).fill(-1), px = [], py = [], T = [];
  for (let t = 0; t < nt; t++) if (comp[t] === best) for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; if (map[v] < 0) { map[v] = px.length; px.push(X[v]); py.push(Y[v]); } T.push(map[v]); }
  return { x: Float64Array.from(px), y: Float64Array.from(py), tri: Int32Array.from(T), h, hakk };
}
