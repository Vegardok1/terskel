// Magneter: runde neodymskiver som er magnetisert på tvers, med nord på den ene siden og sør på den andre.
// Hver magnet er sju små dipoler. Langt unna er det det samme som én, og tett inntil blir formen med på svaret.
// Stål blir magnetisk av feltet det står i: hver trekant i nettet er en liten kule med m = 3VB/µ0, og B går ikke over 2 T.

const MU = 1e-7, BR = 1.28 /* T, N42 */, RHO = 7500, SEKS = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [.667 * Math.cos(i * Math.PI / 3), .667 * Math.sin(i * Math.PI / 3)])];
export const moment = (r, t) => BR / (4e-7 * Math.PI) * Math.PI * r * r * t; // A·m²
export const magnetkg = (r, t) => RHO * Math.PI * r * r * t;
export const STR = [[.014, 'Liten', 'S'], [.02, 'Middels', 'M'], [.03, 'Stor', 'L']];

// Feltet og hvor fort det endrer seg, fra en dipol (mx, my) sett fra (x, y) unna den. Alt ligger i planet.
const ut = new Float64Array(6); // Bx, By, dBx/dx, dBx/dy, dBy/dx, dBy/dy
function dipol(mx, my, x, y) {
  const r2 = x * x + y * y, r = Math.sqrt(r2), i5 = MU / (r2 * r2 * r), q = mx * x + my * y, a = 3 * i5, b = 5 * q / r2;
  ut[0] = i5 * (3 * q * x - mx * r2); ut[1] = i5 * (3 * q * y - my * r2);
  ut[2] = a * (2 * mx * x + q - b * x * x); ut[3] = a * (my * x + mx * y - b * x * y); ut[4] = ut[3]; ut[5] = a * (q + 2 * my * y - b * y * y); return ut;
}
// Kraften på dipolen (nx, ny) er stigningen til n·B, og vrimomentet er n × B
function par(A, B, S) { // legger kreftene på A og B til hverandre. A og B: { x, y, c, s, m, r }
  const d = Math.hypot(B.x - A.x, B.y - A.y), tett = d < 3.2 * (A.r + B.r), P = tett ? SEKS : [[0, 0]], n = P.length, ma = A.m / n, mb = B.m / n, axm = A.c * ma, aym = A.s * ma, bxm = B.c * mb, bym = B.s * mb, gulv = .3 * (A.r + B.r);
  for (const p of P) { const ax = (p[0] * A.c - p[1] * A.s) * A.r, ay = (p[0] * A.s + p[1] * A.c) * A.r; for (const q of P) {
    const bx = (q[0] * B.c - q[1] * B.s) * B.r, by = (q[0] * B.s + q[1] * B.c) * B.r; let x = B.x + bx - A.x - ax, y = B.y + by - A.y - ay; const l = Math.hypot(x, y) || 1e-9; if (l < gulv) { x *= gulv / l; y *= gulv / l; }
    const f = dipol(axm, aym, x, y), fx = bxm * f[2] + bym * f[4], fy = bxm * f[3] + bym * f[5], tb = bxm * f[1] - bym * f[0]; dipol(bxm, bym, -x, -y); const ta = axm * f[1] - aym * f[0];
    B.fx += fx; B.fy += fy; B.t += tb + bx * fy - by * fx; A.fx -= fx; A.fy -= fy; A.t += ta - (ax * fy - ay * fx);
  } }
}
const sett = (w, t) => { const p = t.pb.getPosition(), a = t.pb.getAngle(); return { t: 0, x: p.x / w.S, y: p.y / w.S, c: Math.cos(a), s: Math.sin(a), m: moment(t.str, w.t), r: t.str, fx: 0, fy: 0, ting: t }; };

// Trekantene i en ståldel: midtpunkt og volum
function biter(d, w) {
  const f = d.fem; if (d._mb?.f === f) return d._mb; const n = f.ne, P = new Float32Array(n * 3); for (let e = 0; e < n; e++) { const [a, b, c] = [f.el[6 * e], f.el[6 * e + 1], f.el[6 * e + 2]]; P[3 * e] = (f.x[a] + f.x[b] + f.x[c]) / 3; P[3 * e + 1] = (f.y[a] + f.y[b] + f.y[c]) / 3; P[3 * e + 2] = Math.abs((f.x[b] - f.x[a]) * (f.y[c] - f.y[a]) - (f.x[c] - f.x[a]) * (f.y[b] - f.y[a])) / 2 * d.t; }
  return d._mb = { f, P, n, R: Math.hypot(d.bbox, 0) / 2 };
}

// Kreftene i dette lille steget. Gir magnetene med kraft, og for hver ståldel en liste over hvor den dras i.
const J = new Float64Array(7 * 32);
export function magnetsteg(w, h, pl, siste = true) {
  const M = w._mag; if (!M?.length) return; const S = w.S, L = M.map(t => sett(w, t)); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (Math.hypot(L[i].x - L[j].x, L[i].y - L[j].y) < 40 * (L[i].r + L[j].r)) par(L[i], L[j]);
  for (const d of w._staal) {
    const b = biter(d, w), p = d.pb.getPosition(), a = d.pb.getAngle(), c = Math.cos(a), s = Math.sin(a), X = p.x / S, Y = p.y / S; let FX = 0, FY = 0, T = 0; const Q = siste ? d._mk = [] : null; const N = L.filter(q => Math.hypot(q.x - X, q.y - Y) < b.R + 9 * q.r); if (!N.length) continue;
    const nq = N.length; for (let e = 0; e < b.n; e++) {
      const lx = b.P[3 * e], ly = b.P[3 * e + 1], x = X + c * lx - s * ly, y = Y + s * lx + c * ly; let bx = 0, by = 0, n = 0;
      for (let i = 0; i < nq; i++) { const q = N[i]; let dx = x - q.x, dy = y - q.y; const l2 = dx * dx + dy * dy; if (l2 > 81 * q.r * q.r) continue; const g = 1.05 * q.r; if (l2 < g * g) { const l = Math.sqrt(l2) || 1e-9; dx *= g / l; dy *= g / l; } dipol(q.m * q.c, q.m * q.s, dx, dy); bx += ut[0]; by += ut[1]; const o = 7 * n++; J[o] = i; J[o + 1] = ut[2]; J[o + 2] = ut[3]; J[o + 3] = ut[4]; J[o + 4] = ut[5]; J[o + 5] = dx; J[o + 6] = dy; if (n > 30) break; }
      const B0 = n ? Math.hypot(bx, by) : 0; if (B0 < 4e-3) continue; const k = 3 * b.P[3 * e + 2] / (4e-7 * Math.PI) * Math.min(1, .67 / B0), mx = k * bx, my = k * by; let ex = 0, ey = 0;
      for (let i = 0; i < n; i++) { const o = 7 * i, q = N[J[o]], fx = mx * J[o + 1] + my * J[o + 3], fy = mx * J[o + 2] + my * J[o + 4]; ex += fx; ey += fy; q.fx -= fx; q.fy -= fy; dipol(mx, my, -J[o + 5], -J[o + 6]); q.t += q.m * (q.c * ut[1] - q.s * ut[0]); }
      FX += ex; FY += ey; T += (x - X) * ey - (y - Y) * ex; if (siste) Q.push([x, y, ex, ey]);
    }
    if (FX || FY) { d.pb.applyForceToCenter(new pl.Vec2(FX * S, FY * S), true); d.pb.applyTorque(T * S * S, true); }
  }
  for (const q of L) { q.ting._mf = q; q.ting.pb.applyForceToCenter(new pl.Vec2(q.fx * S, q.fy * S), true); q.ting.pb.applyTorque(q.t * S * S, true); }
}
// Hvem som er med. Kalles én gang per bilde.
export function finnMagneter(w) { w._mag = w.ting.filter(t => t.mag); w._staal = w._mag.length ? w.ting.filter(t => t.fem && t.mat.duktil) : []; for (const t of w._staal) t._mk = null; return w._mag.length; }
// Lastene inn i spenningen: de sterkeste punktene hver for seg, resten samlet
export function magnetlaster(w, legg, los) {
  for (const d of w._staal || []) { const Q = d._mk; if (!Q?.length) continue; const s = [...Q].sort((a, b) => Math.hypot(b[2], b[3]) - Math.hypot(a[2], a[3])), topp = s.slice(0, 14), r = s.slice(14).reduce((q, e) => { const f = Math.hypot(e[2], e[3]); return [q[0] + e[0] * f, q[1] + e[1] * f, q[2] + e[2], q[3] + e[3], q[4] + f]; }, [0, 0, 0, 0, 0]); if (r[4] > 0) topp.push([r[0] / r[4], r[1] / r[4], r[2], r[3]]); for (const e of topp) legg(d, [e[0], e[1]], e[2], e[3], w.bredde * .012, true, undefined, los); }
}
// Feltet i et punkt, fra alle magnetene
export function felt(w, x, y) { let bx = 0, by = 0; for (const t of w.ting) if (t.mag) { const f = dipol(moment(t.str, w.t) * Math.cos(t.a), moment(t.str, w.t) * Math.sin(t.a), x - t.x, y - t.y); bx += f[0]; by += f[1]; } return [bx, by]; }

// ---------- jernfilspon ----------
// Små spon strødd på bordet. De legger seg langs feltet, og der det er for svakt, ligger de ikke
const sp = Array.from({ length: 997 }, (_, i) => { const a = Math.sin(i * 127.1 + 3) * 43758.5453, b = Math.sin(i * 311.7 + 5) * 24634.6345; return [a - Math.floor(a), b - Math.floor(b)]; });
export function spon(x, w, view, lys) {
  const M = w.ting.filter(t => t.mag); if (!M.length) return; const { cx, cy, k, w: W, h: H } = view, d = Math.max(8.5, Math.sqrt(W * H / 5200)), u = d / k, NIV = 6, P = Array.from({ length: NIV }, () => new Path2D()), m = M.map(t => [t.x + (t.vis?.x || 0), t.y + (t.vis?.y || 0), moment(t.str, w.t) * Math.cos(t.a), moment(t.str, w.t) * Math.sin(t.a), t.str]), rekk = Math.max(...m.map(q => q[4])) * 11;
  for (let i = Math.floor((cx - W / 2 / k) / u); i <= (cx + W / 2 / k) / u; i++) for (let j = Math.floor((cy - H / 2 / k) / u); j <= (cy + H / 2 / k) / u; j++) {
    const s = sp[(((i * 73 + j * 179) % 997) + 997) % 997], px = (i + .12 + .76 * s[0]) * u, py = (j + .12 + .76 * s[1]) * u; let bx = 0, by = 0, inni = false, naer = false; for (const q of m) { const dx = px - q[0], dy = py - q[1], r = Math.hypot(dx, dy); if (r < q[4] * 1.04) { inni = true; break; } if (r < rekk) naer = true; const f = dipol(q[2], q[3], dx, dy); bx += f[0]; by += f[1]; } if (inni || !naer) continue;
    const B = Math.hypot(bx, by), v = Math.log10(B / 9e-4) / 2.1; if (!(v > .02)) continue;
    const n = Math.min(NIV - 1, Math.floor(v * NIV)), l = d * (.24 + .34 * Math.min(1, v)), X = W / 2 + (px - cx) * k, Y = H / 2 - (py - cy) * k, ux = bx / B * l, uy = -by / B * l; P[n].moveTo(X - ux, Y - uy); P[n].lineTo(X + ux, Y + uy);
  }
  x.save(); for (const t of w.ting) { if (!t.flate) continue; const q = new Path2D(); q.rect(-50, -50, W + 100, H + 100); for (const r of w.verdensflate(t)) { r.forEach((p, i) => { const X = W / 2 + (p[0] + (t.vis?.x || 0) - cx) * k, Y = H / 2 - (p[1] + (t.vis?.y || 0) - cy) * k; i ? q.lineTo(X, Y) : q.moveTo(X, Y); }); q.closePath(); } x.clip(q, 'evenodd'); } // sponet ligger på bordet, under tingene
  x.lineCap = 'round'; x.strokeStyle = lys ? '#2b2620' : '#d8dde2'; for (let n = 0; n < NIV; n++) { x.globalAlpha = (lys ? .16 : .1) + .62 * (n / (NIV - 1)) ** 1.25; x.lineWidth = .9 + .75 * n / (NIV - 1); x.stroke(P[n]); } x.restore();
}
