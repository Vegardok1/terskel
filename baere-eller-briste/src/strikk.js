// Strikkhopp: fysikken og papiret, uten noe bilde. Mannen er et punkt i enden av strikken, og fingrene hans når REKK lenger ned.
// Strikken er rundt gummi: kraften er E · A · tøyningen, så en dobbelt så lang strikk er halvparten så stiv.
import { kraft, lengde, tall } from './tall.js';

export const G0 = 9.81, E = 1.3e6, REKK = 2.2, RYK = 4.6, TYKK = [18, 60], LANG = [2, 60]; // Pa, m, tøyning, mm, m
const LUFT = 1.225, CDA = .2, TAP = .34, DT = 1 / 480, areal = d => Math.PI / 4 * (d / 1000) ** 2;
export const fjaer = (L, d) => E * areal(d) / L; // N/m

// ---------- papiret: m g (L + x) = ½ k x² ----------
export function papir({ m, H, L, d }) { const k = fjaer(L, d), W = m * G0, x = (W + Math.sqrt(W * W + 2 * k * W * L)) / k, F = k * x; return { k, x, F, g: F / W, dyp: L + x, over: H - REKK - L - x, tan: x / L, passe: (H - REKK) / (1 + x / L) }; } // passe: så lang skulle den ha vært, like tykk
// Tykkelsen som gir akkurat g ganger tyngden: g = 1 + √(1 + 2EA/mg), uansett hvor høy brua er
export const tykkelseFor = (m, g) => Math.sqrt(((g - 1) ** 2 - 1) / 2 * m * G0 / E * 4 / Math.PI) * 1000;

// ---------- hoppet ----------
// T er en rad per 1/120 s: [t, x, y, vx, vy, F, strukket]. Føttene begynner i (0,5, H), og strikken er festet i (0, H)
export function hopp({ m, H, L, d }, sek = 26, { luft = 1, x0 = .5, v0 = 1.3 } = {}) {
  const EA = E * areal(d), T = []; let x = x0, y = H, vx = v0, vy = 0, t = 0, F = 0, lav = Infinity, tLav = 0, gMaks = 0, ryk = null, vaat = null, snudd = false, topp = 0, n = 0;
  while (t < sek) {
    const r = Math.hypot(x, y - H), s = ryk ? 0 : Math.max(0, r - L), ux = r ? -x / r : 0, uy = r ? (H - y) / r : 1, ut = -(vx * ux + vy * uy); F = s ? EA * s / L * (ut < 0 ? 1 - TAP * Math.min(1, -ut / 2) : 1) : 0; // gummi gir ikke tilbake alt den fikk
    if (s / L > RYK && !ryk) { ryk = { t, y }; F = 0; }
    const v = Math.hypot(vx, vy), rekk = REKK * rekkvidde(t, s), under = Math.max(0, rekk - y); let ax = F * ux / m - luft * LUFT * CDA * v * vx / 2 / m, ay = -G0 + F * uy / m - luft * LUFT * CDA * v * vy / 2 / m;
    if (under > 0) { const u = Math.min(1, under / REKK), motstand = 1000 * (.02 + .3 * Math.max(0, under - 1.2)) * v / 2 / m; ax -= motstand * vx; ay += G0 * 1.03 * u - motstand * vy; vaat ||= { t, v, x: x + x / Math.max(1, r) * REKK }; }
    vx += ax * DT; vy += ay * DT; x += vx * DT; y += vy * DT; t += DT; const g = F / m / G0; if (g > gMaks) gMaks = g; const f = y - rekk; if (!snudd && f < lav) { lav = f; tLav = t; } if (!snudd && s > 0 && vy > 0) snudd = true; if (!snudd && under > 0 && vy > -.05) snudd = true; if (snudd && y > topp) topp = y; if (n++ % 4 === 0) T.push([t, x, y, vx, vy, F, s]);
  }
  return { T, over: lav, tLav, gMaks, ryk, vaat: lav < 0 ? { ...vaat, dyp: -lav } : null, topp };
}
// Han stuper: hendene er over hodet når han går, og under ham når han henger. Etter stupet når fingrene REKK under føttene
export const rekkvidde = (t, s = 0) => (s > 0 ? 1 : Math.min(1, t / 1.1));

// ---------- hopperne ----------
const FOLK = [['Ada', 58], ['Bjarne', 96], ['Cato', 82], ['Dina', 64], ['Even', 74], ['Frida', 69], ['Gunnar', 104], ['Hedda', 61], ['Ivar', 88], ['Jorunn', 71], ['Kasper', 79], ['Liv', 55], ['Magnus', 92], ['Nora', 66], ['Oskar', 85], ['Petra', 73], ['Rolf', 110], ['Signe', 60]];
export const terning = s => { let q = (s >>> 0) % 2147483646 + 1; for (let i = 0; i < 5; i++) q = q * 48271 % 2147483647; return () => (q = q * 48271 % 2147483647) / 2147483647; };
export const ANTALL = 5;
// Fem hoppere på rad. Samme frø gir samme fem
export function runde(fro) { const r = terning(fro), F = [...FOLK], ut = []; for (let i = 0; i < ANTALL; i++) { const [navn, kg] = F.splice(Math.floor(r() * F.length), 1)[0], H = Math.round([28, 40, 52, 68, 90][i] + (r() - .5) * 10), tåler = [4, 4, 3.5, 3.5, 3][i]; ut.push({ navn, m: kg, H, maks: tåler }); } return ut; }
export const dagsfro = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

// ---------- poengene ----------
export const STRAFF = 5; // våt eller for hardt teller som fem meter
export function dom(o, h) { const hard = h.gMaks > o.maks + .05, v = !!h.vaat, r = !!h.ryk; return { slag: r ? 'ryk' : v ? 'vaat' : hard ? 'hard' : 'ok', m: r || v || hard ? Math.max(STRAFF, Math.abs(h.over)) : h.over, stjerner: r || v || hard ? 0 : h.over <= .25 ? 3 : h.over <= 1 ? 2 : h.over <= 3 ? 1 : 0 }; }
export const cm = v => (Math.abs(v) < .995 ? `${Math.round(Math.abs(v) * 100)}\u00a0cm` : `${tall(Math.abs(v), 3)}\u00a0m`);
export const vaatTil = d => (d < .15 ? 'fingertuppene' : d < .45 ? 'håndleddene' : d < .75 ? 'albuene' : d < 1.05 ? 'håret' : d < 1.6 ? 'livet' : d < 2.2 ? 'knærne' : null);

// Utregningen, linje for linje
export function steg(o, h = null) {
  const p = papir(o), n = v => String(+v.toPrecision(3)).replace('.', ','), A = areal(o.d) * 1e6, W = o.m * G0, L = [['Strikken', [`A = π · ${n(o.d)}² / 4 = ${Math.round(A)} mm²`, `k = E · A / L = 1,3 · ${Math.round(A)} / ${n(o.L)}`, `k = ${n(p.k)} N/m`]], ['Alt fallet gir, tar strikken imot', ['m · g · (L + x) = ½ · k · x²', `${n(W)} · (${n(o.L)} + x) = ½ · ${n(p.k)} · x²`, `x = ${n(p.x)} m`]], ['Hvor lavt', [`L + x + ${n(REKK)} = ${n(p.dyp + REKK)} m ned til fingrene`, `${n(o.H)} − ${n(p.dyp + REKK)} = ${p.over < 0 ? '−' : ''}${n(Math.abs(p.over))} m over vannet`]], ['Rykket', [`F = k · x = ${kraft(p.F)}`, `F / (m · g) = ${n(p.g)} g`]]];
  if (h && !h.ryk) L.push(['Akkurat nok', [`Den strekker seg til ${n(1 + p.tan)} ganger lengden.`, `L = (${n(o.H)} − ${n(REKK)}) / ${n(1 + p.tan)} = ${n(p.passe)} m`]]); return L;
}
export { lengde, kraft };
