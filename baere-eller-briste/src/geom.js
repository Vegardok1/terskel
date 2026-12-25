// Geometri i planet. En «flate» er [ytterring, hull, hull …], og en ring er [[x, y], …] uten gjentatt sluttpunkt.
// Ytterringen går mot klokka, hullene med klokka. Alt her er ren regning uten nettleser.
import polygonClipping from '../lib/polygon-clipping.js';

export const ringArea = r => { let a = 0; for (let i = 0, n = r.length, p = r[n - 1]; i < n; p = r[i++]) a += p[0] * r[i][1] - r[i][0] * p[1]; return a / 2; };
export const area = f => f.reduce((s, r, i) => s + (i ? -1 : 1) * Math.abs(ringArea(r)), 0);
// Annet arealmoment om nullpunktet, ∫(x² + y²) dA
export const treghet = f => f.reduce((s, r, k) => { let J = 0, A = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; A += c; J += c * (p[0] * p[0] + p[0] * q[0] + q[0] * q[0] + p[1] * p[1] + p[1] * q[1] + q[1] * q[1]); } return s + (k ? -1 : 1) * Math.abs(J) / 12; }, 0);
export const perimeter = f => f.reduce((s, r) => s + ringLength(r), 0);
export const ringLength = r => { let l = 0; for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; l += Math.hypot(b[0] - a[0], b[1] - a[1]); } return l; };
export const bounds = f => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of f[0]) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };

export function centroid(f) {
  let A = 0, X = 0, Y = 0;
  f.forEach((r, k) => {
    let a = 0, x = 0, y = 0;
    for (let i = 0, n = r.length, p = r[n - 1]; i < n; p = r[i++]) { const q = r[i], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
    const s = (k ? -1 : 1) * Math.sign(a || 1); A += s * a / 2; X += s * x / 6; Y += s * y / 6;
  });
  return A ? [X / A, Y / A] : [f[0][0][0], f[0][0][1]];
}

export const rotate = (f, v, x = 0, y = 0) => { if (!v) return f; const c = Math.cos(v), s = Math.sin(v); return f.map(r => r.map(p => [x + c * (p[0] - x) - s * (p[1] - y), y + s * (p[0] - x) + c * (p[1] - y)])); };
export const translate = (f, dx, dy) => f.map(r => r.map(p => [p[0] + dx, p[1] + dy]));
export const transform = (f, x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return f.map(r => r.map(p => [x + c * p[0] - s * p[1], y + s * p[0] + c * p[1]])); };
export const scale = (f, k) => f.map(r => r.map(p => [p[0] * k, p[1] * k]));

export function inRing(r, x, y) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
export function inside(f, x, y) { if (!inRing(f[0], x, y)) return false; for (let i = 1; i < f.length; i++) if (inRing(f[i], x, y)) return false; return true; }

export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
export function boundaryDist(f, x, y) { let d = Infinity; for (const r of f) for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; const e = segDist(x, y, a[0], a[1], b[0], b[1]); if (e < d) d = e; } return d; }

// Fjerner doble punkter og punkter som ligger på en rett linje (innenfor tol).
export function cleanRing(r, tol) {
  let q = []; for (const p of r) { const l = q[q.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > tol * .5) q.push([p[0], p[1]]); }
  while (q.length > 1 && Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) <= tol * .5) q.pop();
  if (q.length < 4) return q;
  // Douglas–Peucker på en lukket ring: del ved de to punktene som ligger lengst fra hverandre
  let a = 0, b = 0, best = -1; for (let i = 1; i < q.length; i++) { const d = Math.hypot(q[i][0] - q[0][0], q[i][1] - q[0][1]); if (d > best) { best = d; b = i; } }
  best = -1; for (let i = 0; i < q.length; i++) { const d = Math.hypot(q[i][0] - q[b][0], q[i][1] - q[b][1]); if (d > best) { best = d; a = i; } }
  if (a > b) [a, b] = [b, a];
  const one = dp(q.slice(a, b + 1), tol), two = dp([...q.slice(b), ...q.slice(0, a + 1)], tol);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
}
function dp(p, tol) {
  if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = segDist(p[i][0], p[i][1], p[a][0], p[a][1], p[b][0], p[b][1]); if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return p.filter((_, i) => keep[i]);
}

// Rydder en flate: riktig vei rundt, ingen søppelhull. Gir null hvis det ikke blir noe igjen.
export function clean(f, tol) {
  const out = []; for (let i = 0; i < f.length; i++) { let r = cleanRing(f[i], tol); if (r.length < 3) { if (!i) return null; continue; } const a = ringArea(r); if (Math.abs(a) < tol * tol * 8) { if (!i) return null; continue; } if ((a > 0) !== (i === 0)) r.reverse(); out.push(r); }
  return out.length ? out : null;
}

const close = r => [...r, r[0]], open = r => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);
const toPC = f => f.map(close), fromPC = (m, tol) => m.map(p => clean(p.map(open), tol)).filter(Boolean);
// Avrunder koordinater før boolske operasjoner, så nesten like punkter ikke gir tynne splinter.
const snap = (f, g) => f.map(r => r.map(p => [Math.round(p[0] / g) * g, Math.round(p[1] / g) * g]));
const run = (op, a, b, tol) => {
  for (const g of [tol * .02, tol * .11, tol * .37]) { try { return fromPC(polygonClipping[op](toPC(snap(a, g)), ...b.map(x => toPC(snap(x, g)))), tol); } catch { /* prøv en grovere avrunding */ } }
  return null;
};
export const union = (a, bs, tol) => run('union', a, bs, tol) || [a];
export const difference = (a, bs, tol) => run('difference', a, bs, tol) || [a];
export const intersection = (a, bs, tol) => run('intersection', a, bs, tol) || [];

export const rect = (x, y, w, h, a = 0) => transform([[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]], x, y, a);
// Et vanlig høneegg, 57 mm høyt, med den butte enden ned
export const egg = (x, y) => [Array.from({ length: 44 }, (_, i) => { const a = i / 22 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [x + .0225 * c * (1 - .16 * s), y + .029 * s]; })];
export const circle = (x, y, r, n = 40) => [Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.283185307), y + r * Math.sin(i / n * 6.283185307)])];

// En tykk strek med runde ender langs punktene: slått sammen av kapsler, så den kan krysse seg selv.
export function stroke(pts, w, tol) {
  const r = w / 2, p = pts.length > 2 ? dp(pts, tol) : pts; if (p.length < 2) return [circle(p[0][0], p[0][1], r, 28)];
  const caps = []; for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], t = Math.atan2(b[1] - a[1], b[0] - a[0]), ring = [], n = 12; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < tol * .1) continue;
    for (let k = 0; k <= n; k++) { const q = t - Math.PI / 2 + Math.PI * k / n; ring.push([b[0] + r * Math.cos(q), b[1] + r * Math.sin(q)]); }
    for (let k = 0; k <= n; k++) { const q = t + Math.PI / 2 + Math.PI * k / n; ring.push([a[0] + r * Math.cos(q), a[1] + r * Math.sin(q)]); }
    caps.push([ring]);
  }
  if (!caps.length) return [circle(p[0][0], p[0][1], r, 28)];
  return union(caps[0], caps.slice(1), tol);
}
// En kort bit av et bånd: åttekantet, så den er billig å regne på, og rund nok til å svinge i hengselen
export const bit = (a, b, w) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), r = w / 2, k = r * .414, h = l / 2; return transform([[[h + k * .4, -r], [h + r, -k], [h + r, k], [h + k * .4, r], [-h - k * .4, r], [-h - r, k], [-h - r, -k], [-h - k * .4, -r]]], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, t); };
// Som stroke, men med rette ender og skarpe hjørner: til bjelker.
export function beam(a, b, w) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]); return rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l, w, t); }
// Sitter en bolt i punktet fast i flaten? Ja, inni stoffet eller i et hull som ikke er større enn R
export const boltbar = (f, x, y, R) => inside(f, x, y) || f.slice(1).some(h => inRing(h, x, y) && Math.sqrt(Math.abs(ringArea(h)) / Math.PI) <= R);
