// Konkurransene: her er det ikke om å gjøre å klare det, men å komme lengst mulig. Spagettibrua presses til den ryker,
// og tårnet får en marshmallow på toppen før bordet begynner å riste.
import * as G from './geom.js';

export const MARSH = { b: .044, h: .038, kg: .02 };
const RHO = 500, form = G.roundRect ? G.roundRect(0, 0, MARSH.b, MARSH.h, .011) : (() => { const r = .011, ut = []; for (const [x, y, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 6; i++) { const v = (a + i / 6) * Math.PI / 2; ut.push([x * (MARSH.b / 2 - r) + r * Math.cos(v), y * (MARSH.h / 2 - r) + r * Math.sin(v)]); } return [ut]; })();
const egne = w => w.ting.filter(t => t.type === 'del' && t.dyn && !t.laast && !t.mat.skjult);
// Det høyeste punktet på det du har bygd. Er toppen flat, er det midten av den
export function topp(w) {
  let y = -1e9, X = null, t = null; for (const d of egne(w)) { const f = w.verdensflate(d); let m = -1e9; for (const r of f) for (const p of r) m = Math.max(m, p[1]); if (m <= y) continue; y = m; t = d; const e = w.bredde * .002, x = f.flat().filter(p => m - p[1] < e).map(p => p[0]), k = x.filter(u => u - Math.min(...x) < MARSH.b * 1.5); X = (Math.min(...k) + Math.max(...k)) / 2; } return t ? { x: X, y, t } : null;
}
// Midten av marshmallowen når den er spiddet på toppen
const midt = p => [p.x, p.y + MARSH.h * .5 - .008];
export function settMarsh(w) {
  const gml = w.ting.find(t => t.merke === 'marsh'); if (gml) return gml; const p = topp(w); if (!p) return null; const [x, y] = midt(p), m = w.add({ type: 'del', mat: 'marsh', t: MARSH.kg / (RHO * G.area(form)), flate: G.translate(form, x, y) }); if (!m) return null;
  m.merke = 'marsh'; m.navn = 'Marshmallowen'; m.uknuselig = 1; m.laast = 1; w.join({ type: 'feste', lite: 1, x: p.x, y: p.y - .002, ting: [m, p.t] }); return m;
}
export const hoyde = (w, m) => m.y + MARSH.h / 2; // over bordet, som er null

// Marshmallowen som henger i lufta over det høyeste punktet mens du bygger, og streken som sier hvor høyt det er
export function tegn(x, w, sk, k, T, { bygger, best, stige }) {
  const m = w.ting.find(t => t.merke === 'marsh'), p = m ? null : topp(w), [cx, cy] = m ? [m.x + (m.vis?.x || 0), m.y + (m.vis?.y || 0)] : p ? midt(p) : [0, MARSH.h / 2]; if (!m && !bygger) return null; const [X, Y] = sk(cx, cy), b = MARSH.b * k, h = MARSH.h * k;
  x.save(); if (!m) { x.globalAlpha = p ? .85 : .5; x.translate(X, Y + (p ? 0 : 0)); const vei = new Path2D(); vei.roundRect(-b / 2, -h / 2, b, h, .011 * k); x.fillStyle = '#ffeef2'; x.fill(vei); x.strokeStyle = T.dempet; x.setLineDash([4, 4]); x.lineWidth = 1.2; x.stroke(vei); }
  x.restore(); return { hoyde: cy + MARSH.h / 2, x: cx, X, Y: Y - h / 2 };
}
// Stigen med det andre har klart. Din egen plass er med når du har en
export const stige = (skala, v, best) => [...skala.map(([v, navn]) => ({ v, navn })), ...(v !== null ? [{ v, navn: 'Du nå', meg: 1 }] : []), ...(best && (v === null || Math.abs(best - v) > 1e-9) ? [{ v: best, navn: 'Ditt beste', best: 1 }] : [])].sort((a, b) => b.v - a.v);
