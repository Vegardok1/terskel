// Små hjelpere til å lage former til oppdragene. Alt i meter.
import * as G from '../src/geom.js';
const rund = f => f.map(r => r.map(p => p.map(v => +v.toPrecision(5))));
export const boks = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]; // to motstående hjørner, nederst til venstre først
export const mange = (...p) => [p];                                              // mangekant, mot klokka
export const skive = (x, y, r, n = 32) => rund(G.circle(x, y, r, n));
export const strek = (b, ...p) => rund(storst(G.stroke(p, b, b * .02)));            // tykk strek med runde ender
export const planke = (b, p, q) => rund(G.beam(p, q, b));                          // rett strek med rette ender
export const samle = (a, ...r) => rund(storst(G.union(a, r, 1e-4 * spenn(a))));
export const uten = (a, ...r) => rund(storst(G.difference(a, r, 1e-4 * spenn(a))));
// Som når du tegner i appen: bare det som er innenfor sona og ikke oppå noe som står fast, blir med. Da ligger det helt inntil.
export const passe = (f, sone, ...fast) => { let q = f; if (sone) q = storst(G.intersection(q, [boks(...sone)], 1e-4 * spenn(f))); return uten(q, ...fast); };
export const hull = (x, y, r, n = 28) => G.circle(x, y, r, n);
// Bue: tykk strek som følger en parabel fra (−l/2, y0) til (l/2, y0) med toppen h over
export const bue = (x, y0, l, h, b, n = 16) => strek(b, ...Array.from({ length: n + 1 }, (_, i) => { const s = i / n * 2 - 1; return [x + s * l / 2, y0 + h * (1 - s * s)]; }));
const storst = f => f.sort((p, q) => G.area(q) - G.area(p))[0];
const spenn = f => { const b = G.bounds(f); return Math.hypot(b[2] - b[0], b[3] - b[1]); };
