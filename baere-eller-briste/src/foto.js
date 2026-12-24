// Fra et bilde til ting på bordet: finn streken (eller silhuetten), gjør den til flater, og skaler den til arbeidsflata.
import * as G from './geom.js';
import { konturer, jevn } from './slank.js';

// graa: Uint8 per piksel (0 svart). Gir en maske (1 = stoff). terskel −1 … 1 skyver grensen, tykkere i piksler.
export function maske(graa, w, h, { terskel = 0, tykkere = 0, fyll = false, snu = false } = {}) {
  const n = w * h, I = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += graa[x + y * w]; I[x + 1 + (y + 1) * (w + 1)] = I[x + 1 + y * (w + 1)] + r; } }
  const R = Math.max(12, Math.round(Math.max(w, h) / 9)), snitt = (x, y) => { const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), c = Math.max(0, y - R), d = Math.min(h, y + R + 1); return (I[b + d * (w + 1)] - I[a + d * (w + 1)] - I[b + c * (w + 1)] + I[a + c * (w + 1)]) / ((b - a) * (d - c)); };
  const hist = new Float64Array(256); for (let i = 0; i < n; i++) hist[graa[i]]++; let best = 0, otsu = 128, wB = 0, sB = 0, sT = 0; for (let i = 0; i < 256; i++) sT += i * hist[i]; for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB || wB === n) continue; sB += i * hist[i]; const v = wB * (n - wB) * (sB / wB - (sT - sB) / (n - wB)) ** 2; if (v > best) { best = v; otsu = i + .5; } }
  let mork = 0; for (let i = 0; i < n; i++) if (graa[i] < otsu) mork++; const lysPaaMork = (mork > n * .62) !== snu; // hvitt på svart?
  // Lokal grense tar seg av skygger på papiret, felles grense av fylte flater
  let m = new Uint8Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = x + y * w, g = graa[i], s = snitt(x, y), d = 14 - terskel * 13, u = lysPaaMork ? g > otsu + 22 - terskel * 45 || (g > s + d && g > otsu * .8) : g < otsu - 22 + terskel * 45 || (g < s - d && g < 210 + terskel * 30); m[i] = u ? 1 : 0; }
  const vask = (inn, r, til) => { const ut = Uint8Array.from(inn); if (r < 1) return ut; const r2 = r * r + .5, K = []; for (let b = -Math.ceil(r); b <= r; b++) for (let a = -Math.ceil(r); a <= r; a++) if (a * a + b * b <= r2) K.push([a, b]); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inn[x + y * w] === til && ((x && inn[x - 1 + y * w] !== til) || (x < w - 1 && inn[x + 1 + y * w] !== til) || (y && inn[x + (y - 1) * w] !== til) || (y < h - 1 && inn[x + (y + 1) * w] !== til))) for (const [a, b] of K) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h) ut[X + Y * w] = til; } return ut; };
  m = vask(vask(m, 1.5, 1), 1.5, 0); if (tykkere > 0) m = vask(m, tykkere, 1); if (tykkere < 0) m = vask(m, -tykkere, 0);
  // Flekker og kant: øyer mindre enn 0,06 % av bildet er støv. Det som fyller hele rammen, er bordet papiret lå på
  const L = new Int32Array(n).fill(-1), oy = []; for (let s = 0; s < n; s++) if (L[s] < 0) { const v = m[s], k = [s], id = oy.length; L[s] = id; let ant = 0, kant = 0; while (k.length) { const i = k.pop(), x = i % w, y = (i - x) / w; ant++; if (!x || !y || x === w - 1 || y === h - 1) kant++; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && L[j] < 0 && m[j] === v) { L[j] = id; k.push(j); } } oy.push({ v, ant, kant }); }
  for (let i = 0; i < n; i++) { const o = oy[L[i]]; if (o.v && (o.ant < n * 6e-4 || o.kant > (w + h) * .3)) m[i] = 0; else if (!o.v && !o.kant && (fyll || o.ant < n * 1.5e-4)) m[i] = 1; }
  return m;
}

// Streker som er ment å være rette, blir rette: lange biter som nesten er en rett linje, strammes opp
function stram(r, slark = 1.4, minst = 26) {
  const n = r.length, ut = []; let i = 0; while (i < n) { let j = i + 1, best = i; for (; j - i < n - 1 && j <= n; j++) { const a = r[i], b = r[j % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2) continue; let d = 0; for (let k = i + 1; k < j; k++) { const p = r[k]; d = Math.max(d, Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l); if (d > slark) break; } if (d > slark) break; if (l >= minst) best = j; } ut.push(r[i]); i = best > i ? best : i + 1; }
  return ut.length > 2 ? ut : r;
}
// Maske → flater i meter, midtstilt om (0, 0) med gitt bredde og høyde som høyst
export function flater(m, w, h, maksB, maksH, maksAntall = 12) {
  const W = w + 4, H = h + 4, f = new Float32Array(W * H).fill(-1); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, q = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b, k = (2 - Math.abs(a)) * (2 - Math.abs(b)); q += k; if (X >= 0 && Y >= 0 && X < w && Y < h) s += k * m[X + Y * w]; } f[x + 2 + (h - 1 - y + 2) * W] = 2 * s / q - 1 || 1e-6; } // y snus, så opp er opp
  const R = konturer(f, W, H, i => i, j => j).filter(r => r.length > 6).map(r => stram(jevn(jevn(r)))), ytre = R.filter(r => G.ringArea(r) > w * h * 4e-4).sort((a, b) => G.ringArea(b) - G.ringArea(a)).slice(0, maksAntall), hull = R.filter(r => G.ringArea(r) < -w * h * 1.2e-4); if (!ytre.length) return [];
  const F = ytre.map(y => [y, ...hull.filter(q => G.inRing(y, q[0][0], q[0][1]) && !ytre.some(z => z !== y && G.ringArea(z) < G.ringArea(y) && G.inRing(z, q[0][0], q[0][1])))]); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of F) { const b = G.bounds(q); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  const k = Math.min(maksB / (x1 - x0), maksH / (y1 - y0)), tol = .45 * k; return F.map(q => G.clean(q.map(r => r.map(p => [(p[0] - (x0 + x1) / 2) * k, (p[1] - y0) * k])), tol)).filter(Boolean); // bunnen på y = 0
}

// Leser et bilde fra fil eller utklippstavle. Gir { graa, w, h, lerret }
export async function les(blob, maks = 460) {
  const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }), s = Math.min(1, maks / Math.max(b.width, b.height)), w = Math.max(8, Math.round(b.width * s)), h = Math.max(8, Math.round(b.height * s)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); b.close?.(); const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = .3 * d[4 * i] + .59 * d[4 * i + 1] + .11 * d[4 * i + 2]; return { graa: g, w, h, lerret: c };
}
