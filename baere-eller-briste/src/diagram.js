// Skjærkraft- og momentdiagram langs hva som helst avlangt. Regnet fra likevekt: alt som virker på den ene siden av et tenkt snitt,
// må snittet holde igjen. Derfor blir diagrammene like skarpe som i boka, også når lasten flytter seg.

// Lengdeaksen til formen (gjennom tyngdepunktet), pekende mot høyre (eller oppover når den står)
export function akse(f) {
  if (f._akse) return f._akse; let xx = 0, yy = 0, xy = 0; const B = []; for (let e = 0; e < f.ne; e++) { const [a, b, c] = [f.el[e * 6], f.el[e * 6 + 1], f.el[e * 6 + 2]], x = (f.x[a] + f.x[b] + f.x[c]) / 3, y = (f.y[a] + f.y[b] + f.y[c]) / 3, A = f.G[e * 7 + 6]; B.push([x, y, A]); xx += A * (x - f.cx) ** 2; yy += A * (y - f.cy) ** 2; xy += A * (x - f.cx) * (y - f.cy); }
  let v = .5 * Math.atan2(2 * xy, xx - yy), ex = Math.cos(v), ey = Math.sin(v); if (ex < -1e-3 || (Math.abs(ex) <= .02 && ey < 0)) { ex = -ex; ey = -ey; } let s0 = Infinity, s1 = -Infinity, d0 = Infinity, d1 = -Infinity; for (let i = 0; i < f.n; i++) { const s = (f.x[i] - f.cx) * ex + (f.y[i] - f.cy) * ey, d = -(f.x[i] - f.cx) * ey + (f.y[i] - f.cy) * ex; s0 = Math.min(s0, s); s1 = Math.max(s1, s); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
  return f._akse = { ex, ey, s0, s1, d0, d1, slank: (s1 - s0) / (d1 - d0), B: B.map(([x, y, A]) => [(x - f.cx) * ex + (y - f.cy) * ey, -(x - f.cx) * ey + (y - f.cy) * ex, A]).sort((p, q) => p[0] - q[0]) };
}

// Fortegn som i norske lærebøker: N strekk +, V dreier med klokka +, M strekk på undersiden +
export function diagram(t, m = 120) {
  const f = t.fem, a = akse(f), L = (t.laster || []).map(l => ({ s: (l.x - f.cx) * a.ex + (l.y - f.cy) * a.ey, d: -(l.x - f.cx) * a.ey + (l.y - f.cy) * a.ex, fs: l.fx * a.ex + l.fy * a.ey, fd: -l.fx * a.ey + l.fy * a.ex, m: l.m || 0 })); if (!L.length) return null; let Fs = 0, Fd = 0, M = 0, sum = 0; for (const l of L) { Fs += l.fs; Fd += l.fd; M += l.s * l.fd - l.d * l.fs + l.m; sum += Math.hypot(l.fs, l.fd); } if (!(sum > 0)) return null;
  const as = Fs / f.area, ad = Fd / f.area, al = M / f.J, S = new Set(); for (let i = 0; i <= m; i++) S.add(a.s0 + (a.s1 - a.s0) * i / m); const eps = (a.s1 - a.s0) * 1e-5; for (const l of L) { S.add(l.s - eps); S.add(l.s + eps); } const K = [...S].filter(s => s >= a.s0 && s <= a.s1).sort((p, q) => q - p), R = L.sort((p, q) => q.s - p.s), B = a.B, N = [], V = [], Mo = []; let il = 0, ib = B.length - 1, ns = 0, nd = 0, mo = 0; // summert fra høyre, moment om tyngdepunktet
  for (const s of K) { while (il < R.length && R[il].s > s) { const l = R[il++]; ns += l.fs; nd += l.fd; mo += l.s * l.fd - l.d * l.fs + l.m; } while (ib >= 0 && B[ib][0] > s) { const [x, y, A] = B[ib--], bs = -(as - al * y) * A, bd = -(ad + al * x) * A; ns += bs; nd += bd; mo += x * bd - y * bs; } N.push(ns); V.push(-nd); Mo.push(mo - s * nd); }
  K.reverse(); N.reverse(); V.reverse(); Mo.reverse(); const topp = q => { let i = 0; q.forEach((v, k) => { if (Math.abs(v) > Math.abs(q[i])) i = k; }); return { i, s: K[i], v: q[i] }; }; return { a, s: K, N, V, M: Mo, maksN: topp(N), maksV: topp(V), maksM: topp(Mo) };
}
