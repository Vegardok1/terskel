// Støperiet: en ting blir til metall og en ekte, tett 3D-fil i millimeter.
/* ================= Geometri: fra hvilken som helst ting til en tett, støpbar form =================
   Formen tegnes inn i et avstandsfelt (hvor langt er det til nærmeste flate, minus = inne i godset).
   Der er vri, jevn, hul og fot enkle regnestykker, og flaten vi henter ut igjen er alltid lukket. */
const INF = 1e9;

/** Slå sammen like punkter og fjern døde trekanter. */
function weld(s) {
  const n = s.p.length / 3, lo = [INF, INF, INF], hi = [-INF, -INF, -INF];
  for (let k = 0; k < s.p.length; k++) { const a = k % 3, v = +s.p[k]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (!(ext > 1e-9)) return null;
  const q = 2e5 / ext, seen = new Map(), to = new Int32Array(n), P = [], I = [];
  for (let v = 0; v < n; v++) { const key = Math.round((s.p[v * 3] - lo[0]) * q) + ',' + Math.round((s.p[v * 3 + 1] - lo[1]) * q) + ',' + Math.round((s.p[v * 3 + 2] - lo[2]) * q); let k = seen.get(key); if (k === undefined) { k = P.length / 3; seen.set(key, k); P.push(+s.p[v * 3], +s.p[v * 3 + 1], +s.p[v * 3 + 2]); } to[v] = k; }
  for (let k = 0; k < s.i.length; k += 3) { const a = to[s.i[k]], b = to[s.i[k + 1]], c = to[s.i[k + 2]]; if (a !== b && b !== c && c !== a) I.push(a, b, c); }
  return I.length ? { p: P, i: I, lo, hi } : null;
}
/** Tett = hver kant møtes av akkurat like mange trekanter i hver retning. strict: akkurat én i hver. */
function closed(i, n, strict) {
  const m = new Map(); for (let k = 0; k < i.length; k += 3) for (let e = 0; e < 3; e++) { const a = i[k + e], b = i[k + (e + 1) % 3], q = a * n + b, v = (m.get(q) || 0) + 1; if (strict && v > 1) return false; m.set(q, v); }
  for (const [q, c] of m) { const a = Math.floor(q / n), b = q % n; if (m.get(b * n + a) !== c) return false; } return true;
}
function solid(p, i) { // volum, areal, tyngdepunkt
  let v = 0, A = 0, x = 0, y = 0, z = 0;
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2], cx = p[c], cy = p[c + 1], cz = p[c + 2];
    const d = (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6; v += d; x += d * (ax + bx + cx) / 4; y += d * (ay + by + cy) / 4; z += d * (az + bz + cz) / 4;
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az; A += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
  }
  return { volume: v, area: A, com: Math.abs(v) > 1e-12 ? [x / v, y / v, z / v] : [0, 0, 0] };
}
/** Del lange kanter i to til alle er korte nok. Naboer deler samme midtpunkt, så ingenting sprekker. */
function subdivide(m, max, cap) {
  for (let round = 0; round < 8; round++) {
    const P = m.p, I = m.i, out = [], mid = new Map(), n0 = P.length / 3; let any = false; if (I.length / 3 > cap) break;
    const half = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b), q = lo * n0 + hi; if (mid.has(q)) return mid.get(q); const L = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); let r = -1; if (L > max) { r = P.length / 3; P.push((P[lo * 3] + P[hi * 3]) / 2, (P[lo * 3 + 1] + P[hi * 3 + 1]) / 2, (P[lo * 3 + 2] + P[hi * 3 + 2]) / 2); any = true; } mid.set(q, r); return r; };
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k], b = I[k + 1], c = I[k + 2], x = half(a, b), y = half(b, c), z = half(c, a), s = (x >= 0) + (y >= 0) + (z >= 0);
      if (!s) out.push(a, b, c); else if (s === 3) out.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else if (s === 1) { if (x >= 0) out.push(a, x, c, x, b, c); else if (y >= 0) out.push(a, b, y, a, y, c); else out.push(a, b, z, z, b, c); }
      else if (x < 0) out.push(c, z, y, z, a, b, z, b, y); else if (y < 0) out.push(a, x, z, x, b, c, x, c, z); else out.push(b, y, x, y, c, a, y, a, x);
    }
    m.i = out; if (!any) break;
  }
  return m;
}
/** Kvadrert avstand fra punkt til trekant (Ericson). */
function ptTri(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; if (d1 <= 0 && d2 <= 0) return apx * apx + apy * apy + apz * apz;
  const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) return bpx * bpx + bpy * bpy + bpz * bpz;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3), x = apx - v * abx, y = apy - v * aby, z = apz - v * abz; return x * x + y * y + z * z; }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) return cpx * cpx + cpy * cpy + cpz * cpz;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const v = d2 / (d2 - d6), x = apx - v * acx, y = apy - v * acy, z = apz - v * acz; return x * x + y * y + z * z; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const v = (d4 - d3) / (d4 - d3 + d5 - d6), x = bpx - v * (cx - bx), y = bpy - v * (cy - by), z = bpz - v * (cz - bz); return x * x + y * y + z * z; }
  const k = 1 / (va + vb + vc), v = vb * k, u = vc * k, x = apx - abx * v - acx * u, y = apy - aby * v - acy * u, z = apz - abz * v - acz * u; return x * x + y * y + z * z;
}
/** Har formen allerede en flat bunn? Da skal den ikke skjæres. */
function flatBase(m) { const { p, i, lo, hi } = m, t = lo[1] + (hi[1] - lo[1]) * .002; let A = 0; for (let k = 0; k < i.length; k += 3) { const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3; if (p[a + 1] < t && p[b + 1] < t && p[c + 1] < t) A += Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2])) / 2; } return A > .012 * (hi[0] - lo[0]) * (hi[2] - lo[2]); }
/** Konveks innhylling i planet. */
function hull(pts) {
  const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (s.length < 3) return s; const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of s) { while (lo.length > 1 && x(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of s.reverse()) { while (up.length > 1 && x(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } lo.pop(); up.pop(); return lo.concat(up);
}

/** Fyll ut avstanden også langt fra flaten: ett feiende drag i én av åtte retninger (Godunov). */
function sweep(F, nx, ny, nz, h, band, dir) {
  const NX = nx, NXY = nx * ny, di = dir & 1 ? -1 : 1, dj = dir & 2 ? -1 : 1, dk = dir & 4 ? -1 : 1, i0 = di > 0 ? 1 : nx - 2, j0 = dj > 0 ? 1 : ny - 2, k0 = dk > 0 ? 1 : nz - 2, hh = h * h;
  for (let k = k0; k > 0 && k < nz - 1; k += dk) for (let j = j0; j > 0 && j < ny - 1; j += dj) { let q = i0 + NX * j + NXY * k; for (let n = nx - 2; n > 0; n--, q += di) {
    const v = F[q]; if (v <= band) continue; const a1 = F[q - 1], a2 = F[q + 1], b1 = F[q - NX], b2 = F[q + NX], c1 = F[q - NXY], c2 = F[q + NXY]; let a = a1 < a2 ? a1 : a2, b = b1 < b2 ? b1 : b2, c = c1 < c2 ? c1 : c2, t;
    if (a > b) { t = a; a = b; b = t; } if (a + h >= v && c + h >= v) continue; if (b > c) { t = b; b = c; c = t; } if (a > b) { t = a; a = b; b = t; }
    let d = a + h; if (d > b) { const e = a - b; d = (a + b + Math.sqrt(Math.max(0, 2 * hh - e * e))) * .5; if (d > c) { const m = a + b + c; d = (m + Math.sqrt(Math.max(0, m * m - 3 * (a * a + b * b + c * c - hh)))) / 3; } } if (d < v) F[q] = d;
  } }
}
/** Avstand nær flaten (kvadrert) og, for lukkede former, hvor strålene langs x går inn og ut av godset. */
function raster(Q, I, F, W, nx, ny, nz, ox, oy, oz, h, band, shut) {
  const NX = nx, NXY = nx * ny;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = Q[a], ay = Q[a + 1], az = Q[a + 2], bx = Q[b], by = Q[b + 1], bz = Q[b + 2], cx = Q[c], cy = Q[c + 1], cz = Q[c + 2];
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - band - ox) / h)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) + band - ox) / h)), j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - band - oy) / h)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) + band - oy) / h)), k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - band - oz) / h)), k1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) + band - oz) / h));
    const nX = (by - ay) * (cz - az) - (bz - az) * (cy - ay), nY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nZ = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), nL = Math.sqrt(nX * nX + nY * nY + nZ * nZ) * band;
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) { let q = i0 + NX * j + NXY * k, pl = nX * (ox + i0 * h - ax) + nY * (oy + j * h - ay) + nZ * (oz + k * h - az); for (let i = i0; i <= i1; i++, q++, pl += nX * h) { if (pl > nL || pl < -nL) continue; const d = ptTri(ox + i * h, oy + j * h, oz + k * h, ax, ay, az, bx, by, bz, cx, cy, cz); if (d < F[q]) F[q] = d; } }
    if (!shut) continue; // stråler langs x: +1 inn i godset, -1 ut igjen
    if (nX === 0) continue; const s = nX < 0 ? 1 : -1;
    const r0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - oz) / h - 1e-9)), r1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - oz) / h + 1e-9));
    for (let k = r0; k <= r1; k++) {
      const z = oz + k * h; let y0 = INF, y1 = -INF; for (let e = 0; e < 3; e++) { let u = I[t + e], v = I[t + (e + 1) % 3]; if (u > v) { const w = u; u = v; v = w; } const uz = Q[u * 3 + 2], vz = Q[v * 3 + 2]; if ((uz > z) === (vz > z)) continue; const y = Q[u * 3 + 1] + (Q[v * 3 + 1] - Q[u * 3 + 1]) * (z - uz) / (vz - uz); if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (!(y1 > y0)) continue; for (let j = Math.max(0, Math.ceil((y0 - oy) / h)); j < ny && oy + j * h < y1; j++) { const x = ax - (nY * (oy + j * h - ay) + nZ * (z - az)) / nX, i = clamp(Math.ceil((x - ox) / h), 0, nx - 1); W[i + NX * j + NXY * k] += s; }
    }
  }
}
/** Ett glattestrøk langs én akse. */
function blur(F, T, nx, ny, nz, st) { const NX = nx, NXY = nx * ny; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) { let q = 1 + NX * j + NXY * k; for (let i = 1; i < nx - 1; i++, q++) T[q] = F[q] * .5 + (F[q - st] + F[q + st]) * .25; } }
/** Ingen uklare hjørner: legg til en smule gods der to biter bare så vidt møtes i en kant. Da blir flaten alltid en ekte, lukket hud. */
function repair(F, nx, ny, nz, h) {
  const NX = nx, NXY = nx * ny, N = NXY * nz; for (let q = 0; q < N; q++) if (F[q] === 0) F[q] = 1e-6;
  const eps = -.06 * h, B = new Uint8Array(N), C = [0, 1, NX, NX + 1, NXY, NXY + 1, NXY + NX, NXY + NX + 1]; for (let q = 0; q < N; q++) B[q] = F[q] < 0 ? 1 : 0;
  const fill = s => { F[s] = eps; B[s] = 1; }, least = l => l.filter(e => !B[e]).reduce((a, e) => F[e] < F[a] ? e : a);
  for (let again = true, r = 0; again && r < 60; r++) { again = false; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) { let q = 1 + NX * j + NXY * k; for (let i = 1; i < nx - 1; i++, q++) {
    const n = B[q] + B[q + 1] + B[q + NX] + B[q + NX + 1] + B[q + NXY] + B[q + NXY + 1] + B[q + NXY + NX] + B[q + NXY + NX + 1]; if (n < 2 || n > 6) continue; let hit = null;
    for (let e = 0; e < 6 && !hit; e++) { const o = e & 1, u = e < 2 ? 1 : e < 4 ? 1 : NX, v = e < 2 ? NX : NXY, w = q + (o ? (e < 2 ? NXY : e < 4 ? NX : 1) : 0); if (B[w] === B[w + u + v] && B[w + u] === B[w + v] && B[w] !== B[w + u]) hit = [w, w + u, w + v, w + u + v]; }
    if (!hit && (n === 2 || n === 6)) { let x = 0; for (let e = 0; e < 8; e++) if (B[q + C[e]]) x ^= e; if (x === 7) hit = C.map(c => q + c); }
    if (hit) { fill(least(hit)); again = true; } } } }
  return B;
}
/** Hent flaten ut igjen: ett punkt per rute som flaten går gjennom, skjøvet inn på selve flaten. */
function nets(F, B, nx, ny, nz, ox, oy, oz, h, flat) {
  const NX = nx, NXY = nx * ny, N = NXY * nz, C = [0, 1, NX, NX + 1, NXY, NXY + 1, NXY + NX, NXY + NX + 1];
  const id = new Int32Array(N).fill(-1), p = [], EDGE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], f = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + NX * j + NXY * k, n = B[q] + B[q + 1] + B[q + NX] + B[q + NX + 1] + B[q + NXY] + B[q + NXY + 1] + B[q + NXY + NX] + B[q + NXY + NX + 1]; if (!n || n === 8) continue; for (let e = 0; e < 8; e++) f[e] = F[q + C[e]]; let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of EDGE) if ((f[a] < 0) !== (f[b] < 0)) { const t = f[a] / (f[a] - f[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; } x /= c; y /= c; z /= c;
    for (let r = 0; r < 2; r++) { const u = 1 - x, v = 1 - y, w = 1 - z, a00 = f[0] * u + f[1] * x, a10 = f[2] * u + f[3] * x, a01 = f[4] * u + f[5] * x, a11 = f[6] * u + f[7] * x, val = (a00 * v + a10 * y) * w + (a01 * v + a11 * y) * z, gx = ((f[1] - f[0]) * v + (f[3] - f[2]) * y) * w + ((f[5] - f[4]) * v + (f[7] - f[6]) * y) * z, gy = (a10 - a00) * w + (a11 - a01) * z, gz = (a01 * v + a11 * y) - (a00 * v + a10 * y), g2 = gx * gx + gy * gy + gz * gz; if (g2 < 1e-9 * h * h) break; const s = val / Math.max(g2, .2 * h * h); x = clamp(x - gx * s, .02, .98); y = clamp(y - gy * s, .02, .98); z = clamp(z - gz * s, .02, .98); }
    id[q] = p.length / 3; p.push(ox + (i + x) * h, flat.has(j) ? flat.get(j) : oy + (j + y) * h, oz + (k + z) * h);
  }
  return { p, id };
}
/** Støp formen. Mål i millimeter, y opp, bunnen på y = 0. */
/** Ligger formen flatt, reises den på høykant. Ellers ville en pannekake blitt mange meter bred. */
function upright(m) {
  const e = [0, 1, 2].map(a => m.hi[a] - m.lo[a]), big = Math.max(...e); if (e[1] >= big / 5) return m; const rod = e[2] < big / 5, p = m.p;
  for (let k = 0; k < p.length; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; if (rod) { p[k] = -y; p[k + 1] = x; } else { p[k + 1] = -z; p[k + 2] = y; } }
  m.lo = [INF, INF, INF]; m.hi = [-INF, -INF, -INF]; for (let k = 0; k < p.length; k++) { const a = k % 3; m.lo[a] = Math.min(m.lo[a], p[k]); m.hi[a] = Math.max(m.hi[a], p[k]); } return m;
}
function mould(shape, o, points) {
  const H = o.height; let m = shape && weld(shape); if (!m) return null; m = upright(m);
  const plateT = o.plate ? clamp(H * .035, 1.6, 6) : 0, trim = flatBase(m) ? 0 : H * .01, up = o.plate ? plateT - Math.max(.2, H * .004) : 0, bodyH = H - up;
  const ext = [m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]], S = bodyH / ext[1];
  const cx = (m.lo[0] + m.hi[0]) / 2, cz = (m.lo[2] + m.hi[2]) / 2; for (let k = 0; k < m.p.length; k += 3) { m.p[k] = (m.p[k] - cx) * S; m.p[k + 1] = (m.p[k + 1] - m.lo[1]) * S; m.p[k + 2] = (m.p[k + 2] - cz) * S; }
  let shut = closed(m.i, m.p.length / 3, false); const sv = shut ? solid(m.p, m.i).volume : 0; if (shut && Math.abs(sv) < 1e-6 * H ** 3) shut = false; if (sv < 0) for (let k = 0; k < m.i.length; k += 3) { const t = m.i[k + 1]; m.i[k + 1] = m.i[k + 2]; m.i[k + 2] = t; }
  if (o.twist) { subdivide(m, H / 14, 30000); const w = o.twist * Math.PI / 180 / Math.max(1e-6, ext[1] * S); for (let k = 0; k < m.p.length; k += 3) { const a = w * m.p[k + 1], c = Math.cos(a), s = Math.sin(a), x = m.p[k], z = m.p[k + 2]; m.p[k] = c * x + s * z; m.p[k + 2] = c * z - s * x; } }
  const lo = [INF, INF, INF], hi = [-INF, -INF, -INF]; for (let k = 0; k < m.p.length; k++) { const a = k % 3; lo[a] = Math.min(lo[a], m.p[k]); hi[a] = Math.max(hi[a], m.p[k]); }
  // fotens mål: dekker den nederste delen og tyngdepunktet
  let foot = null; if (o.plate) { let fx = 0, fz = 0; for (let k = 0; k < m.p.length; k += 3) if (m.p[k + 1] < (hi[1] - lo[1]) * .22) { fx = Math.max(fx, Math.abs(m.p[k])); fz = Math.max(fz, Math.abs(m.p[k + 2])); } const c = shut ? solid(m.p, m.i).com : [0, 0, 0], e = H * .05; foot = { a: Math.max(fx + e, Math.abs(c[0]) + H * .16), b: Math.max(fz + e, Math.abs(c[2]) + H * .16) }; foot.r = Math.min(foot.a, foot.b) * .45; }
  const thick = shut ? 0 : Math.max(H * .02, 1.2), sx = Math.max(hi[0], -lo[0], foot ? foot.a : 0) + thick, sz = Math.max(hi[2], -lo[2], foot ? foot.b : 0) + thick, top = hi[1] + up + thick;
  let A = solid(m.p, m.i).area * (o.wall > 0 ? 1.9 : shut ? 1 : 2) + (foot ? 5 * foot.a * foot.b : 0);
  let h = Math.max(Math.sqrt(A * 1.5 / points), Math.cbrt(2 * sx * 2 * sz * top / (points * 28)), Math.max(2 * sx, 2 * sz, top) / 170); if (o.wall > 0 && points > 9000) h = Math.max(Math.min(h, o.wall / 1.6), Math.sqrt(A * 1.5 / 26000), Math.cbrt(2 * sx * 2 * sz * top / 700000));
  for (let attempt = 0; attempt < 6; attempt++, h *= 1.15) { const r = build(m, { o, H, h, shut, thick, foot, plateT, up, trim, sx, sz, top }); if (r === 'stor') continue; return r; }
  return null;
}
function build(m, g) {
  const { o, H, h, shut, thick, foot, plateT, up, trim } = g, PAD = 3, P = m.p, band = 1.76 * h; const nx = Math.ceil(2 * g.sx / h) + 2 * PAD, nz = Math.ceil(2 * g.sz / h) + 2 * PAD, ny = Math.ceil(g.top / h) + 2 * PAD, N = nx * ny * nz, NX = nx, NXY = nx * ny;
  const ox = -(nx - 1) / 2 * h + h * .0137, oz = -(nz - 1) / 2 * h + h * .0071, jp = PAD - 1, oy = -(jp + .5) * h, dy = up - trim * (foot ? 0 : 1); // bunnplanet y=0 ligger midt mellom to lag
  const fine = subdivide({ p: P.slice(), i: m.i }, 5 * h, 60000), Q = fine.p, I = fine.i; for (let k = 1; k < Q.length; k += 3) Q[k] += dy;
  let F = new Float32Array(N).fill(INF); const W = new Int16Array(shut ? N : 1);
  raster(Float64Array.from(Q), Int32Array.from(I), F, W, nx, ny, nz, ox, oy, oz, h, band, shut);
  const lim = band * band; for (let q = 0; q < N; q++) F[q] = F[q] <= lim ? Math.sqrt(F[q]) : INF;
  for (let dir = 0; dir < 8; dir++) sweep(F, nx, ny, nz, h, band, dir);
  const far = Math.max(nx, ny, nz) * h; for (let q = 0; q < N; q++) if (F[q] > far) F[q] = far;
  if (shut) { for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { let w = 0, q = NX * j + NXY * k; for (let i = 0; i < nx; i++, q++) { w += W[q]; if (w !== 0) F[q] = -F[q]; } } } else for (let q = 0; q < N; q++) F[q] -= thick / 2 + h * .5;
  // Jevn: glatt feltet ut
  if (o.smooth > 0) { const keep = F.slice(), pass = Math.max(1, Math.round(o.smooth * (H / 100) ** 2 / (h * h) * .55)); let T = new Float32Array(N); for (let n = 0; n < Math.min(28, pass); n++) for (const st of [1, NX, NXY]) { T.set(F); blur(F, T, nx, ny, nz, st); const s = F; F = T; T = s; } let any = 0, was = 0; for (let q = 0; q < N; q++) { any += F[q] < 0; was += keep[q] < 0; } if (any < was * .25) F = keep; }
  // Skjær flatt i bunnen, gjør hul, åpne toppen
  const base = foot ? up : 0; for (let j = 0; j < ny; j++) { const d = base - (oy + j * h); if (d > -far) for (let k = 0; k < nz; k++) { let q = NX * j + NXY * k; for (let i = 0; i < nx; i++, q++) if (d > F[q]) F[q] = d; } }
  const flat = new Map([[jp, 0]]); let wall = 0, cut = 0; if (o.wall > 0) {
    const topOf = () => { for (let j = ny - 1; j >= 0; j--) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) if (F[i + NX * j + NXY * k] < 0) return j; return 0; }, highest = topOf();
    const level = w => { let best = 0; const A = new Int32Array(ny); for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) { let q = NX * j + NXY * k; for (let i = 0; i < nx; i++, q++) if (F[q] < -w) A[j]++; if (A[j] > best) best = A[j]; } if (best < 4) return -1; for (let j = ny - 1; j > 0; j--) if (A[j] >= Math.max(4, best * .16)) return j; return -1; };
    wall = Math.max(o.wall, 1.55 * h); if (o.open) { let j = level(wall); if (j > 0) { wall = Math.max(1.55 * h, o.wall * Math.min(1, (j + .5 - jp - .5) * h / H)); j = level(wall); } if (j > 0 && j < highest + 1) { cut = j; flat.set(j, oy + (j + .5) * h); } }
    let hollow = 0; for (let q = 0; q < N; q++) { const c = -F[q] - wall; if (c > 0) hollow++; if (c > F[q]) F[q] = c; } if (!hollow) { wall = 0; cut = 0; if (flat.size > 1) flat.delete([...flat.keys()][1]); }
    if (cut) for (let j = cut - 2; j < ny; j++) { const d = oy + j * h - (oy + (cut + .5) * h); for (let k = 0; k < nz; k++) { let q = NX * j + NXY * k; for (let i = 0; i < nx; i++, q++) if (d > F[q]) F[q] = d; } }
  }
  if (foot) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const dx = Math.max(0, Math.abs(ox + i * h) - foot.a + foot.r), dz = Math.max(0, Math.abs(oz + k * h) - foot.b + foot.r), r = Math.hypot(dx, dz) - foot.r; for (let j = 0; j < ny; j++) { const y = oy + j * h, d = Math.max(r, y - plateT, -y), q = i + NX * j + NXY * k; if (d < F[q]) F[q] = d; } }
  const B = repair(F, nx, ny, nz, h), { p, id } = nets(F, B, nx, ny, nz, ox, oy, oz, h, flat);
  const V = p.length / 3; if (V > 29000) return 'stor'; if (V < 8) return null; const I2 = [], quad = (a, b, c, d) => { const D = (u, v) => (p[u * 3] - p[v * 3]) ** 2 + (p[u * 3 + 1] - p[v * 3 + 1]) ** 2 + (p[u * 3 + 2] - p[v * 3 + 2]) ** 2; D(a, c) <= D(b, d) ? I2.push(a, b, c, a, c, d) : I2.push(a, b, d, b, c, d); };
  const AX = [[1, NX, NXY], [NX, NXY, 1], [NXY, 1, NX]]; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = i + NX * j + NXY * k, s = B[q]; if (B[q + 1] === s && B[q + NX] === s && B[q + NXY] === s) continue; for (const [e, u, v] of AX) if (B[q + e] !== s) { const a = id[q - u - v], b = id[q - v], c = id[q], d = id[q - u]; s ? quad(a, b, c, d) : quad(d, c, b, a); } }
  return finish(p, I2, F, { nx, ny, nz, ox, oy, oz, h }, { H, wall, cut, shut, asked: o.wall });
}
/** Mål, tetthet, balanse. Skalerer til nøyaktig høyde og fjerner støv. */
function finish(p, I, F, G, x) {
  const V = p.length / 3, up = new Int32Array(V).map((_, k) => k), root = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; for (let k = 0; k < I.length; k += 3) { const a = root(I[k]), b = root(I[k + 1]), c = root(I[k + 2]); up[b] = a; up[root(c)] = a; }
  const vol = new Map(); for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], d = (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6, r = root(I[k]); vol.set(r, (vol.get(r) || 0) + d); }
  const total = [...vol.values()].reduce((a, b) => a + Math.abs(b), 0), keep = new Set([...vol].filter(([, v]) => Math.abs(v) > total * .002).map(a => a[0])), parts = [...vol].filter(([r, v]) => keep.has(r) && v > 0).length;
  const to = new Int32Array(V).fill(-1), P = [], O = [], tau = []; for (const v of I) if (keep.has(root(v)) && to[v] < 0) { to[v] = P.length / 3; P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); } for (const v of I) if (to[v] >= 0) O.push(to[v]);
  let y0 = INF, y1 = -INF; for (let k = 1; k < P.length; k += 3) { y0 = Math.min(y0, P[k]); y1 = Math.max(y1, P[k]); }
  // hvor tykt er godset bak hvert punkt? (tynne deler kjølner først)
  const at = (a, b, c) => F[clamp(Math.round((a - G.ox) / G.h), 1, G.nx - 2) + G.nx * (clamp(Math.round((b - G.oy) / G.h), 1, G.ny - 2) + G.ny * clamp(Math.round((c - G.oz) / G.h), 1, G.nz - 2))], e = G.h;
  for (let k = 0; k < P.length; k += 3) { const a = P[k], b = P[k + 1], c = P[k + 2]; let gx = at(a + e, b, c) - at(a - e, b, c), gy = at(a, b + e, c) - at(a, b - e, c), gz = at(a, b, c + e) - at(a, b, c - e); const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L; let best = e * .5; for (let s = 1; s < 40; s++) { const d = -at(a - gx * e * s, b - gy * e * s, c - gz * e * s); if (d > best) best = d; else if (d < best - e * .8) break; } tau.push(best); }
  const K = x.H / Math.max(1e-6, y1 - y0); for (let k = 0; k < P.length; k += 3) { P[k] = Math.fround(P[k] * K); P[k + 1] = Math.fround((P[k + 1] - y0) * K); P[k + 2] = Math.fround(P[k + 2] * K); } for (let k = 0; k < tau.length; k++) tau[k] *= K;
  const s = solid(P, O), lo = [INF, INF, INF], hi = [-INF, -INF, -INF]; for (let k = 0; k < P.length; k++) { const a = k % 3; lo[a] = Math.min(lo[a], P[k]); hi[a] = Math.max(hi[a], P[k]); }
  const foot = [], tol = x.H * .002; for (let k = 0; k < P.length; k += 3) if (P[k + 1] < tol) foot.push([P[k], P[k + 2]]); const hu = hull(foot); let edge = -INF; if (hu.length > 2) { edge = INF; for (let k = 0; k < hu.length; k++) { const [ax, az] = hu[k], [bx, bz] = hu[(k + 1) % hu.length], L = Math.hypot(bx - ax, bz - az) || 1; edge = Math.min(edge, ((bx - ax) * (s.com[2] - az) - (bz - az) * (s.com[0] - ax)) / L); } }
  return { p: P, i: O, tau, volume: s.volume, area: s.area, com: s.com, dims: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], lo, hi, tight: closed(O, P.length / 3, true) && s.volume > 0, stands: edge > 0, lean: edge > 0 ? Math.atan2(edge, Math.max(1e-6, s.com[1])) * 180 / Math.PI : 0, parts, wall: x.wall * K, wasOpen: !x.shut, vase: !!x.cut, voxel: G.h * K };
}
/** Binær STL i millimeter, z opp. */
function stl(p, i, title) {
  const n = i.length / 3, b = new ArrayBuffer(84 + 50 * n), d = new DataView(b), u = new Uint8Array(b); const head = ('Terskel Stoperiet, mm, Z opp. ' + title.normalize('NFKD').replace(/[^\x20-\x7e]/g, '')).slice(0, 79); for (let k = 0; k < head.length; k++) u[k] = head.charCodeAt(k); d.setUint32(80, n, true);
  for (let t = 0, q = 84; t < n; t++) { const v = [0, 1, 2].map(e => { const k = i[t * 3 + e] * 3; return [Math.fround(p[k]), Math.fround(-p[k + 2]), Math.fround(p[k + 1])]; }), a = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], c = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]], N = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], L = Math.hypot(...N) || 1; for (const r of [N.map(e => e / L), ...v]) for (const e of r) { d.setFloat32(q, e, true); q += 4; } d.setUint16(q, 0, true); q += 2; }
  return u;
}

/* ================= Varme ================= */
const SB = 5.67e-8, AIR = 293, HOT = 1423, LAPSE = 20; // stråling, romtemperatur og støpetemperatur i kelvin, tid ganger 20
const toLin = c => rgb(c).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const linHex = c => hex(...c.map(v => { v = clamp(v, 0, 1); return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); }));
/** Plancks lov i rødt, grønt og blått, målt mot støpetemperaturen. */
const planck = (um, T) => 1 / (um ** 5 * (Math.exp(14388 / (um * T)) - 1));
const REF = planck(.611, HOT);
function glowOf(T) { const r = planck(.611, T) / REF, g = planck(.549, T) / REF, b = planck(.464, T) / REF, X = 6.4 * r ** .4 * clamp((T - 760) / 90, 0, 1), eye = v => 1 - Math.exp(-X * v), R = eye(1); return R < 1e-4 ? { c: [1, g / r, b / r], e: 0 } : { c: [1, eye(.68 * g / r) / R, eye(.8 * b / r) / R], e: R * 1.04 }; } // øyet mettes: rødt først, så gult, til slutt nesten hvitt
/** Tolv soner med ulik tykkelse. Hver mister varme til rommet (stråling + luft) og jevner seg ut mot resten. */
class Cooling {
  constructor(m, T) {
    const RHO = 8700, CP = 380, K = 60; this.n = 12; const s = Array.from(m.tau).sort((a, b) => a - b), q = f => s[Math.floor(f * (s.length - 1))] || 1; this.edge = Array.from({ length: 12 }, (_, i) => q((i + .5) / 12)); const mean = this.edge.reduce((a, b) => a + b, 0) / 12, L = m.volume / Math.max(1, m.area);
    this.L = this.edge.map(e => Math.max(2e-4, L * (.35 + .65 * e / mean) / 1000)); this.rc = RHO * CP; const ell = Math.cbrt(m.volume) / 1000 / 2; this.k = K / (RHO * CP) / (ell * ell); this.T = this.edge.map(() => T); this.age = 0;
    this.zone = Float32Array.from(m.tau, v => { let i = 0; while (i < 11 && this.edge[i + 1] < v) i++; const a = this.edge[i], b = this.edge[Math.min(11, i + 1)]; return clamp(i + (b > a ? (v - a) / (b - a) : 0), 0, 11); });
  }
  step(dt) { let s = dt * LAPSE; this.age += s; const n = Math.max(1, Math.ceil(s / .5)); s /= n; for (let j = 0; j < n; j++) { const mean = this.mean(); for (let i = 0; i < 12; i++) { const T = this.T[i]; this.T[i] = Math.max(AIR, T + s * (-(.65 * SB * (T ** 4 - AIR ** 4) + 14 * (T - AIR)) / (this.rc * this.L[i]) + Math.min(.6, this.k) * (mean - T))); } } }
  mean() { let a = 0, b = 0; for (let i = 0; i < 12; i++) { a += this.T[i] * this.L[i]; b += this.L[i]; } return a / b; }
}

/* ================= Rommet ================= */
const TABLE = .98, WIDE = 1.72, TALL = 1.78, OPT0 = { height: 120, twist: 0, wall: 0, smooth: 0, plate: false, open: false };
const nf = (v, d = 0) => (d ? v.toFixed(d) : String(Math.round(v))).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, v < 1000 ? '' : ' ');
/** Eksempelet: en riflet klokkeform. */
function bell() { const n = 40, s = 72, p = [], i = []; for (let a = 0; a < n; a++) { const v = a / (n - 1), r = .17 + .3 * (1 - v) ** 1.6 + .09 * Math.sin(v * 7.5 + .4) * (1 - v * .4); for (let b = 0; b < s; b++) { const t = b / s * 2 * Math.PI, k = r * (1 + .1 * Math.cos(8 * (t + v * 1.1))); p.push(k * Math.cos(t), v - .5, k * Math.sin(t)); } } for (let a = 0; a < n - 1; a++) for (let b = 0; b < s; b++) { const c = (b + 1) % s, q = a * s; i.push(q + b, q + s + b, q + c, q + c, q + s + b, q + s + c); } const e = p.length / 3; p.push(0, -.5, 0, 0, .5, 0); for (let b = 0; b < s; b++) { const c = (b + 1) % s, q = (n - 1) * s; i.push(e, b, c, e + 1, q + c, q + b); } return { p, i }; }
const S = {};

room({
  id: 'stoperi', name: 'Støperiet', about: 'Legg en ting på bordet. Den støpes i metall og blir en ekte 3D-fil.', size: [18, 10, 17], accent: '#b5522a',
  setup(w) {
    w.env({ sky: ['#141a2c', '#3b4a72'], ambient: ['#b9a7b4', .4], sun: { dir: [.86, .62, .42], color: '#8fb2ff', intensity: .62 }, floor: { kind: 'sand', color: '#54413a' }, walls: { kind: 'brick', color: '#6a4538' }, ceiling: { color: '#241a1a' }, fog: ['#2a1d1f', 14, 46] });
    const iron = '#2f2b2e', steel = '#575257', brass = '#c79a4b', cream = '#efe4cf', sand = '#8d6a4e'; const saved = w.saved || {};
    Object.assign(S, { w, opt: { ...OPT0, ...(saved.opt || {}) }, phase: 'rest', t: 0, open: 1, tilt: 0, queue: null, dirty: 0, src: { name: 'Klokka', shape: bell(), color: '#d08a3c', example: true }, gift: null, fill: 0, fine: null, tick: 0, spark: 0 });
    for (const k of ['height', 'twist', 'wall', 'smooth']) if (!Number.isFinite(S.opt[k])) S.opt[k] = OPT0[k];

    /* --- støpebordet --- */
    w.lathe({ points: [[0, 0], [1.75, 0], [1.75, .12], [1.25, .2], [1.05, .5], [1.12, .74], [1.62, .82], [1.66, .9], [1.62, TABLE], [0, TABLE]], seg: 64, color: iron, metal: .75, rough: .5 });
    w.torus({ r: 1.64, tube: .035, pos: [0, .9, 0], rot: [Math.PI / 2, 0, 0], color: brass, metal: .85, rough: .3 }); w.disc({ r: 2.9, seg: 64, pos: [0, .012, 0], rot: [-Math.PI / 2, 0, 0], color: '#1f1a1b', metal: .5, rough: .62 }); w.torus({ r: 2.9, tube: .05, pos: [0, .02, 0], rot: [Math.PI / 2, 0, 0], color: steel, metal: .7, rough: .45 });
    const nails = w.instances({ shape: 'cyl', count: 28, color: steel, metal: .7, rough: .4 }); for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * Math.PI; nails.at(i, { pos: [2.62 * Math.cos(a), .03, 2.62 * Math.sin(a)], size: [.11, .05, .11] }); } w.block({ x: 0, z: 0, r: 1.9 });

    const rn = []; for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t; rn.push([u * u * -4.02 + 2 * u * t * -2.5 + t * t * -2.45, .03 + .02 * u, u * u * -3.65 + 2 * u * t * -3 + t * t * -1.1]); } w.tube({ points: rn, r: .27, color: '#2a2021', metal: .3, rough: .8, scale: [1, .35, 1] }); S.run = w.tube({ points: rn.map(q => [q[0], .2, q[2]]), r: .15, color: '#3a1206', glowColor: '#ff5a12', glow: .9, cast: false, scale: [1, .55, 1] });
    const rk = w.instances({ shape: 'box', count: 34, color: '#8e6b5c' }); for (let i = 0; i < 34; i++) { const g = i < 17 ? 0 : 1, j = i % 17, row = j < 7 ? 0 : j < 13 ? 1 : 2, k = j - [0, 7, 13][row]; rk.at(i, { pos: g ? [6.6 - row * .02, .1 + row * .19, -6 + k * .36 + row * .18] : [-7.7 + k * .36 + row * .18, .1 + row * .19, 2.9], size: g ? [.95, .17, .3] : [.3, .17, .95], color: ['#a4785c', '#8c6a5c', '#b98a55'][(i * 7) % 3] }); }
    const rad = w.instances({ shape: 'box', count: 24, color: '#3a2c28' }); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI; rad.at(i, { pos: [4.05 * Math.cos(a), .006, 4.05 * Math.sin(a)], rot: [0, -a, 0], size: [2.1, .012, .05] }); }

    /* --- formkassa: to halvdeler som åpner seg som en altertavle --- */
    const D = 1.02, Hf = 2.16, hz = 1.02; S.half = [-1, 1].map(s => {
      const g = w.group({ pos: [0, TABLE + .01, -hz] }), fr = { color: '#7d6a63', metal: .45, rough: .55, parent: g }; w.box({ size: [.1, Hf + .1, 2 * hz + .1], pos: [s * D, Hf / 2, hz], ...fr }); w.box({ size: [D, .09, 2 * hz + .1], pos: [s * D / 2, .045, hz], ...fr }); w.box({ size: [D, .09, 2 * hz + .1], pos: [s * D / 2, Hf, hz], ...fr }); w.box({ size: [D, Hf, .09], pos: [s * D / 2, Hf / 2, .0], ...fr }); w.box({ size: [D, Hf, .09], pos: [s * D / 2, Hf / 2, 2 * hz], ...fr });
      for (const y of [.5, 1.08, 1.66]) w.box({ size: [.07, .1, 2 * hz + .1], pos: [s * (D + .07), y, hz], color: steel, metal: .7, rough: .45, parent: g }); for (const y of [.36, 1.08, 1.8]) w.box({ size: [D - .1, .09, .07], pos: [s * D / 2, y, 2 * hz + .07], color: '#94807a', metal: .5, rough: .5, parent: g }); for (const x of [.24, .86]) w.box({ size: [.09, Hf - .1, .05], pos: [s * x, Hf / 2, 2 * hz + .06], color: '#94807a', metal: .5, rough: .5, parent: g }); w.cyl({ r: .05, h: Hf + .3, pos: [s * .02, Hf / 2, -.08], color: brass, metal: .8, rough: .35, parent: g }); w.cyl({ r: .045, h: TABLE, pos: [s * D * .6, -TABLE / 2, 2 * hz - .1], color: steel, metal: .6, rough: .5, parent: g }); w.sphere({ r: .1, seg: 16, pos: [s * D * .6, -TABLE + .1, 2 * hz - .1], color: iron, metal: .6, parent: g });
      const n = 46, P = new Float32Array(n * n * 3), I = [], C = new Float32Array(n * n * 3); for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = (b * n + a) * 3; P[k] = 0; P[k + 1] = .06 + b / (n - 1) * (Hf - .1); P[k + 2] = .03 + a / (n - 1) * (2 * hz - .06); } for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const q = b * n + a; s < 0 ? I.push(q, q + n, q + 1, q + 1, q + n, q + n + 1) : I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
      const m = w.mesh({ positions: P, colors: C, indices: I, rough: .95, parent: g }); return { s, g, m, n, depth: new Float32Array(n * n) };
    }); S.sand = toLin(sand); S.seam = w.box({ size: [.035, 1, .02], pos: [0, 2, hz + .06], color: '#ffb25a', glow: 3, visible: false, cast: false });
    S.funnel = w.lathe({ points: [[.07, 0], [.09, .12], [.3, .34], [.33, .34], [.33, .3], [.12, .06], [.1, 0]], seg: 32, pos: [0, TABLE + Hf + .06, 0], color: steel, metal: .7, rough: .45, double: true, visible: false }); S.hz = hz; S.Hf = Hf;

    /* --- digelen i kranen --- */
    w.box({ size: [17.9, .5, .12], pos: [0, 7.6, 0], color: '#4c3a35', metal: .5, rough: .6 }); for (const y of [7.35, 7.85]) w.box({ size: [17.9, .07, .5], pos: [0, y, 0], color: '#4c3a35', metal: .5, rough: .6 }); const riv = w.instances({ shape: 'sphere', count: 58, color: '#7b625a', metal: .6, rough: .4 }); for (let i = 0; i < 58; i++) riv.at(i, { pos: [-8.6 + (i >> 1) * .61, i & 1 ? 7.74 : 7.46, .07], size: .07 });
    const cr = S.crane = w.group({ pos: [.86, 5.2, 0] }); w.box({ size: [.7, .34, .7], pos: [0, 2.12, 0], color: iron, metal: .6, rough: .5, parent: cr }); const ch = w.instances({ shape: 'sphere', count: 9, color: '#8a7f7c', metal: .8, rough: .35, parent: cr }); for (let i = 0; i < 9; i++) ch.at(i, { pos: [0, 1.22 + i * .1, 0], size: i & 1 ? [.05, .15, .1] : [.1, .15, .05] });
    w.tube({ points: [[0, 0, -.74], [0, .45, -.78], [0, 1.1, -.2], [0, 1.16, 0], [0, 1.1, .2], [0, .45, .78], [0, 0, .74]], r: .045, color: steel, metal: .8, rough: .4, parent: cr });
    const la = S.ladle = w.group({ parent: cr }); w.lathe({ points: [[0, -.62], [.42, -.62], [.5, -.56], [.62, .3], [.66, .5], [.6, .5], [.54, .3], [.42, -.4], [0, -.44]], seg: 44, color: '#3b3335', metal: .55, rough: .6, double: true, parent: la }); for (const y of [-.3, .22]) w.torus({ r: .56 + y * .1, tube: .03, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], color: '#6b5a55', metal: .7, rough: .4, parent: la }); w.cyl({ r1: .15, r2: .08, h: .24, pos: [-.66, .45, 0], rot: [0, 0, .9], color: '#3b3335', metal: .55, rough: .6, parent: la }); S.melt = w.disc({ r: .56, pos: [0, .36, 0], rot: [-Math.PI / 2, 0, 0], color: '#ffa742', glow: 2.6, parent: la });
    S.stream = w.cyl({ r1: .05, r2: .035, h: 1, seg: 14, color: '#ffb558', glow: 3.4, visible: false, cast: false });

    /* --- masovnen bakerst til venstre --- */
    const o = w.group({ pos: [-5.5, 0, -5.8], rot: [0, .62, 0] }); w.lathe({ points: [[2.5, 0], [2.5, .5], [2.36, .55], [2.2, 2.9], [1.7, 4.4], [1.02, 5.6], [.92, 10]], seg: 40, color: '#8a4a34', rough: .95, parent: o }); for (const [y, r] of [[.55, 2.42], [3, 2.2], [4.45, 1.7], [5.6, 1.06], [7.6, .98]]) w.torus({ r, tube: .06, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], color: iron, metal: .6, rough: .5, parent: o });
    const arch = (r, h, seg, col, z) => { const P = [], C = [], I = [], mid = [0, h * .55, 0]; P.push(...mid); C.push(...col(0)); const ring = [[-r, 0], [-r, h]]; for (let i = 1; i < seg; i++) { const a = Math.PI - i / seg * Math.PI; ring.push([r * Math.cos(a), h + r * Math.sin(a)]); } ring.push([r, h], [r, 0]); for (const [x, y] of ring) { P.push(x, y, 0); C.push(...col(1)); } for (let i = 1; i < ring.length; i++) I.push(0, i + 1, i); I.push(0, 1, ring.length); return w.mesh({ positions: P, colors: C, indices: I, pos: [0, .62, z + .1], glowColor: '#ff7a26', glow: 1.5, parent: o, cast: false }); };
    S.mouth = arch(.78, .95, 18, k => k ? [2.4, .5, .05] : [9, 5, 1.6], 2.34); const vo = w.instances({ shape: 'box', count: 25, color: '#c3a489', rough: .9, parent: o }); for (let i = 0; i < 25; i++) { const c = i < 6 || i > 18; if (c) { const s = i < 6 ? -1 : 1, y = (i < 6 ? i : i - 19) * .17 + .7; vo.at(i, { pos: [s * .92, y, 2.44], size: [.26, .15, .4], color: i % 2 ? '#c3a489' : '#a98a70' }); } else { const a = Math.PI - (i - 5.5) / 13 * Math.PI; vo.at(i, { pos: [.92 * Math.cos(a), 1.57 + .92 * Math.sin(a), 2.44], rot: [0, 0, a - Math.PI / 2], size: [.2, .28, .4], color: i % 2 ? '#c3a489' : '#a98a70' }); } }
    w.box({ size: [2.3, .16, .9], pos: [0, .54, 2.6], color: '#a98a70', rough: .9, parent: o }); w.block({ x: -5.5, z: -5.8, r: 2.6 }); S.fire = w.light({ color: '#ff7b2e', intensity: 12, range: 9.5, pos: [-3.4, 1.7, -2.9] });

    /* --- høye vinduer med blått morgenlys --- */
    const bars = w.instances({ shape: 'box', count: 3 * 9, color: '#241d20', rough: .8 }); [-.6, -3.6, -6.6].forEach((z, k) => {
      const P = [], C = [], I = [], r = 1.05, y0 = 3.2, y1 = 7.1, col = y => { const t = (y - y0) / (y1 + r - y0); return [mix(.95, .16, t), mix(1.05, .32, t), mix(1.35, .95, t)]; }; const ring = [[-r, y0], [-r, y1]]; for (let i = 1; i < 16; i++) { const a = Math.PI - i / 16 * Math.PI; ring.push([r * Math.cos(a), y1 + r * Math.sin(a)]); } ring.push([r, y1], [r, y0]); P.push(0, 5.4, 0); C.push(...col(5.4)); for (const [x, y] of ring) { P.push(x, y, 0); C.push(...col(y)); } for (let i = 1; i < ring.length; i++) I.push(0, i + 1, i); I.push(0, 1, ring.length); w.mesh({ positions: P, colors: C, indices: I, pos: [8.95, 0, z], rot: [0, -Math.PI / 2, 0], glowColor: '#6f9cf0', glow: .85, cast: false });
      for (let i = 0; i < 9; i++) { const v = i < 3; bars.at(k * 9 + i, v ? { pos: [8.9, 5.6, z + (i - 1) * .7], size: [.06, i === 1 ? 5 : 4.6, .06] } : i < 8 ? { pos: [8.9, 3.3 + (i - 3) * .95, z], size: [.06, .06, 2.1] } : { pos: [8.8, 3.12, z], size: [.36, .14, 2.5], color: '#7b5c4d' }); }
      const a = [8.9, 7.6, z], len = 9.5, dx = -8.6, dy = -6.3, dz = -3.6; w.mesh({ positions: [a[0], 7.6, z - 1, a[0], 7.6, z + 1, a[0], 3.3, z - 1, a[0], 3.3, z + 1, a[0] + dx, 7.6 + dy - 1.3, z - 1 + dz, a[0] + dx, 7.6 + dy - 1.3, z + 1 + dz, a[0] + dx * .38, .02, z - 1 + dz * .38, a[0] + dx * .38, .02, z + 1 + dz * .38], indices: [0, 1, 5, 0, 5, 4, 2, 7, 3, 2, 6, 7, 1, 3, 7, 1, 7, 5, 0, 6, 2, 0, 4, 6], color: '#5f86d8', glow: .5, opacity: .07, double: true, cast: false });
    });

    /* --- svinghjulet på bakveggen --- */
    const wh = S.wheel = w.group({ pos: [5.3, 4.1, -8.05] }); w.torus({ r: 2, tube: .15, color: '#51403c', metal: .55, rough: .55, parent: wh }); w.torus({ r: .42, tube: .13, color: '#6b534c', metal: .6, rough: .5, parent: wh }); for (let i = 0; i < 3; i++) w.box({ size: [3.9, .14, .1], rot: [0, 0, i * Math.PI / 3], color: '#51403c', metal: .55, rough: .55, parent: wh });

    /* --- hylla med det som er støpt før --- */
    for (const y of [1.02, 2.14]) w.box({ size: [.8, .09, 5.4], pos: [8.3, y, 4.2], color: '#7a5138', rough: .85 }); for (const z of [1.6, 4.2, 6.8]) w.box({ size: [.7, 2.2, .09], pos: [8.32, 1.1, z], color: '#5d3d2c', rough: .85 }); w.block({ min: [7.8, 1.4], max: [9, 7] }); S.shelf = []; const ex = [[.9, .8, .3, .25, .3, .5, .35, .2], [.2, .9, .95, .6, .3, .2, .4, .45], [1, .2, .2, .2, .2, .2, .7, .7, .1], [.6, .5, .8, .5, .8, .5, .8, .3]]; const old = (saved.shelf || []).filter(q => q && q.p && q.i); S.rows = old.slice(-6); while (S.rows.length < 4) { const l = lathe(ex[S.rows.length], 30); S.rows.unshift({ p: l.p.map(v => Math.round(v * 1000)), i: l.i, c: ['#b98246', '#8f8a86', '#b0603c', '#c79a4b'][S.rows.length % 4] }); } drawShelf();

    /* --- tavlene: mål til venstre, spaker til høyre --- */
    const info = w.group({ pos: [-4.85, 0, .5], rot: [0, .6, 0], scale: .86 }), board = (g, W, H, y) => { w.box({ size: [W + .12, H + .12, .06], pos: [0, y, -.045], color: '#6b4a34', rough: .7, parent: g }); w.box({ size: [W, H, .05], pos: [0, y, -.02], color: cream, rough: .55, parent: g }); for (const x of [-W / 2 + .2, W / 2 - .2]) w.box({ size: [.09, y, .09], pos: [x, y / 2 - .3, -.12], color: '#4a3428', rough: .8, parent: g }); };
    board(info, 3, 2.3, 1.62); const T = (o2) => w.text({ color: '#33241c', align: 'left', parent: info, ...o2 }); S.title = T({ text: 'Klokka', size: .17, weight: 700, pos: [-1.36, 2.5, .02], max: 2.7 }); S.keys = T({ text: 'Mål\nRominnhold\nI PLA-plast\nTråd 1,75 mm\nTett\nStår', size: .105, color: '#7a5f4e', pos: [-1.36, 1.74, .02] }); S.vals = T({ text: ' ', size: .105, weight: 650, pos: [-.32, 1.74, .02] }); S.temp = T({ text: '1150 °C', size: .2, weight: 700, color: '#b5401a', pos: [-1.36, .82, .02] }); S.note = T({ text: 'kjøles 20 ganger så fort som ekte', size: .062, color: '#7a5f4e', pos: [-.1, .8, .02], max: 1.5 }); w.block({ x: -4.85, z: .5, r: .8 });
    const pan = w.group({ pos: [4.6, 0, .2], rot: [0, -.58, 0], scale: .86 }); board(pan, 3.5, 2.5, 1.62); const sl = (k, y, min, max, step, f) => { const q = w.slider({ label: f(S.opt[k]), min, max, step, value: S.opt[k], width: 1.35, pos: [-.88, y, .06], color: '#b5522a', parent: pan, onChange: v => { S.opt[k] = v; q.set({ label: f(v) }); change(); } }); return q; };
    S.sl = { height: sl('height', 2.56, 20, 250, 5, v => `Høyde ${nf(v)} mm`), twist: sl('twist', 2.04, -360, 360, 15, v => v ? `Vri ${nf(v)}°` : 'Vri: ingen'), wall: sl('wall', 1.52, 0, 12, .5, v => v ? `Hul, vegg ${nf(v, v % 1 ? 1 : 0)} mm` : 'Massiv'), smooth: sl('smooth', 1, 0, 10, 1, v => v ? `Jevn ${v} av 10` : 'Jevn: av') };
    const B = (label, x, y, color, f) => w.button({ label, pos: [x, y, .04], color, parent: pan, onClick: f }); S.bPlate = B(plateL(), .42, 2.5, '#6f7f8f', () => { S.opt.plate = !S.opt.plate; S.bPlate.set({ label: plateL() }); change(); }); S.bOpen = B(openL(), 1.24, 2.5, '#6f7f8f', () => { S.opt.open = !S.opt.open; if (S.opt.open && !S.opt.wall) { S.opt.wall = 3; S.sl.wall.set({ value: 3, label: 'Hul, vegg 3 mm' }); } S.bOpen.set({ label: openL() }); change(); });
    B('Støp på nytt', .83, 1.74, '#b5522a', () => begin(S.src)); B('Ta med', .42, 1.02, '#c79a4b', () => { if (S.phase !== 'rest' || S.queue || S.dirty) S.w.say('Vent til formen er åpen igjen.'); else if (S.fine) give(); }); B('Lag 3D-fil', 1.24, 1.02, '#2f7f6a', exportFile); w.block({ x: 4.6, z: .2, r: .9 });
    w.light({ color: '#ffe2ba', intensity: 6, range: 9, pos: [0, 5.2, 6.4] }); S.heat = w.light({ color: '#ff9a4a', intensity: 0, range: 11, pos: [0, 2.3, 1.5] });
    w.box({ size: [1.75, .3, .05], pos: [0, .5, 1.62], rot: [-.12, 0, 0], color: cream, rough: .6 }); w.text({ text: 'Legg en ting på bordet', size: .1, color: '#33241c', weight: 650, pos: [0, .505, 1.656], rot: [-.12, 0, 0] });

    /* --- målestaven --- */
    const ru = w.group({ pos: [1.28, TABLE, .55], rot: [0, -.25, 0] }); w.box({ size: [.16, TALL + .06, .03], pos: [0, TALL / 2, 0], color: brass, metal: .75, rough: .35, parent: ru }); const tk = w.instances({ shape: 'box', count: 21, color: '#2a1d14', parent: ru }); for (let i = 0; i < 21; i++) tk.at(i, { pos: [i % 10 ? -.045 : -.02, i / 20 * TALL, .018], size: [i % 10 ? i % 5 ? .05 : .07 : .12, .008, .006] }); S.rule = [0, .5, 1].map(k => w.text({ text: '0', size: .075, color: '#f6e6c4', align: 'left', weight: 650, pos: [.11, k * TALL, .02], parent: ru })); S.ruler = ru;
    S.sparks = w.points({ count: 260, size: .06, add: true, color: '#ffb066' }); S.sp = Array.from({ length: 260 }, () => ({ x: 0, y: -9, z: 0, u: 0, v: 0, q: 0, l: 0, m: 1 })); for (let i = 0; i < 260; i++) S.sparks.data[i * 3 + 1] = -9;
    if (saved.last && saved.last.p && saved.last.i) S.src = { name: saved.last.n || 'Støpt form', shape: { p: saved.last.p.map(v => v / 1000), i: saved.last.i }, color: saved.last.c || '#d08a3c', done: true }; begin(S.src);
  },

  receive(w, thing) { const s = thing.as('shape'); begin({ name: thing.name, shape: s, color: thing.as('color'), thing }); },

  update(w, t, dt) {
    S.t += dt; S.tick += dt; const e = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
    if (S.dirty && t > S.dirty && S.phase === 'rest') { S.dirty = 0; cast(true); persist(); }
    if (S.phase === 'close') { S.open = Math.max(0, S.open - dt * 1.5); if (S.open === 0) { cast(false); S.obj?.visible(false); S.phase = 'pour'; S.t = 0; S.funnel.visible(true); w.play([{ n: 36, b: .5 }], { wave: 'bell', gain: .4 }); w.play([40, 43, 47, 52].map(n => ({ n, b: .75 })), { wave: 'organ', bpm: 100, gain: .12 }); } }
    else if (S.phase === 'pour') { const k = S.t / 2.9; S.tilt = clamp(k < .22 ? e(k / .22) : k > .85 ? 1 - e((k - .85) / .15) : 1, 0, 1); S.fill = clamp((k - .2) / .66, 0, 1); const on = k > .2 && k < .88; S.stream.visible(on); S.seam.visible(S.fill > .01); if (on) burst(3, 0, TABLE + S.Hf + .4, .05, 1.5); if (k >= 1) { S.phase = 'open'; S.t = 0; S.tilt = 0; S.obj?.visible(true); S.cool = S.fine ? new Cooling(S.fine, HOT) : null; S.paint = 0; S.funnel.visible(false); S.stream.visible(false); burst(60, 0, 2, .7, 2.4); w.play([{ n: 43, b: 1 }, { n: 55, b: 1 }], { wave: 'bell', gain: .35 }); } }
    else if (S.phase === 'open') { S.open = Math.min(1, S.open + dt * .8); S.seam.visible(false); if (S.open === 1) { S.phase = 'rest'; S.todo = S.src.example ? [] : [...(S.src.thing ? [give] : []), ...(S.src.done ? [] : [shelve]), keepLast]; S.src.done = true; } }
    else if (S.todo && S.todo.length) S.todo.shift()(); // tungt arbeid fordeles, ett steg per bilde
    else if (S.queue) { const q = S.queue; S.queue = null; begin(q); }
    const a = e(S.open) * 1.36; for (const h of S.half) h.g.rot(0, h.s * a, 0);
    const lift = S.phase === 'pour' ? Math.min(1, S.t * 3) : Math.max(0, (S.low || 0) - dt); S.low = lift; const cy = 5.2 - .72 * e(lift), th = S.tilt * .92; S.crane.pos(.86 + Math.sin(t * .5) * .015, cy, 0); S.ladle.rot(0, 0, th + Math.sin(t * .7) * .012);
    if (S.phase === 'pour') { const x = .86 - .76 * Math.cos(th) - .46 * Math.sin(th), y = cy - .76 * Math.sin(th) + .46 * Math.cos(th), b = TABLE + S.Hf + .2, wob = 1 + .22 * Math.sin(t * 31); S.stream.set({ pos: [x * .5, (y + b) / 2, 0], scale: [wob, Math.max(.05, y - b), wob], rot: [0, 0, Math.atan2(-x, y - b) * -1] }); const fh = Math.max(.02, S.fill * (S.Hf - .15)); S.seam.set({ pos: [0, TABLE + .08 + fh / 2, S.hz + .055], scale: [1 + .3 * Math.sin(t * 23), fh, 1] }); }
    if (S.cool && S.open > .02) { S.cool.step(dt); S.paint -= dt; if (S.paint <= 0) { S.paint = S.cool.mean() > 700 ? .1 : .35; paintMetal(); } }
    const hot = S.cool ? glowOf(S.cool.mean()).e / 1.04 : 0, pourGlow = S.phase === 'pour' ? .55 * S.tilt : 0; S.heat.set({ intensity: (S.phase === 'pour' ? 13 : 3.4) * Math.max(hot * Math.min(1, S.open * 2.5), pourGlow) * (1 + .05 * Math.sin(t * 17)), pos: [0, S.phase === 'pour' ? 3.6 : 1.75, S.phase === 'pour' ? 1.4 : 0] });
    const fl = 1 + .1 * Math.sin(t * 9.1) + .07 * Math.sin(t * 23.7 + 1) + .05 * Math.sin(t * 3.3); S.fire.set({ intensity: 12 * fl }); S.mouth.glow(1.4 * fl); S.run.glow((S.phase === 'pour' ? 1.8 : .8) * fl); S.melt.glow(2.4 + .3 * Math.sin(t * 2.1)); S.wheel.rot(0, 0, -t * .12);
    S.spark += dt * 14; while (S.spark > 1) { S.spark--; const r = w.random; add(-3.75 + (r() - .5) * .6, 1.2 + r() * .7, -3.45 + (r() - .5) * .6, (r() - .2) * .5, .6 + r() * 1.1, (r() - .2) * .6, 1.6 + r() * 2, 1); } fly(dt);
    if (S.tick > .25) { S.tick = 0; const T = S.phase === 'pour' ? HOT : S.phase === 'close' ? AIR : S.cool ? S.cool.mean() : AIR, s = `${nf(T - 273)} °C`; if (s !== S.shown) { S.shown = s; S.temp.set({ text: s, color: T > 760 ? '#c8401a' : '#33241c' }); } }
  },
});

const plateL = () => S.opt.plate ? 'Fot: på' : 'Fot: av', openL = () => S.opt.open ? 'Topp: åpen' : 'Topp: lukket';
function begin(src) { if (S.phase !== 'rest') { if (src !== S.src) S.queue = src; return; } S.src = src; S.todo = []; S.phase = 'close'; S.t = 0; S.dirty = 0; if (S.gift) { S.w.unthing(S.gift); S.gift = null; } }
function change() { S.dirty = S.w.t + .22; }
/** Regn ut formen med spakene som de står, og bytt ut støpegodset. */
function cast(reheat) {
  const w = S.w; let m = null; try { m = mould(S.src.shape, S.opt, 15000); } catch (e) { m = null; } if (!m) { const l = lathe(resample([.5, .7, .4, .6, .3], 14)); S.src = { ...S.src, shape: l }; m = mould(l, S.opt, 15000); } if (!m) return; const old = S.cool; S.fine = m; S.obj?.remove();
  const k = Math.min(TALL / m.dims[1], WIDE / Math.max(m.dims[0], m.dims[2])), c = [(m.lo[0] + m.hi[0]) / 2, (m.lo[2] + m.hi[2]) / 2], P = new Float32Array(m.p.length); for (let q = 0; q < P.length; q += 3) { P[q] = (m.p[q] - c[0]) * k; P[q + 1] = m.p[q + 1] * k; P[q + 2] = (m.p[q + 2] - c[1]) * k; }
  const h = toHsl(S.src.color); S.base = toLin(hsl(h[0], clamp(h[1] * .75, .1, .62), clamp(h[2], .4, .62))).map((v, i) => mix(v, toLin('#b97b3e')[i], .45)); S.obj = w.mesh({ positions: P, indices: m.i, colors: new Float32Array(P.length).fill(.1), metal: .8, rough: .36, pos: [0, TABLE + .005, 0] }); S.scale = k;
  if (reheat) { S.cool = new Cooling(m, 1240); S.paint = 0; if (old) S.cool.age = 0; paintMetal(); w.play([{ n: 50 + Math.round(S.opt.height / 12), b: .3 }], { wave: 'marimba', gain: .2 }); } imprint(P); facts();
}
/** Avtrykket i sanden: hvor dypt formen går inn i hver halvdel. */
function imprint(P) {
  for (const h of S.half) { const n = h.n, d = h.depth.fill(0), X = h.m.positions; for (let q = 0; q < P.length; q += 3) { const x = P[q] * h.s; if (x <= 0) continue; const a = Math.round((P[q + 2] + S.hz - .03) / (2 * S.hz - .06) * (n - 1)), b = Math.round((P[q + 1] - .06) / (S.Hf - .1) * (n - 1)); if (a < 1 || b < 1 || a > n - 2 || b > n - 2) continue; const k = b * n + a; if (x > d[k]) d[k] = x; }
    for (let r = 0; r < 2; r++) { const c = d.slice(); for (let b = 1; b < n - 1; b++) for (let a = 1; a < n - 1; a++) { const k = b * n + a, s = (c[k - 1] > 0) + (c[k + 1] > 0) + (c[k - n] > 0) + (c[k + n] > 0); if (!c[k] && s >= 3) d[k] = (c[k - 1] + c[k + 1] + c[k - n] + c[k + n]) / s; else if (c[k] && r) d[k] = c[k] * .6 + (c[k - 1] + c[k + 1] + c[k - n] + c[k + n]) * .1; } }
    for (let k = 0; k < n * n; k++) X[k * 3] = h.s * Math.min(.95, d[k]); h.m.touch('positions'); }
}
/** Farge hvert punkt etter hvor varmt det er akkurat der. */
function paintMetal() {
  if (!S.obj || !S.cool) return; const C = S.obj.colors, Z = S.cool.zone, T = S.cool.T, mean = S.cool.mean(), g = glowOf(mean), lut = []; for (let i = 0; i <= 44; i++) { const f = i / 4, a = Math.floor(f), Ti = mix(T[a], T[Math.min(11, a + 1)], f - a), q = glowOf(Ti), scale = clamp((Ti - 480) / 500, 0, 1); lut.push(q.c.map((v, j) => S.base[j] * (1 - .92 * scale) + Math.max(0, v * q.e - g.c[j] * g.e) * 1.1)); }
  for (let v = 0, k = 0; v < Z.length; v++, k += 3) { const c = lut[Math.round(Z[v] * 4)]; C[k] = c[0]; C[k + 1] = c[1]; C[k + 2] = c[2]; } S.obj.touch('colors'); const hot = clamp((mean - 620) / 500, 0, 1); S.obj.set({ glowColor: linHex(g.c), glow: g.e, metal: .8 * (1 - hot), rough: .36 + .4 * hot });
  const im = glowOf(293 + (mean - 293) * .93); for (const h of S.half) { const C2 = h.m.colors, n = h.n * h.n; for (let q = 0; q < n; q++) { const d = clamp(h.depth[q] * 7, 0, 1); for (let j = 0; j < 3; j++) C2[q * 3 + j] = S.sand[j] * (1 - .5 * d) + d * im.c[j] * im.e * .5; } h.m.touch('colors'); }
}
function facts() {
  const m = S.fine, cm3 = m.volume / 1000, g = cm3 * 1.24, metre = m.volume / (Math.PI * .875 ** 2) / 1000; m.grams = g; S.title.text(((S.src.name || 'Uten navn').length > 24 ? (S.src.name || '').slice(0, 23) + '…' : S.src.name || 'Uten navn') + (S.src.example ? ' (eksempel)' : ''));
  const pr = v => nf(v, v < 10 ? 1 : 0); S.vals.text([`${nf(m.dims[0])} × ${nf(m.dims[1])} × ${nf(m.dims[2])} mm`, `${pr(cm3)} cm³`, `${pr(g)} g`, `${pr(metre)} meter`, m.tight ? m.wasOpen ? 'ja, åpen form fikk vegg' : `ja, ${nf(m.i.length / 3)} trekanter` : 'nei', m.parts > 1 ? `løse deler: ${m.parts - 1}` : m.stands && m.lean >= 1 ? `ja, tåler ${nf(m.lean)}° helning` : 'nei, slå på fot'].join('\n')); [0, .5, 1].forEach((k, i) => S.rule[i].text(i === 2 ? `${nf(m.dims[1])} mm` : nf(m.dims[1] * k))); if (S.opt.wall && m.wall) S.sl.wall.set({ label: `Hul, vegg ${nf(m.wall, 1)} mm` }); const top = m.dims[1] * S.scale; S.ruler.scale(1, top / TALL, 1);
}
function give() {
  const w = S.w, m = S.fine; if (!m) return; let c = null; try { c = mould(S.src.shape, S.opt, 2600); } catch (e) { c = null; } if (!c) return; const big = Math.max(...c.dims), P = c.p.map((v, k) => +((k % 3 === 1 ? v - c.dims[1] / 2 : v) / big).toFixed(4)); if (S.gift) w.unthing(S.gift);
  S.gift = w.thing({ name: ('Støpt ' + S.src.name.replace(/^Støpt /, '')).slice(0, 60), from: S.src.thing, pos: [-.62, TABLE + .45, 1.32], facets: { shape: { p: P, i: c.i }, number: +m.grams.toFixed(1), color: S.src.color, text: `${S.src.name}, støpt: ${nf(m.dims[0])} × ${nf(m.dims[1])} × ${nf(m.dims[2])} mm, ${nf(m.grams, m.grams < 10 ? 1 : 0)} g i PLA.` } });
}
async function exportFile() {
  if (S.phase !== 'rest' || S.queue || S.dirty) { S.w.say('Vent til formen er åpen igjen, så får du riktig fil.'); return; }
  const w = S.w, m = S.fine; if (!m) return; if (!m.tight) { w.say('Formen er ikke tett. Prøv å jevne den litt.'); return; } const name = (S.src.name || 'form').toLowerCase().replace(/[^a-z0-9æøå]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'form';
  const ok = await w.download({ filename: `${name}-${Math.round(m.dims[1])}mm.stl`, data: stl(m.p, m.i, S.src.name || '') }); w.say(ok ? `Ferdig: ${nf(m.dims[1])} mm høy, ${nf(m.grams, m.grams < 10 ? 1 : 0)} g i PLA. Filen er i millimeter.` : 'Filen ble ikke lagret.');
}
const pack = n => { let c = null; try { c = mould(S.src.shape, S.opt, n); } catch (e) { c = null; } if (!c) return null; const big = Math.max(...c.dims); return { p: c.p.map((v, k) => Math.round((k % 3 === 1 ? v - c.dims[1] / 2 : v) / big * 1000)), i: c.i, c: S.src.color, n: S.src.name }; };
function shelve() { const s = pack(700); if (s) { S.rows.push({ p: s.p, i: s.i, c: s.c }); while (S.rows.length > 6) S.rows.shift(); drawShelf(); } }
function keepLast() { S.last = pack(1800); persist(); }
function persist() { const o = S.opt; S.w.save({ opt: { height: o.height, twist: o.twist, wall: o.wall, smooth: o.smooth, plate: o.plate, open: o.open }, last: S.last || (S.w.saved && S.w.saved.last) || null, shelf: S.rows.filter(r => r.p.length > 0).slice(-6) }); }
function drawShelf() { for (const h of S.shelf) h.remove(); S.shelf = S.rows.map((r, k) => { const P = r.p.map(v => v / 1000 * .82); let y = INF; for (let q = 1; q < P.length; q += 3) y = Math.min(y, P[q]); const h = toHsl(r.c || '#b98246'); return S.w.mesh({ positions: P, indices: r.i, color: hsl(h[0], Math.min(.5, h[1]), clamp(h[2], .35, .6)), metal: .8, rough: .34, pos: [8.22, (k < 3 ? 1.07 : 2.19) - y, 2.35 + (k % 3) * 1.85], rot: [0, k, 0] }); }); }
function add(x, y, z, u, v, q, l, m) { const s = S.sp[S.head = ((S.head || 0) + 1) % S.sp.length]; Object.assign(s, { x, y, z, u, v, q, l, m: l, g: m }); }
function burst(n, x, y, z, p) { const r = S.w.random; for (let i = 0; i < n; i++) { const a = r() * 6.283, b = r() * p; add(x, y, z, Math.cos(a) * b, 1 + r() * p, Math.sin(a) * b, .5 + r() * .8, 0); } }
function fly(dt) { const D = S.sparks.data, C = S.sparks.colors; S.sp.forEach((s, i) => { const k = i * 3; if (s.l <= 0) { D[k + 1] = -9; return; } s.l -= dt; s.v += (s.g ? .25 : -5.5) * dt; s.x += s.u * dt + (s.g ? Math.sin(s.l * 5 + i) * .1 * dt : 0); s.y += s.v * dt; s.z += s.q * dt; if (s.y < .05) { s.y = .05; s.v *= -.3; s.u *= .6; s.q *= .6; } D[k] = s.x; D[k + 1] = s.y; D[k + 2] = s.z; const e = clamp(s.l / s.m, 0, 1); C[k] = 2.2 * e; C[k + 1] = 1.1 * e * e; C[k + 2] = .35 * e ** 3; }); S.sparks.touch(); S.sparks.touch('colors'); }
