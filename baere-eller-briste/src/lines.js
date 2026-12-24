// Kraftlinjer og piler, tegnet på et vanlig 2D-lerret som ligger oppå lysbordet. Lerretet er view.w·dpr × view.h·dpr piksler,
// og den som eier det, tømmer det før hvert bilde. Linjene følger hovedspenningene: trykk er kjølige, hele linjer, strekk er varme og stiplet.
import { slipper } from './optics.js';

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), tall = (v, d) => v.toFixed(d).replace('.', ','), kutt = s => (s.includes(',') ? s.replace(/,?0+$/, '') : s);
// 20 → «20 kg», 1500 → «1,5 t», .25 → «250 g»
export const vekt = kg => (kg >= 1000 ? `${kutt(tall(kg / 1000, kg < 1e4 ? 2 : kg < 1e5 ? 1 : 0))} t` : kg >= 1 ? `${kutt(tall(kg, kg < 10 ? 2 : kg < 100 ? 1 : 0))} kg` : `${Math.max(1, Math.round(kg * 1000))} g`);
// 245 → «245 N», 1250 → «1,25 kN»
export const kraft = F => { const a = Math.abs(F), [v, e] = a < 999.5 ? [a, 'N'] : a < 999500 ? [a / 1e3, 'kN'] : [a / 1e6, 'MN']; return `${tall(v, e === 'N' ? (v < 9.95 ? 1 : 0) : v < 9.995 ? 2 : v < 99.95 ? 1 : 0)} ${e}`; };

// ---------- spenningen i et punkt ----------
// Jevner spenningen ut til en glatt flate. For hvert hjørne i nettet tilpasses en andregradsflate til punktene rundt med minste
// kvadraters metode. Det gir verdien og stigningen i hjørnet som faste vekter, så hver ny belastning bare koster noen ganginger.
const former = new WeakMap(); export const glatting = fem => former.get(fem) || (former.set(fem, lagGlatting(fem)), former.get(fem));
function lagGlatting(fem) {
  const { n, ne, el, x, y } = fem, nr = new Int32Array(n).fill(-1), hj = [], ved = []; for (let e = 0; e < ne; e++) for (let k = 0; k < 3; k++) { const v = el[e * 6 + k]; if (nr[v] < 0) { nr[v] = hj.length; hj.push(v); ved.push([]); } ved[nr[v]].push(e); }
  const start = new Int32Array(hj.length + 1), ID = [], VK = [], A = new Float64Array(36), B = new Float64Array(6), merke = new Int32Array(n).fill(-1);
  for (let c = 0; c < hj.length; c++) {
    const v0 = hj[c], P = [], ta = e => { for (let k = 0; k < 6; k++) { const v = el[e * 6 + k]; if (merke[v] !== c) { merke[v] = c; P.push(v); } } }; ved[c].forEach(ta); if (P.length < 13) for (const v of P.slice()) if (nr[v] >= 0) ved[nr[v]].forEach(ta);
    let R = 0; for (const v of P) R = Math.max(R, Math.hypot(x[v] - x[v0], y[v] - y[v0])); R = R || 1; A.fill(0); const F = P.map(v => { const X = (x[v] - x[v0]) / R, Y = (y[v] - y[v0]) / R, w = Math.exp(-2.6 * (X * X + Y * Y)); return [1, X, Y, X * X, X * Y, Y * Y, w]; }); for (const f of F) for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) A[i * 6 + j] += f[6] * f[i] * f[j];
    for (let i = 0; i < 6; i++) A[i * 6 + i] += (i > 2 ? 2e-3 : 1e-7) * F.length; for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) { let q = A[i * 6 + j]; for (let k = 0; k < j; k++) q -= A[i * 6 + k] * A[j * 6 + k]; A[i * 6 + j] = i === j ? Math.sqrt(Math.max(q, 1e-12)) : q / A[j * 6 + j]; }
    const K = [0, 1, 2].map(r => { B.fill(0); B[r] = 1; for (let i = 0; i < 6; i++) { for (let k = 0; k < i; k++) B[i] -= A[i * 6 + k] * B[k]; B[i] /= A[i * 6 + i]; } for (let i = 5; i >= 0; i--) { for (let k = i + 1; k < 6; k++) B[i] -= A[k * 6 + i] * B[k]; B[i] /= A[i * 6 + i]; } return Float64Array.from(B, q => (r ? q / R : q)); });
    P.forEach((v, i) => { ID.push(3 * v); for (const k of K) { let q = 0; for (let j = 0; j < 6; j++) q += k[j] * F[i][j]; VK.push(q * F[i][6]); } }); start[c + 1] = ID.length;
  } return { nr, start, id: Int32Array.from(ID), vk: Float32Array.from(VK), ut: new Float32Array(hj.length * 9), n: hj.length };
}
export function glatt(G, s) {
  const { start, id, vk, ut, n } = G; for (let c = 0, i = 0; c < n; c++) { let a = 0, b = 0, d = 0, ax = 0, bx = 0, dx = 0, ay = 0, by = 0, dy = 0; for (const m = start[c + 1]; i < m; i++) { const v = id[i], w = vk[3 * i], wx = vk[3 * i + 1], wy = vk[3 * i + 2], p = s[v], q = s[v + 1], r = s[v + 2]; a += w * p; b += w * q; d += w * r; ax += wx * p; bx += wx * q; dx += wx * r; ay += wy * p; by += wy * q; dy += wy * r; } const o = c * 9; ut[o] = a; ut[o + 1] = b; ut[o + 2] = d; ut[o + 3] = ax; ut[o + 4] = bx; ut[o + 5] = dx; ut[o + 6] = ay; ut[o + 7] = by; ut[o + 8] = dy; } return ut;
}
const q = { xx: 0, yy: 0, xy: 0, e: 0, a: 0, b: 0, c: 0 };
// Samme tredjegradsflate som skjermkortet bruker. s er tallene fra glatt().
function les(f, G, s, x, y) {
  const e = f.find(x, y); if (e < 0) return false; const a = f.L1, b = f.L2, c = f.L3, i = f.el[e * 6], j = f.el[e * 6 + 1], k = f.el[e * 6 + 2], A = 9 * G.nr[i], B = 9 * G.nr[j], C = 9 * G.nr[k], px = (f.x[j] - f.x[i]) / 3, py = (f.y[j] - f.y[i]) / 3, qx = (f.x[k] - f.x[i]) / 3, qy = (f.y[k] - f.y[i]) / 3, rx = qx - px, ry = qy - py;
  const verdi = o => { const va = s[A + o], vb = s[B + o], vc = s[C + o], ax = s[A + 3 + o], ay = s[A + 6 + o], bx = s[B + 3 + o], by = s[B + 6 + o], cx = s[C + 3 + o], cy = s[C + 6 + o], ab = va + ax * px + ay * py, ac = va + ax * qx + ay * qy, ba = vb - bx * px - by * py, bc = vb + bx * rx + by * ry, ca = vc - cx * qx - cy * qy, cb = vc - cx * rx - cy * ry, m = (ab + ac + ba + bc + ca + cb) / 4 - (va + vb + vc) / 6; return va * a * a * a + vb * b * b * b + vc * c * c * c + 3 * (a * a * (ab * b + ac * c) + b * b * (ba * a + bc * c) + c * c * (ca * a + cb * b)) + 6 * m * a * b * c; };
  q.xx = verdi(0); q.yy = verdi(1); q.xy = verdi(2); q.e = e; q.a = a; q.b = b; q.c = c; return true;
}
// Hovedspenning nr. i (0 størst, 1 minst): verdi og retning
const hoved = i => { const m = (q.xx + q.yy) / 2, d = (q.xx - q.yy) / 2, r = Math.hypot(d, q.xy), t = .5 * Math.atan2(q.xy, d) + (i ? Math.PI / 2 : 0); return [i ? m - r : m + r, Math.cos(t), Math.sin(t)]; };

// ---------- jevnt fordelte linjer (Jobard og Lefer) ----------
function finn(f, G, s, avst, gulv) {
  const ut = [], steg = avst * .30, frø = []; for (let e = 0; e < f.ne; e++) { const a = f.el[e * 6], b = f.el[e * 6 + 1], c = f.el[e * 6 + 2]; frø.push([(f.x[a] + f.x[b] + f.x[c]) / 3, (f.y[a] + f.y[b] + f.y[c]) / 3]); }
  for (let i = 0; i < 2; i++) {
    const rute = new Map(), key = (x, y) => Math.floor(x / avst) * 73856093 ^ Math.floor(y / avst) * 19349663, put = (x, y, id) => { const k = key(x, y), g = rute.get(k); g ? g.push(x, y, id) : rute.set(k, [x, y, id]); };
    const fri = (x, y, d, id) => { const d2 = d * d; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const g = rute.get(key(x + a * avst, y + b * avst)); if (g) for (let j = 0; j < g.length; j += 3) if (g[j + 2] !== id && (g[j] - x) ** 2 + (g[j + 1] - y) ** 2 < d2) return false; } return true; };
    const styrke = p => (les(f, G, s, p[0], p[1]) ? Math.abs(hoved(i)[0]) : 0), start = frø.map(p => [styrke(p), p]).filter(p => p[0] > gulv).sort((a, b) => b[0] - a[0]).map(p => p[1]); let id = 0;
    const lag = (x0, y0) => {
      if (!les(f, G, s, x0, y0)) return null; const h0 = hoved(i); if (Math.abs(h0[0]) < gulv) return null; id++; const halv = sg => {
        let x = x0, y = y0, dx = h0[1] * sg, dy = h0[2] * sg; const p = []; for (let k = 0; k < 420; k++) {
          if (!les(f, G, s, x + dx * steg / 2, y + dy * steg / 2)) break; let h = hoved(i), t = h[1] * dx + h[2] * dy < 0 ? -1 : 1; if (Math.abs(h[1] * dx + h[2] * dy) < .55) break; dx = h[1] * t; dy = h[2] * t; const nx = x + dx * steg, ny = y + dy * steg; if (!les(f, G, s, nx, ny)) break; h = hoved(i); if (Math.abs(h[0]) < gulv || !fri(nx, ny, avst * .52, id)) break;
          x = nx; y = ny; p.push([x, y, h[0], q.e, q.a, q.b, q.c]); if (k > 8 && (x - x0) ** 2 + (y - y0) ** 2 < steg * steg * .6) break;
        } return p; };
      const b = halv(-1).reverse(), a = halv(1); les(f, G, s, x0, y0); const l = [...b, [x0, y0, h0[0], q.e, q.a, q.b, q.c], ...a]; if (l.length < 6) return null; for (const p of l) put(p[0], p[1], id); return l;
    };
    const kø = []; const prøv = (x, y) => { if (!fri(x, y, avst * .97, -1)) return; const l = lag(x, y); if (l) { kø.push(l); ut.push(l); } };
    for (const p of start) { prøv(p[0], p[1]); while (kø.length && ut.length < 420) { const l = kø.shift(); for (let k = 1; k < l.length; k += 2) { const a = l[k - 1], b = l[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * avst, ny = (b[0] - a[0]) / d * avst; prøv(b[0] + nx, b[1] + ny); prøv(b[0] - nx, b[1] - ny); } } if (ut.length >= 420) break; }
  } return ut;
}

// Hvor et punkt på en ting tegnes når bøyningen er forstørret. x, y i verden.
export function forflytt(t, x, y) {
  const v = t?.vis; if (!t?.fem || !t.u) return [x + (t?.dyn && v ? v.x : 0), y + (t?.dyn && v ? v.y : 0)]; const c = Math.cos(t.a), s = Math.sin(t.a), px = x - t.x, py = y - t.y; let X = c * px + s * py, Y = c * py - s * px, u = t.fem.sample(t.u, 2, X, Y);
  if (!u) { const f = t.fem; let b = 0, bd = Infinity; for (const i of f.edgeNodes) { const d = (f.x[i] - X) ** 2 + (f.y[i] - Y) ** 2; if (d < bd) { bd = d; b = i; } } u = [t.u[2 * b], t.u[2 * b + 1]]; } // rett utenfor kanten: bruk nærmeste punkt
  const g = t.ganger ?? 1, ux = u[0] * g, uy = u[1] * g; return [x + c * ux - s * uy + (v?.x || 0) - (v?.a || 0) * py, y + s * ux + c * uy + (v?.y || 0) + (v?.a || 0) * px];
}

const lager = new WeakMap(); let tur = 0;
function linjer(t, k, frist) {
  const f = t.fem, s = t._s || t.s, m = Math.min(72, f.n), hopp = Math.max(1, Math.floor(f.n / m)), prv = new Float32Array(m * 3); let L = lager.get(t); let ny = 0; for (let i = 0; i < m; i++) for (let j = 0; j < 3; j++) { const v = s[3 * i * hopp + j]; prv[3 * i + j] = v; ny += v * v; } ny = Math.sqrt(ny); if (!(ny > 0)) return L && L.f === f ? L : null;
  const avst = 2 ** (Math.round(2 * Math.log2(klem(10.5 / k, 0, Math.sqrt(f.area) * .16))) / 2); let gammel = !L || L.f !== f || Math.abs(L.avst / avst - 1) > .05; if (!gammel && L.rev !== t.rev) { let d = 0; for (let i = 0; i < m * 3; i++) d += (prv[i] / ny - L.prv[i] / L.ny) ** 2; gammel = d > .012; L.rev = t.rev; }
  if (gammel && (performance.now() < frist)) { let topp = 0; const G = glatting(f), v = []; for (let i = 0; i < f.n; i++) { const a = Math.abs(s[3 * i] + s[3 * i + 1]) / 2 + Math.hypot((s[3 * i] - s[3 * i + 1]) / 2, s[3 * i + 2]); v.push(a); } v.sort((a, b) => a - b); topp = v[Math.floor(v.length * .93)] || 1; L = { f, avst, prv, ny, rev: t.rev, l: finn(f, G, glatt(G, s), avst, topp * .06), topp: topp / ny }; lager.set(t, L); }
  if (!L || L.f !== f) return null; L.naa = L.topp * ny; return L;
}

// o som i tegningen. Tegner bare, tømmer ikke.
export function kraftlinjer(ctx, w, view, o = {}) {
  const { cx, cy, k, w: B, h: H } = view, dpr = view.dpr || 1; if (!(B > 0) || !(H > 0)) return; const frist = performance.now() + 6, T = w.ting.filter(t => t.fem && t.s), lys = slipper(o.filter ?? (o.tema === 'lys' ? 1 : 0)) > .3, NIV = 5, baner = Array.from({ length: NIV * 2 }, () => new Path2D()); tur++;
  for (let j = 0; j < T.length; j++) {
    const t = T[(j + tur) % T.length], f = t.fem, v = t.vis || { x: 0, y: 0, a: 0 }, R = Math.sqrt(f.J / f.area) * 3 + f.h; if (Math.abs(t.x - cx) > B / 2 / k + R || Math.abs(t.y - cy) > H / 2 / k + R) continue; const L = linjer(t, k, frist); if (!L) continue;
    const m = t.mat, ref = m.fy || m.ft, c = Math.cos(t.a + v.a) * k, sn = Math.sin(t.a + v.a) * k, ox = B / 2 + (t.x + v.x - cx) * k, oy = H / 2 - (t.y + v.y - cy) * k, g = t.ganger ?? 1, u = t.u, s = t._s || t.s, el = f.el, kraftig = klem((L.naa / ref * (o.styrke ?? 1)) ** .3, .35, 1);
    for (const l of L.l) {
      let niv = -1, px = 0, py = 0; for (let i = 0; i < l.length; i++) {
        const p = l[i], e = p[3] * 6, i1 = el[e], i2 = el[e + 1], i3 = el[e + 2], ux = p[4] * u[2 * i1] + p[5] * u[2 * i2] + p[6] * u[2 * i3], uy = p[4] * u[2 * i1 + 1] + p[5] * u[2 * i2 + 1] + p[6] * u[2 * i3 + 1], x = p[0] + g * ux, y = p[1] + g * uy, X = ox + c * x - sn * y, Y = oy - sn * x - c * y;
        const st = klem(Math.abs(p[2]) / (L.topp * L.ny), 0, 1) * kraftig, n = Math.min(NIV - 1, Math.floor(st ** .7 * NIV)) + (p[2] > 0 ? NIV : 0); if (i) { if (n !== niv) { baner[n].moveTo(px, py); niv = n; } baner[n].lineTo(X, Y); } px = X; py = Y;
      }
    }
  }
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (let n = 0; n < NIV * 2; n++) { const i = n % NIV, st = n >= NIV; ctx.strokeStyle = lys ? (st ? '#c8380c' : '#0c4da2') : st ? '#ff8a3c' : '#8ccbff'; ctx.globalAlpha = .42 + .58 * (i + .5) / NIV; ctx.lineWidth = .8 + .55 * i; ctx.setLineDash(st ? [7 + i, 3.5 + i * .9] : []); ctx.stroke(baner[n]); } ctx.restore();
}

// ---------- piler ----------
const minne = new WeakMap();
export function piler(ctx, w, view, o = {}) {
  const { cx, cy, k, w: B, h: H } = view, dpr = view.dpr || 1; if (!(B > 0) || !(H > 0)) return; const lys = slipper(o.filter ?? (o.tema === 'lys' ? 1 : 0)) > .3, X = x => B / 2 + (x - cx) * k, Y = y => H / 2 - (y - cy) * k, A = [], par = new Map(), TUNG = { lodd: 1, kule: 1, kasse: 1, hjul: 1, presse: 1 };
  // Samle kontakter som ligger tett mellom de samme to tingene
  for (const c of w.kontakter || []) { const F = Math.hypot(c.fx, c.fy); if (!(F > 0)) continue; const n = `${c.a?.id}_${c.b?.id}`, g = par.get(n) || par.set(n, []).get(n), P = forflytt(c.b?.type === 'del' ? c.b : c.a?.type === 'del' ? c.a : null, c.x, c.y), x = X(P[0]), y = Y(P[1]), naer = TUNG[c.a?.type] || TUNG[c.b?.type] || c.a?.type === 'fast' || c.b?.type === 'fast' ? 130 : 34, m = g.find(p => Math.hypot(p.x / p.F - x, p.y / p.F - y) < naer); if (m) { m.fx += c.fx; m.fy += c.fy; m.x += x * F; m.y += y * F; m.F += F; } else g.push({ fx: c.fx, fy: c.fy, x: x * F, y: y * F, F, a: c.a, b: c.b }); }
  for (const [n, g] of par) g.sort((a, b) => a.x / a.F - b.x / b.F).forEach((p, i) => { const paaB = p.b?.type === 'del' || p.a?.type !== 'del', s = paaB ? 1 : -1; A.push({ id: n + '_' + i, x: p.x / p.F, y: p.y / p.F, fx: s * p.fx, fy: -s * p.fy, rom: 2, fra: paaB ? p.a : p.b }); });
  const r = klem((w.bredde || 1.2) * .0115 * k, 5.5, 22); for (const l of w.ledd || []) if (l.type !== 'tau' && l.a) { const P = forflytt(l.a, l.x, l.y); A.push({ id: 'l' + l.id, x: X(P[0]), y: Y(P[1]), fx: -l.fx, fy: l.fy, rom: r + 5 }); }
  let M = minne.get(w); if (!M) minne.set(w, M = new Map()); let topp = 0; for (const p of A) { p.F = Math.hypot(p.fx, p.fy); const g = M.get(p.id); if (g && Math.hypot(g.x - p.x, g.y - p.y) < 60) { for (const n of ['fx', 'fy']) p[n] = g[n] + (p[n] - g[n]) * .3; p.F = Math.hypot(p.fx, p.fy); p.tekst = g.tekst; p.Ft = g.Ft; } topp = Math.max(topp, p.F); }
  const naa = new Map(), tekster = [], tett = klem(Math.sqrt(26 / Math.max(1, A.length)), .62, 1) * klem(Math.sqrt(B / 900), .68, 1); ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const farge = lys ? '#1d1a15' : '#fff6e2', bak = lys ? 'rgba(250,246,236,.92)' : 'rgba(10,9,8,.88)', px = B < 520 ? 10 : 11.5; ctx.font = `560 ${px}px "Martian Mono", ui-monospace, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  A.sort((a, b) => b.F - a.F); const maksTall = Math.max(5, Math.floor(B * H / 34000)), opptatt = []; for (const t of w.ting) if (t.type === 'lodd' || t.type === 'kule' || t.type === 'kasse') { const x = X(t.x), y = Y(t.y), a = t.str * k * (t.type === 'kasse' ? .5 : .92), b = t.str * k * (t.type === 'kasse' ? .2 : 1); opptatt.push([x - a, y - b, x + a, y + b]); }
  for (const p of A) {
    if (!(Math.abs(p.F / (p.Ft ?? 0) - 1) < .015)) { p.tekst = kraft(p.F); p.Ft = p.F; } naa.set(p.id, p); if (p.F < topp * (A.length > 40 ? .12 : .012) || p.F < .02 || p.x < -40 || p.y < -40 || p.x > B + 40 || p.y > H + 40) continue;
    const dx = p.fx / p.F, dy = p.fy / p.F, st = Math.sqrt(p.F / topp), l = (13 + 33 * st) * tett, br = (1.1 + 1.5 * st) * tett, h = (4.5 + 5 * st) * tett, sx = p.x + dx * p.rom, sy = p.y + dy * p.rom, tx = sx + dx * (l + h), ty = sy + dy * (l + h); // pila starter i angrepspunktet
    const pil = (f, e) => { ctx.strokeStyle = ctx.fillStyle = f; ctx.lineWidth = br + e; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx - dx * h, ty - dy * h); ctx.stroke(); ctx.lineWidth = e || .8; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - dx * h - dy * h * .46, ty - dy * h + dx * h * .46); ctx.lineTo(tx - dx * h * .82, ty - dy * h * .82); ctx.lineTo(tx - dx * h + dy * h * .46, ty - dy * h - dx * h * .46); ctx.closePath(); ctx.fill(); ctx.stroke(); if (p.rom < 4) { ctx.beginPath(); ctx.arc(sx, sy, br * 1.15 + e / 2, 0, 7); ctx.fill(); } }; pil(bak, 3); pil(farge, 0);
    opptatt.push([Math.min(sx, tx) - 3, Math.min(sy, ty) - 3, Math.max(sx, tx) + 3, Math.max(sy, ty) + 3, 1]); if (tekster.length < maksTall && (st > .2 || A.length < 9)) tekster.push({ p, sx: p.x - dx * p.rom, sy: p.y - dy * p.rom, dx, dy, ty: p.y });
  } minne.set(w, naa);
  for (const l of w.ledd || []) if (l.type === 'tau' && l.p && l.F > .02) { const ax = X(l.p[0]), ay = Y(l.p[1]), bx = X(l.q[0]), by = Y(l.q[1]), d = Math.hypot(bx - ax, by - ay) || 1; let nx = -(by - ay) / d, ny = (bx - ax) / d; if (nx < 0) { nx = -nx; ny = -ny; } tekster.unshift({ p: { tekst: kraft(l.F), F: 1e99 }, sx: (ax + bx) / 2 + nx * 6, sy: (ay + by) / 2 + ny * 6, dx: -nx, dy: -ny }); }
  if (w.grip?.F > 0) tekster.unshift({ p: { tekst: kraft(w.grip.F), F: 1e99 }, sx: X(w.grip.px), sy: Y(w.grip.py) - 16, dx: 0, dy: 1 });
  // Tallene: først der pila starter, ellers på nærmeste ledige sted
  const fritt = r => r[0] > 2 && r[1] > 2 && r[2] < B - 2 && r[3] < H - 2 && !opptatt.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
  for (const t of tekster) {
    const b = ctx.measureText(t.p.tekst).width / 2 + 3, h = px * .72 + 2, ut = Math.abs(t.dx) * b + Math.abs(t.dy) * h + 3, fra = t.p.fra, kant = TUNG[fra?.type] && fra.type !== 'presse' && fra.str ? fra.str * k * (fra.type === 'kasse' ? .5 : .92) + b + 5 : 0; let sted = null; if (kant) for (const s of [1, -1]) { const x = X(fra.x) + s * kant, y = t.ty - h - 7, r = [x - b, y - h, x + b, y + h]; if (!sted && fritt(r)) sted = [x, y, r]; } if (kant && !sted) { const x = X(fra.x), y = Y(fra.y) - fra.str * k * (fra.type === 'kasse' ? .25 : 1) - h - 3, r = [x - b, y - h, x + b, y + h]; if (fritt(r)) sted = [x, y, r]; } if (!sted) for (const [f, s] of [[1, 0], [1, .8], [1, -.8], [.2, 1.25], [.2, -1.25], [1.9, 0], [-.5, 1.3], [-.5, -1.3], [2.1, 1], [2.1, -1]]) { const x = t.sx - t.dx * ut * f - t.dy * s * (Math.abs(t.dy) * b + Math.abs(t.dx) * h), y = t.sy - t.dy * ut * f + t.dx * s * (Math.abs(t.dy) * b + Math.abs(t.dx) * h), r = [x - b, y - h, x + b, y + h]; if (fritt(r)) { sted = [x, y, r]; break; } }
    if (!sted) continue; opptatt.push(sted[2]); ctx.lineWidth = 4; ctx.strokeStyle = bak; ctx.strokeText(t.p.tekst, sted[0], sted[1]); ctx.fillStyle = farge; ctx.fillText(t.p.tekst, sted[0], sted[1]);
  } ctx.restore();
}
