// Maskiner som går av seg selv: et strandbeist, et girhjul som løfter, en hammer og en katapult. Alt er vanlige deler, bolter, motorer og fjærer,
// så du kan sage i dem, bytte stoff og se hvor det ryker.
import { World } from './world.js';
import * as G from './geom.js';
import { tannhjul, inngrep } from './lag.js';

const stang = (a, b, w) => G.stroke([a, b], w, w * .02)[0], trekant = (p, w) => { const f = G.union(stang(p[0], p[1], w), [stang(p[1], p[2], w), stang(p[2], p[0], w)], w * .02); return f.reduce((a, b) => (G.area(b) > G.area(a) ? b : a)); };
const golv = (w, y = 0) => { const B = w.bredde, t = w.add({ type: 'fast', flate: [[[-B * 2.6, y - B * .06], [B * 2.6, y - B * .06], [B * 2.6, y], [-B * 2.6, y]]], mu: .9 }); t.laast = 1; return t; };
// Der to sirkler møtes. side 1: til venstre for linja fra a til b
const kryss = (a, ra, b, rb, side) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), x = (d * d + ra * ra - rb * rb) / 2 / d, y = Math.sqrt(Math.max(0, ra * ra - x * x)) * side; return [a[0] + (dx * x - dy * y) / d, a[1] + (dy * x + dx * y) / d]; };

// Beinet til Theo Jansen. Han lot en datamaskin prøve seg fram til de elleve lengdene i 1990, så foten går rett bortover når den er nede.
export const JANSEN = { a: 38, b: 41.5, c: 39.3, d: 40.1, e: 55.8, f: 39.4, g: 36.7, h: 65.7, i: 49, j: 50, k: 61.9, l: 7.8, m: 15 };
export function jansen(v, sp = 1) { // v: vinkelen på veiva, sp: 1 venstre bein, −1 høyre. Punktene regnet fra veivakselen
  const q = JANSEN, th = sp > 0 ? v : Math.PI - v, P = [q.m * Math.cos(th), q.m * Math.sin(th)], F = [-q.a, -q.l], o = kryss(F, q.b, P, q.j, 1), n = kryss(F, q.c, P, q.k, -1), y = kryss(F, q.d, o, q.e, 1), k = kryss(n, q.g, y, q.f, 1), t = kryss(n, q.i, k, q.h, 1); const s = p => [sp * p[0], p[1]]; return { P: s(P), F: s(F), o: s(o), n: s(n), y: s(y), k: s(k), t: s(t) };
}
export function strandbeist({ s = .0031, par = 3, gaar = true, mat = 'akryl', fart = -2.6, kg = 20 } = {}) {
  const w = new World({ bredde: 1.2, t: .01, mat, utenpaa: 1, bolt: .62 }), bw = .0125, faser = Array.from({ length: par }, (_, i) => 1.2 + i * 2 * Math.PI / par), alle = faser.flatMap(v => [jansen(v, 1), jansen(v, -1)]), lavest = Math.min(...alle.map(j => j.t[1])), y0 = -lavest * s + bw / 2 + (gaar ? .0006 : .06), P = p => [p[0] * s, p[1] * s + y0]; golv(w);
  const legg = f => w.add({ type: 'del', flate: f, mat }), bolt = (p, a, b, x) => w.join({ type: 'bolt', x: P(p)[0], y: P(p)[1], ting: [a, b].filter(Boolean), ...x });
  // Kroppen holder akselen og de to faste punktene, veiva har én tapp for hvert par bein
  const F1 = alle[0].F, F2 = alle[1].F, dekk = [P([-19, 47]), P([19, 47])], kropp = legg([stang(P(F1), P(F2), bw * 1.25), stang(P(F1), dekk[0], bw), stang(P(F2), dekk[1], bw), stang(dekk[0], dekk[1], bw * 1.3), stang(P(F1), P([0, 14]), bw), stang(P(F2), P([0, 14]), bw), stang(P([0, 14]), dekk[0], bw), stang(P([0, 14]), dekk[1], bw)].reduce((a, b) => G.union(a, [b], bw * .02).reduce((p, q) => (G.area(q) > G.area(p) ? q : p)))); const nav = legg(G.union(G.circle(...P([0, 0]), bw * .85, 28), faser.map(v => stang(P([0, 0]), P([15 * Math.cos(v), 15 * Math.sin(v)]), bw * 1.1)), 1e-5).reduce((a, b) => (G.area(b) > G.area(a) ? b : a)));
  const holder = legg(stang(P([0, 14]), P([0, 0]), bw * 1.2)); w.join({ type: 'feste', x: P([0, 14])[0], y: P([0, 14])[1], ting: [holder, kropp] });
  const motor = w.join({ type: 'bolt', x: P([0, 0])[0], y: P([0, 0])[1], ting: [nav, holder], fart }); kropp.merke = 'kropp'; let fot = null;
  faser.forEach((v, i) => { for (const sp of [1, -1]) { const j = jansen(v, sp), T1 = legg(trekant([P(j.F), P(j.o), P(j.y)], bw)), T2 = legg(trekant([P(j.n), P(j.k), P(j.t)], bw)), a = legg(stang(P(j.P), P(j.o), bw)), b = legg(stang(P(j.P), P(j.n), bw)), c = legg(stang(P(j.F), P(j.n), bw)), d = legg(stang(P(j.y), P(j.k), bw)); bolt(j.F, T1, kropp); bolt(j.F, c, kropp); bolt(j.P, a, nav); bolt(j.P, b, nav); bolt(j.o, a, T1); bolt(j.n, b, T2); bolt(j.n, c, T2); bolt(j.y, d, T1); bolt(j.k, d, T2); if (!i && sp > 0) { w.penner.push({ id: w._id++, t: T2, l: w._lok(T2, P(j.t)), sti: [] }); fot = T2; } } });
  if (kg) w.add({ type: 'lodd', x: 0, y: dekk[0][1] + bw * .65 + 1e-4, kg }); if (!gaar) { for (const p of [F1, F2]) w.join({ type: 'feste', x: P(p)[0], y: P(p)[1], ting: [kropp] }); } return w;
}

// Pumpejekk: et lite tannhjul driver et stort, veiva dytter i bjelken, og bjelken løfter loddet. Motoren drar en tredel så hardt som veiva, for hjulet har tre ganger så mange tenner.
export function pumpejekk({ kg = 60, mat = 'akryl' } = {}) {
  const w = new World({ bredde: 1.2, t: .01, mat, utenpaa: 1, bolt: .8 }), m = 1.2 * .0092, y1 = .43, x1 = .25; golv(w); const bukk = w.add({ type: 'fast', flate: [[[-.075, 0], [-.045, 0], [-.012, .3], [.012, .3], [.045, 0], [.075, 0], [.022, y1 + .022], [-.022, y1 + .022]]], mu: .5 }); bukk.laast = 1;
  const S = { x: x1, y: .188, z: 30, m, f: Math.PI / 2 }, L = { x: x1 + 40 * m / 2 * Math.cos(.25), y: .188 + 40 * m / 2 * Math.sin(.25), z: 10, m }; L.f = inngrep(S, L); const hjul = o => w.add({ type: 'del', flate: G.translate(tannhjul(o.z, o.m, o.f), o.x, o.y), mat, tann: { z: o.z, m: o.m, f: o.f } }), A = hjul(S), B = hjul(L);
  const pin = [S.x + .078, S.y], topp = [x1, y1], bjelke = w.add({ type: 'del', mat, flate: G.union([[[-.3, y1 - .014], [0, y1 - .032], [x1 + .025, y1 - .016], [x1 + .025, y1 + .016], [0, y1 + .032], [-.3, y1 + .014]]], [G.circle(0, y1, .034, 36)], 1e-5)[0] }), stag = w.add({ type: 'del', mat, flate: stang(pin, topp, .02) });
  w.join({ type: 'bolt', x: S.x, y: S.y, ting: [A] }); w.join({ type: 'bolt', x: L.x, y: L.y, ting: [B], fart: 5 }); w.join({ type: 'bolt', x: 0, y: y1, ting: [bjelke, bukk] }); w.join({ type: 'bolt', x: pin[0], y: pin[1], ting: [stag, A] }); w.join({ type: 'bolt', x: topp[0], y: topp[1], ting: [stag, bjelke] });
  const l = w.add({ type: 'lodd', x: -.28, y: .09, kg }); w.join({ type: 'tau', a: [-.28, y1], b: [-.28, l.y + l.str * .82] }); w.penner.push({ id: w._id++, t: stag, l: w._lok(stag, [(pin[0] + topp[0]) / 2, (pin[1] + topp[1]) / 2]), sti: [] }); return w;
}

// Katapulten fra oppdraget, men fri: ei strukket fjær drar den korte enden ned, og den lange slenger kula
export function katapult() {
  const w = new World({ bredde: 3.4, t: .04, mat: 'gran' }), v = Math.atan2(.29, .55), c = Math.cos(v), s = Math.sin(v), P = (l, h) => [-1 + l * c - h * s, .42 + l * s + h * c], fast = f => { w.add({ type: 'fast', flate: f }).laast = 1; }; w.add({ type: 'fast', flate: [[[-3.4, -.2], [12, -.2], [12, 0], [-3.4, 0]]] }).laast = 1; fast([[[-1.12, 0], [-.88, 0], [-.965, .45], [-1.035, .45]]]); fast(G.rect(-1.56, .05, .12, .1));
  w.add({ type: 'del', mat: 'gran', flate: [[P(-.62, -.025), P(.3, -.025), P(.3, .025), P(-.5, .025), P(-.585, .025), P(-.585, .1), P(-.62, .1)]] }); w.join({ type: 'bolt', x: -1, y: .42 }); const k = P(-.53, .0635), a = P(.24, 0), kule = w.add({ type: 'kule', x: k[0], y: k[1], kg: 8, str: .036 }); w.join({ type: 'tau', a, b: [-.7, 0], k: 6200, lengde: Math.hypot(a[0] + .7, a[1]) * .5 }); w.penner.push({ id: w._id++, t: kule, l: [0, 0], sti: [] }); return w;
}

// ---------- i vinden ----------
// Et snitt av brudekket på Tacoma Narrows: tolv meter bredt, med høye tette kanter. Fjærene er kablene. 7. november 1940 blåste det 19 m/s, og brua vred seg i stykker.
export const dekke = (form = 'H') => { const y = 12, b = 12, td = .22, D = G.rect(0, y, b, td), kant = h => [-1, 1].map(s => G.rect(s * (b / 2 - td / 2), y, td, h)); return form === 'H' ? G.union(D, kant(2.4), 1e-3)[0] : form === 'spiss' ? G.union(D, [[[[-b / 2, y - .11], [-b / 2 - 1.8, y], [-b / 2, y + .11]].reverse()], [[[b / 2, y + .11], [b / 2 + 1.8, y], [b / 2, y - .11]].reverse()]], 1e-3)[0] : D; };
export const dekkfjaerer = () => { const kv = 2558, x = 5.6, fall = 1620 * 9.81 / kv, L = [], f = (a, b, k, lengde) => L.push({ type: 'tau', a, b, k: Math.round(k), lengde, demp: .004 }); for (const s of [-1, 1]) f([s * x, 21], [s * x, 12], kv / 2, 9 - fall); for (const s of [-1, 1]) f([s * 17, 12], [s * 5.7, 12], kv * .3, 11.3); return L; };
export function tacoma(form = 'H') { const w = new World({ bredde: 36, t: 1, mat: 'gran', vist: .35 }); w.vind = { stoff: 'luft', fart: 25 }; const d = w.add({ type: 'del', flate: dekke(form), mat: 'gran' }); d.merke = 'dekket'; for (const l of dekkfjaerer()) w.join(l); return w; }
// Ei kule i fjærer i en bekk. Virvlene slipper vekselvis over og under, og når takten passer til fjærene, begynner den å hoppe
export function virvelgata() { const w = new World({ bredde: 1.2, t: .01, mat: 'akryl' }), x = -.22, y = .42; w.vind = { stoff: 'vann', fart: .75 }; const d = w.add({ type: 'del', flate: G.circle(x, y, .035, 44), mat: 'akryl' }); for (const s of [-1, 1]) w.join({ type: 'tau', a: [x, y + s * .3], b: [x, y], k: 7, demp: .01 }); for (const s of [-1, 1]) w.join({ type: 'tau', a: [x + s * .34, y], b: [x, y], k: 60, demp: .01 }); w.penner.push({ id: w._id++, t: d, l: [0, 0], sti: [] }); return w; }
// Vindtunnel med en vinge på en vekt av fjærer, så du ser løftet
export const vinge = (x0, y0, l, a, tykk = .14) => { const p = []; for (let i = 0; i <= 26; i++) { const x = (1 - Math.cos(Math.PI * i / 26)) / 2, y = tykk / .2 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4); p.push([x, y]); } const c = Math.cos(-a), s = Math.sin(-a), r = [...p.map(q => [q[0], -q[1]]), ...p.slice(1, -1).reverse()].map(([x, y]) => { x = (x - .3) * l; y *= l; return [x0 + x * c - y * s, y0 + x * s + y * c]; }); return [G.ringArea(r) > 0 ? r : r.reverse()]; };
export function vindtunnel() { const w = new World({ bredde: 1.2, t: .01, mat: 'akryl' }); w.vind = { stoff: 'vann', fart: .8 }; w.add({ type: 'del', flate: vinge(-.12, .42, .42, .2), mat: 'akryl' }); for (const x of [-.12, .02]) w.join({ type: 'bolt', x, y: .42 - (x + .12) * .2 }); return w; }

// ---------- til sjøs ----------
// Et skrog sett fra siden eller forfra: bunn, to skrå sider og åpent på toppen. b: bredde i ripa, h: høyde, t: tykkelse
export const skrog = (x, y, b, h, t, bunn = .78) => { const u = b / 2, v = u * bunn, k = t * Math.hypot(1, (u - v) / h); return [[[x - v, y], [x + v, y], [x + u, y + h], [x + u - k, y + h], [x + v - k * .98, y + t], [x - v + k * .98, y + t], [x - u + k, y + h], [x - u, y + h]]]; };
// Vasa, tvers over: 11,7 meter bred, to kanondekk og rigg. 10. august 1628 krenget hun for et vindkast, vannet gikk inn kanonportene, og hun sank etter 1300 meter.
export const VASA = { y: 12, bunn: 7.6 };
export function vasaskrog(b = 11.7) { const u = b / 2, Y = VASA.bunn, t = .6, S = [[0, 0], [.4, .25], [.78, 1.3], [.97, 3.2], [1, 5], [.95, 8], [.84, 11.5], [.8, 13]], h = S.map(([x, y]) => [x * u, Y + y]), v = h.slice(1).reverse().map(([x, y]) => [-x, y]), ytre = [...v, ...h], indre = ytre.map((p, i) => { const a = ytre[Math.max(0, i - 1)], c = ytre[Math.min(ytre.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [p[0] - (c[1] - a[1]) / l * t, p[1] + (c[0] - a[0]) / l * t]; }).reverse(); indre[0][1] = ytre.at(-1)[1]; indre.at(-1)[1] = ytre[0][1];
  return G.union([[...ytre, ...indre]], [G.rect(0, Y + 5.6, b * .96, .4), G.rect(0, Y + 8.6, b * .92, .4), G.rect(0, Y + 11.6, b * .84, .4), G.rect(0, Y + 16.05, .3, 20.9)], 1e-3).sort((p, q) => G.area(q) - G.area(p))[0]; }
export function isfjell() { const w = new World({ bredde: 60, t: 1, mat: 'is', vist: .3 }); w.hav = { y: 34, hoyde: .7, lengde: 34 }; w.add({ type: 'del', mat: 'is', flate: [[[-5, 15.500], [-1.500, 13.500], [4, 15], [6.500, 20], [7.500, 27], [6, 33], [3.500, 37.500], [1, 41], [-1.500, 36], [-4, 34], [-6.500, 27], [-7, 20]]] }); return w; }
export function vasaskip() { const w = new World({ bredde: 44, t: 1, mat: 'gran', vist: .3 }); w.hav = { y: VASA.y }; w.vind = { stoff: 'luft', fart: 8 }; const d = w.add({ type: 'del', flate: vasaskrog(), mat: 'gran' }); d.merke = 'skip'; return w; }
export function pepperskip() { const w = new World({ bredde: 1.2, t: .1, mat: 'pepperkake' }); w.hav = { y: .32, hoyde: .055, lengde: .7 }; w.add({ type: 'fast', flate: G.rect(0, -.05, 2.4, .1) }); w.add({ type: 'del', mat: 'pepperkake', flate: skrog(0, .285, .8, .15, .0083, .86) }); for (const s of [-1, 1]) w.add({ type: 'lodd', x: s * .28, y: .2935, kg: 1.1, str: .032 }); return w; }
// To like skrog med samme flenge i siden. Det ene er delt i fire tette rom
export function skottene() { const w = new World({ bredde: 1.2, t: .1, mat: 'glass' }); w.hav = { y: .4 }; w.uknuselig = true; w.add({ type: 'fast', flate: G.rect(0, -.05, 2.4, .1) }); for (const [x0, n] of [[-.29, 1], [.29, 4]]) { const L = .456 / n, rom = Array.from({ length: n }, (_, i) => G.rect(x0 - .228 + (i + .5) * L, .384, L - .009, .136)); w.add({ type: 'del', mat: 'glass', flate: G.difference(G.rect(x0, .38, .48, .17), [...rom, G.rect(x0 - .235, .325, .03, .01)], 1e-5)[0] }); } return w; }
