// Bruddet i sakte film: opptaket, sprekken som løper, og om spenningen rundt spissen stemmer med bruddmekanikken.
import { World } from '../src/world.js';
import { Opptak, Gjensyn } from '../src/gjensyn.js';
import { Fem, principal } from '../src/fem.js';
import * as G from '../src/geom.js';

let feil = 0; const ok = (navn, v, tekst = '') => { if (!v) feil++; console.log(`${v ? 'ok  ' : 'FEIL'} ${navn}${tekst ? ': ' + tekst : ''}`); }, view = { cx: 0, cy: .2, k: 900, w: 1280, h: 800, dpr: 1 };
const fast = (x, y, b, h) => ({ type: 'fast', flate: G.rect(x, y, b, h) });
function kjor(w, sek = 6) { const o = new Opptak(); w.budsjett = 1e9; for (let i = 0; i < sek * 60; i++) { w.step(1 / 60); o.ta(w); for (const e of w.drain()) if (e.type === 'brudd') o.brudd(e, w); if (o.stopp) break; } return o; }

// 1. Mot håndboka: trepunktsbøying med kantsprekk (SENB, spenn = 4 × høyden). K = P·S/(t·H^1,5) · f(a/H)
{
  const H = .05, S = 4 * H, P = 1000, f = a => { const q = Math.sqrt(a); return 3 * q * (1.99 - a * (1 - a) * (2.15 - 3.93 * a + 2.7 * a * a)) / (2 * (1 + 2 * a) * (1 - a) ** 1.5); };
  // Energien som frigjøres når sprekken blir litt lengre, gir K: K² = E·dU/dA
  const L = [{ x: 0, y: H / 2, fx: 0, fy: -P, w: .002 }, { x: -S / 2, y: -H / 2, fx: 0, fy: P / 2, w: .002 }, { x: S / 2, y: -H / 2, fx: 0, fy: P / 2, w: .002 }];
  const U = a => { const flate = G.difference(G.rect(0, 0, S * 1.2, H), [[[[-2e-4, -H], [2e-4, -H], [2e-5, -H / 2 + a * H], [-2e-5, -H / 2 + a * H]]]], 1e-6)[0], fem = new Fem(flate, .35, { minTri: 300, maxTri: 760, fine: .16 }), r = fem.solve(L), F = new Float64Array(2 * fem.n); for (const l of L) fem.spread(l, F); let W = 0; for (let i = 0; i < F.length; i++) W += F[i] * r.u[i] / 2; return W; };
  for (const a of [.3, .5, .7]) { const da = .06, K = Math.sqrt((U(a + da) - U(a - da)) / (2 * da * H)), fasit = P * S / H ** 1.5 * f(a), av = K / fasit - 1; ok(`sprekken mot håndboka, ${a * 100} % inn`, Math.abs(av) < .06, `${(av * 100).toFixed(1)} % avvik`); }
}

// 2. Ulike brudd
const saker = {
  'bjelke under presse': () => { const w = new World({ bredde: 1.2, t: .01 }); w.add(fast(-.3, .05, .06, .1)); w.add(fast(.3, .05, .06, .1)); w.add({ type: 'del', flate: G.rect(0, .125, .7, .05), mat: 'akryl' }); w.add({ type: 'presse', x: 0, y: .3, bredde: .03, rate: 900, maks: 9000, retning: [0, -1] }); return w; },
  'kule på glass': () => { const w = new World({ bredde: 1.2, t: .006 }); w.add(fast(-.3, .05, .06, .1)); w.add(fast(.3, .05, .06, .1)); w.add({ type: 'del', flate: G.rect(0, .11, .7, .02), mat: 'glass' }); w.add({ type: 'kule', x: .06, y: .75, kg: 2 }); return w; },
  'krok i vegg': () => { const w = new World({ bredde: 1.2, t: .006 }); w.add({ type: 'del', flate: [[[-.3, .5], [.1, .5], [.1, .62], [.05, .62], [.05, .55], [-.25, .55], [-.25, .7], [-.3, .7]]], mat: 'pla' }); w.join({ type: 'feste', x: -.275, y: .66 }); w.join({ type: 'feste', x: -.275, y: .56 }); w.add({ type: 'lodd', x: .02, y: .551, kg: 25 }); return w; },
  'ring i klem': () => { const w = new World({ bredde: 1.2, t: .01 }); w.add(fast(0, .02, .5, .04)); w.add({ type: 'del', flate: [...G.circle(0, .19, .15, 60), G.circle(0, .19, .12, 60)[0].reverse()], mat: 'akryl' }); w.add({ type: 'presse', x: 0, y: .4, bredde: .05, rate: 500, maks: 9000, retning: [0, -1] }); return w; },
  'slank søyle': () => { const w = new World({ bredde: 1.2, t: .006 }); w.add(fast(0, .02, .4, .04)); w.add({ type: 'del', flate: G.rect(0, .24, .008, .4), mat: 'gran' }); w.add({ type: 'presse', x: 0, y: .5, bredde: .05, rate: 60, maks: 9000, retning: [0, -1] }); return w; },
  'hull i plate': () => { const w = new World({ bredde: 1.2, t: .004 }); w.add({ type: 'del', flate: [G.rect(0, .5, .08, .5)[0], G.circle(0, .5, .03, 40)[0].reverse()], mat: 'glass' }); w.add({ type: 'lodd', x: 0, y: .02, kg: 500 }); w.join({ type: 'feste', x: 0, y: .72 }); w.join({ type: 'tau', a: [0, .29], b: [0, .15] }); return w; },
};
for (const [navn, lag] of Object.entries(saker)) {
  let o; try { o = kjor(lag(), 12); } catch (e) { ok(navn, false, e.stack.slice(0, 300)); continue; } if (!o.klar) { ok(navn, false, 'røk ikke'); continue; }
  const w = lag(); let g; try { g = new Gjensyn(o, w, view); while (g.lag()); } catch (e) { ok(navn, false, e.stack.slice(0, 400)); continue; } let tall = true, hopp = 0, sist = null, kam = 0, sistV = null, akter = new Set();
  for (g.tau = 0; g.tau < g.lang; g.tau += 1 / 30) { const b = g.bilde(); akter.add(b.akt); for (const t of b.verden.ting) { if (!Number.isFinite(t.x + t.y + t.a + (t.vis?.x || 0) + (t.vis?.a || 0))) tall = false; if (t.s) for (let i = 0; i < t.s.length; i += 7) if (!Number.isFinite(t.s[i])) tall = false; if (t.u) for (let i = 0; i < t.u.length; i += 7) if (!Number.isFinite(t.u[i])) tall = false; }
    if (!Number.isFinite(b.V.k + b.V.cx + b.V.cy) || b.V.k <= 0) tall = false; if (sistV) kam = Math.max(kam, Math.hypot(b.V.cx - sistV.cx, b.V.cy - sistV.cy) * b.V.k); sistV = b.V; }
  // Spenningen ved spissen skal vokse når det er mindre igjen å bære med
  const topp = t => { let m = 0; for (let i = 0; i < t.fem.n; i++) m = Math.max(m, principal(t.s[3 * i], t.s[3 * i + 1], t.s[3 * i + 2])[0]); return m; }, vokser = g.N ? topp(g.trinn[g.N >> 1]) > topp(g.trinn[0]) * .8 : null, laget = g.N ? g.trinn.filter((t, i) => i && t !== g.trinn[i - 1]).length : 0;
  ok(navn, tall && akter.size === 3 && kam < 90 && (!g.N || laget > g.N * .8), `${o.ev.h.grunn.slag}${o.ev.h.stot ? ' av støt' : ''}, ${g.N ? `${laget + 1} av ${g.N} trinn, treff ${g.treff.toFixed(2)}, spissen ${vokser ? 'vokser' : 'vokser ikke'}` : 'uten sprekktrinn, treff ' + g.treff?.toFixed(2)}, kamera høyst ${kam.toFixed(0)} px per bilde, ${o.f.length} bilder`);
}

// 3. Store byggverk: opptaket holder seg innenfor minnet
{ const w = new World({ bredde: 2.4, t: .01 }); w.add(fast(0, .02, 2.4, .04)); for (let i = 0; i < 30; i++) w.add({ type: 'del', flate: G.rect(-1 + (i % 10) * .2, .08 + Math.floor(i / 10) * .09, .15, .08), mat: 'gran' }); const o = new Opptak(); for (let i = 0; i < 90; i++) { w.step(1 / 60); o.ta(w); } const tall = o.f.reduce((s, b) => s + b.D.reduce((q, d) => q + (d.s ? d.s.length + d.u.length : 0), 0), 0); ok('30 deler får plass', tall < 5e6, `${(tall * 4 / 1e6).toFixed(1)} MB, ${o.f.length} bilder`); }
console.log(feil ? `\n${feil} feil` : '\nAlt i orden'); process.exit(feil ? 1 : 0);
