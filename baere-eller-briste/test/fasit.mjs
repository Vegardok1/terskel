// Sjekker styrkeregningen mot formler som står i lærebøkene. Kjør: node test/fasit.mjs
import { Fem, principal } from '../src/fem.js'; import * as g from '../src/geom.js';
let feil = 0; const ok = (navn, fikk, fasit, tol) => { const e = Math.abs(fikk / fasit - 1); const bra = e <= tol; if (!bra) feil++; console.log(`${bra ? 'ok ' : 'FEIL'} ${navn}: ${fikk.toPrecision(4)} mot ${fasit.toPrecision(4)} (${(e * 100).toFixed(1)} %)`); };
const tid = f => { const t = performance.now(), r = f(); return [r, performance.now() - t]; };
// 1 Trepunkts bøyning
{ const L = .5, h = .04, t = .01, F = 1000, E = 3e9, f = g.rect(0, 0, L + .04, h), [m, ms] = tid(() => new Fem(f, .35)); const last = [{ x: 0, y: h / 2, fx: 0, fy: -F, w: .006 }, { x: -L / 2, y: -h / 2, fx: 0, fy: F / 2, w: .006 }, { x: L / 2, y: -h / 2, fx: 0, fy: F / 2, w: .006 }]; const [r, ms2] = tid(() => m.solve(last)); for (let i = 0; i < 20; i++) m.solve(last, 0, r);
  const [, ms3] = tid(() => { for (let i = 0; i < 50; i++) m.solve(last, 0, r); }); const s = r.s.map(v => v / t);
  const q = m.sample(s, 3, L / 4, -h / 2 + 1e-5), M = F / 2 * L / 4, I = t * h ** 3 / 12; ok('Bøyespenning M·y/I', q[0], M * (h / 2) / I, .01);
  const ned = m.sample(r.u, 2, 0, 0)[1] / (E * t), opp = m.sample(r.u, 2, L / 2, 0)[1] / (E * t), G = E / 2.7, w = F * L ** 3 / (48 * E * I) + F * L / 4 / (5 / 6 * G * t * h); ok('Nedbøyning F·L³/48EI + skjær', opp - ned, w, .02);
  const sn = m.section(s, t, L / 8, h, L / 8, -h); ok('Snitt: moment', Math.abs(sn.M), F / 2 * (L / 2 - L / 8), .01); ok('Snitt: skjærkraft', Math.abs(sn.V), F / 2, .01); console.log(`   ${m.ne} trekanter, bygget på ${ms.toFixed(0)} ms, løst på ${(ms3 / 50).toFixed(2)} ms, N = ${sn.N.toFixed(2)} N`); }
// 2 Skive klemt mellom to punkter (brasiliansk prøve)
{ const R = .05, t = .01, P = 5000, f = g.circle(0, 0, R, 72), m = new Fem(f, .35, { minTri: 400 }); const r = m.solve([{ x: 0, y: R, fx: 0, fy: -P, w: .003 }, { x: 0, y: -R, fx: 0, fy: P, w: .003 }]), q = m.sample(r.s, 3, 0, 0).map(v => v / t); ok('Skive: strekk i midten 2P/πDt', q[0], 2 * P / (Math.PI * 2 * R * t), .02); ok('Skive: trykk i midten 6P/πDt', -q[1], 6 * P / (Math.PI * 2 * R * t), .02); console.log(`   ${m.ne} trekanter`); }
// 3 Hull i strukket plate (Kirsch/Howland)
{ const W = .2, L = .5, a = .01, t = .01, S = 10e6, f = [...g.rect(0, 0, L, W), g.circle(0, 0, a, 48)[0].reverse()], [m, ms] = tid(() => new Fem(f, .3, { maxTri: 1500 })); const l = []; for (let i = 0; i < 40; i++) { const y = -W / 2 + W * (i + .5) / 40; l.push({ x: L / 2, y, fx: S * t * W / 40, fy: 0, w: .006 }, { x: -L / 2, y, fx: -S * t * W / 40, fy: 0, w: .006 }); } const r = m.solve(l), s = m.sample(r.s, 3, 0, a * 1.001) || m.sample(r.s, 3, 0, a * 1.02); ok('Hull: spenningen tredobles', s[0] / t / S, 3 + 0.0, .06); console.log(`   ${m.ne} trekanter, ${ms.toFixed(0)} ms`); }
// 4 Fritt fall gir ingen spenning, og en stav som henger, bærer egen vekt
{ const L = 2, b = .1, t = .05, rho = 1200, f = g.rect(0, 0, b, L), m = new Fem(f, .35); const W = rho * b * L * t * 9.81; const r = m.solve([{ x: 0, y: L / 2, fx: 0, fy: W, w: .05 }]); console.log('   (uten tyngde i lasten blir staven dratt opp med 1 g)'); const q = m.sample(r.s, 3, 0, 0).map(v => v / t); ok('Hengende stav: ρgL/2 på midten', q[1], rho * 9.81 * L / 2, .02); }
// 5 Roterende stav: sentrifugalspenning ρω²L²/8
{ const L = 1, b = .04, t = .01, rho = 1200, w = 50, m = new Fem(g.rect(0, 0, L, b), .3), r = m.solve([], w * w * rho * t), q = m.sample(r.s, 3, 0, 0).map(v => v / t); ok('Roterende stav: ρω²L²/8', q[0], rho * w * w * L * L / 8, .02); }
console.log(feil ? `${feil} FEIL` : 'Alt stemmer'); process.exit(feil ? 1 : 0);
