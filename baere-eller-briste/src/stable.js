// Ting av mange deler som bare står oppå hverandre: mur, domino, pyramide, kuler og steinbue. Ren geometri.
// Hver funksjon gir en liste med former i meter. Rammen er fra (x0, y0) nede til venstre til (x1, y1).
export const STABLER = [{ id: 'mur', navn: 'Mur' }, { id: 'steinbue', navn: 'Steinbue' }, { id: 'domino', navn: 'Domino' }, { id: 'pyramide', navn: 'Pyramide' }, { id: 'kuler', navn: 'Kasse' }, { id: 'hengebru', navn: 'Hengebru' }];
export const MEST = 110; // så mange deler får en stabel ha
const boks = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
const stoy = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// s: hvor stor hver del er (høyden på en stein). g: luft mellom delene, så de er hver sin ting
export function stabel(slag, x0, y0, x1, y1, s, g = s * .004) { return (LAG[slag] || LAG.mur)(x0, y0, x1, y1, s, g); }
// Planker bundet sammen med bolter, fra a til b. Den får litt slakk, så den henger som et kjede. Gir { F, bolter: [{ x, y, i, j }] }
export function hengebru(a, b, s) {
  if (a[0] > b[0]) [a, b] = [b, a]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), n = Math.max(3, Math.min(30, Math.round(L / (s * 2.6)))), sig = .11 * dx, P = []; if (L < s * 6) return { F: [], bolter: [] }; const y = t => a[1] + dy * t - 4 * sig * t * (1 - t);
  let l = 0; const N = 400, Q = [[a[0], a[1], 0]]; for (let i = 1; i <= N; i++) { const t = i / N, p = [a[0] + dx * t, y(t)], q = Q[i - 1]; l += Math.hypot(p[0] - q[0], p[1] - q[1]); Q.push([...p, l]); } for (let i = 0, k = 0; i <= n; i++) { while (k < N && Q[k][2] < l * i / n - 1e-12) k++; P.push([Q[k][0], Q[k][1]]); }
  const h = s * .27, F = []; for (let i = 0; i < n; i++) { const [p, q] = [P[i], P[i + 1]], v = Math.atan2(q[1] - p[1], q[0] - p[0]), r = [], k = 7; for (let j = 0; j <= k; j++) { const u = v - Math.PI / 2 + Math.PI * j / k; r.push([q[0] + h * Math.cos(u), q[1] + h * Math.sin(u)]); } for (let j = 0; j <= k; j++) { const u = v + Math.PI / 2 + Math.PI * j / k; r.push([p[0] + h * Math.cos(u), p[1] + h * Math.sin(u)]); } F.push([r]); }
  return { F, bolter: P.map((p, i) => ({ x: p[0], y: p[1], i: i ? i - 1 : 0, j: i && i < n ? i : -1 })) };
}
const LAG = {
  // Halvsteinsforband: annenhver rad er flyttet en halv stein, så ingen fuge går rett opp
  mur(x0, y0, x1, y1, s, g) {
    let B = x1 - x0, H = y1 - y0; if (B < s * .8 || H < s * .6) return []; let h = s, n = Math.max(1, Math.round(B / (2.1 * h))), m = Math.max(1, Math.round(H / h)); while (n * m + m / 2 > MEST) { h *= 1.12; n = Math.max(1, Math.round(B / (2.1 * h))); m = Math.max(1, Math.round(H / h)); }
    const b = B / n, ut = []; h = Math.min(H / m, b); for (let j = 0; j < m; j++) { const y = y0 + j * h, d = j % 2 && n > 1 ? [x0, ...Array.from({ length: n }, (_, i) => x0 + b * (i + .5)), x1] : Array.from({ length: n + 1 }, (_, i) => x0 + b * i); for (let i = 0; i < d.length - 1; i++) ut.push(boks(d[i] + g / 2, y + g, d[i + 1] - g / 2, y + h)); } return ut;
  },
  domino(x0, y0, x1, y1, s, g) { const h = Math.max(s * 2.2, Math.min((x1 - x0) * .5, y1 - y0)), a = .56 * h, n = Math.min(60, Math.floor((x1 - x0) / a - .3) + 1), t = h * .16; if (x1 - x0 < a + t) return []; return Array.from({ length: n }, (_, i) => { const x = x0 + t / 2 + (x1 - x0 - t) * i / (n - 1 || 1); return boks(x - t / 2, y0 + g, x + t / 2, y0 + h); }); },
  pyramide(x0, y0, x1, y1, s, g) { let B = x1 - x0, b = 2 * s; if (B < b * 1.4) return []; let n = Math.max(2, Math.round(B / b)); while (n * (n + 1) / 2 > MEST) n--; b = B / n; const h = Math.min(b * .5, (y1 - y0) / n > s * .3 ? (y1 - y0) / n : b * .5), ut = []; for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) { const x = x0 + b * (i + j / 2); ut.push(boks(x + g * 2, y0 + j * h + g, x + b - g * 2, y0 + (j + 1) * h)); } return ut; },
  // Runde skiver i to størrelser. Like store hadde lagt seg i pene rader, og da blir kreftene kjedelige
  kuler(x0, y0, x1, y1, s, g) {
    let r = s * .62; const B = x1 - x0, H = y1 - y0; if (B < 2.4 * r || H < 2.4 * r) return []; while (B * H / (3.6 * r * r) > MEST) r *= 1.08; const ut = [], a = 2 * r * 1.1, h = a * .88, m = Math.max(1, Math.floor((H - 2.2 * r) / h) + 1); let k = 0;
    for (let j = 0; j < m; j++) { const f = j % 2 ? a / 2 : 0, n = Math.max(1, Math.floor((B - 2.2 * r - f) / a) + 1); for (let i = 0; i < n; i++, k++) { const q = r * (stoy(k) > .5 ? 1 : .78), x = x0 + 1.1 * r + f + i * a + (stoy(k + 500) - .5) * r * .1, y = y0 + 1.05 * r + g + j * h; ut.push(skive(x, y, q)); } } return ut;
  },
  // Kileformede steiner, akkurat slik romerne gjorde det. Ingenting holder dem sammen, bare trykk
  steinbue(x0, y0, x1, y1, s, g) {
    const W = x1 - x0, tk = Math.min(Math.max(W * .15, s * .9), W * .24), w = W / 2 - tk / 2, f = Math.min(w, Math.max(.24 * W, y1 - y0 - tk / 2)); if (W < 4 * s) return []; const R = (w * w + f * f) / (2 * f), cx = (x0 + x1) / 2, cy = y0 + f - R, v = Math.asin(Math.min(1, w / R)) * (f > R ? -1 : 1) + (f > R ? Math.PI : 0); let n = Math.max(5, Math.round(2 * v * R / (.85 * tk))); if (!(n % 2)) n++;
    const ut = [], e = g / 2 / R, P = (q, a) => [cx + q * Math.sin(a), cy + q * Math.cos(a)]; for (let i = 0; i < n; i++) { const a0 = -v + 2 * v * i / n + e, a1 = -v + 2 * v * (i + 1) / n - e, k = 6, r = []; for (let j = 0; j <= k; j++) r.push(P(R - tk / 2, a0 + (a1 - a0) * j / k)); for (let j = k; j >= 0; j--) r.push(P(R + tk / 2, a0 + (a1 - a0) * j / k)); let F = r; if ((i === 0 || i === n - 1) && v < 1.45) F = fot(F, i === 0, y0 + g, cx, x0, x1); ut.push([F.map(p => [p[0], Math.max(p[1], y0 + g)])]); } return ut;
  },
};
// En bue dytter føttene utover. Uten noe å stemme mot glir den fra hverandre, så den får et vederlag på hver side
export function vederlag(x0, y0, x1, y1, s) { const W = x1 - x0, b = Math.min(.09 * W, s * 1.4), h = Math.min(.12 * W, s * 1.6); return W < 4 * s ? [] : [boks(x0 - b, y0, x0 - s * .004, y0 + h), boks(x1 + s * .004, y0, x1 + b, y0 + h)]; }
// Skivene trenger en kasse, ellers renner de bare ut over bordet
export function kasse(x0, y0, x1, y1, s) { const b = s * .7, h = (y1 - y0) * 1.06; return x1 - x0 < 1.5 * s ? [] : [boks(x0 - b, y0, x0, y0 + h), boks(x1, y0, x1 + b, y0 + h)]; }
// På en flat bue peker enden på skrå. Den får en rett fot å stå på
function fot(F, venstre, y0, cx, x0, x1) { const L = F.reduce((a, p) => (p[1] < a[1] ? p : a)), ytre = venstre ? Math.min(...F.map(p => p[0])) : Math.max(...F.map(p => p[0])), U = F.filter(p => p !== L), P = [...U, [ytre, y0], [L[0], y0], L]; return hylster(P); }
function hylster(P) { const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = q => { const r = []; for (const a of q) { while (r.length > 1 && X(r[r.length - 2], r[r.length - 1], a) <= 0) r.pop(); r.push(a); } return r; }, u = H(p), o = H(p.reverse()); return [...u.slice(0, -1), ...o.slice(0, -1)]; }
export const skive = (x, y, r, n = 28) => [Array.from({ length: n }, (_, i) => [x + r * Math.cos(2 * Math.PI * i / n), y + r * Math.sin(2 * Math.PI * i / n)])];
