// Tilfeldige former, kutt, bolter, lodd og brudd. Ingenting skal kræsje eller bli NaN. Kjør: node test/kaos.mjs [antall]
import { World } from '../src/world.js'; import * as G from '../src/geom.js'; import { MATERIALER } from '../src/materials.js';
let fro = 1; const R = () => ((fro = Math.imul(fro ^ (fro >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296, mel = (a, b) => a + (b - a) * R(), M = Object.keys(MATERIALER), N = +process.argv[2] || 60; let feil = 0, brudd = 0, verst = 0, redig = 0, flest = 0; const masseTap = [];
Math.random = R; let klokke = 0, kf = 1; const ekte = performance.now.bind(performance); performance.now = () => { kf = (kf * 48271) % 2147483647; return klokke += (kf % 1000) / 1000 * 3; }; // klokka hopper tilfeldig, men likt hver gang. Da kan en feil finnes igjen
for (let n = 0; n < N; n++) {
  kf = n * 31 + 1; fro = n * 7919 + 13; const B = [.2, 1.2, 12, 60][n % 4], w = new World({ bredde: B, t: B * .008, g: R() < .15 ? 0 : 9.81 }); let steg = 'start';
  try {
    w.add({ type: 'fast', flate: G.rect(0, -.03 * B, 1.4 * B, .06 * B) }); if (R() < .5) for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.rect(s * .25 * B, .05 * B, .03 * B, .1 * B) });
    for (let i = 0; i < 3 + R() * 5; i++) {
      const mat = M[Math.floor(R() * M.length)], x = mel(-.35, .35) * B, y = mel(.1, .5) * B, q = R(); let f; steg = 'tegn ' + i;
      if (q < .3) f = G.beam([x, y], [mel(-.4, .4) * B, mel(.1, .5) * B], mel(.004, .06) * B); else if (q < .7) { const p = [[x, y]]; let a = R() * 6; for (let k = 0; k < 4 + R() * 60; k++) { a += mel(-.7, .7); const l = p[p.length - 1]; p.push([l[0] + Math.cos(a) * .012 * B, l[1] + Math.sin(a) * .012 * B]); } f = G.stroke(p, mel(.006, .07) * B, w.tol); } else if (q < .85) f = G.circle(x, y, mel(.01, .1) * B); else f = G.rect(x, y, mel(.02, .4) * B, mel(.01, .2) * B, R() * 3);
      if (!f[0] || f[0].length < 3) f = f[0]; if (Array.isArray(f[0][0][0])) f = f[0]; const t = w.add({ type: 'del', flate: f, mat }); if (t && R() < .4) w.join({ type: R() < .5 ? 'bolt' : 'feste', x: t.x, y: t.y });
    }
    steg = 'last'; for (let i = 0; i < 3; i++) w.add({ type: R() < .5 ? 'lodd' : 'kule', x: mel(-.3, .3) * B, y: mel(.3, .7) * B, kg: w._refKg() * mel(.1, 4) }); if (R() < .4) w.add({ type: 'presse', x: mel(-.2, .2) * B, y: .6 * B }); if (R() < .3) w.add({ type: 'bil', x: -.4 * B, y: .02 * B, kg: w._refKg() }); if (R() < .5) w.join({ type: 'tau', a: [mel(-.3, .3) * B, mel(.1, .5) * B], b: [mel(-.3, .3) * B, .8 * B] });
    for (let i = 0; i < 240; i++) {
      steg = 'steg ' + i; const t0 = ekte(); w.step(1 / 60); const ms = ekte() - t0; if (ms > verst) verst = ms; for (const h of w.drain()) if (h.type === 'brudd') { brudd++; if (!h.sti.every(p => p.every(Number.isFinite)) || !Number.isFinite(h.grunn.sigma + h.grunn.M)) throw new Error('rar bruddmelding'); }
      if (i % 40 === 20) { const D = w.ting.filter(t => t.type === 'del'), d = D[Math.floor(R() * D.length)]; if (d) { steg = 'kutt ' + i; const f = w.verdensflate(d), k = R() < .5 ? G.circle(d.x + mel(-.03, .03) * B, d.y + mel(-.03, .03) * B, mel(.005, .04) * B) : G.beam([d.x - .3 * B, d.y + mel(-.2, .2) * B], [d.x + .3 * B, d.y + mel(-.2, .2) * B], .004 * B); w.edit(d, G.difference(f, [k], w.tol)); w.refresh(); redig++; } const g = w.ting.filter(t => t.dyn && t.type !== 'presse')[0]; if (g) { w.grab(g.x, g.y); w.pull(g.x + mel(-.3, .3) * B, g.y + mel(-.3, .3) * B); } } if (i % 40 === 35) w.release();
      flest = Math.max(flest, w.ting.length); for (const t of w.ting) if (![t.x, t.y, t.a].every(Number.isFinite) || (t.fem && !(Number.isFinite(t.s[0] + t.u[1] + t.bruk + t.vis.x + t.vis.a)))) throw new Error(`NaN i ${t.type} ${t.mat?.id}`);
    }
    steg = 'lagre'; const j = JSON.parse(JSON.stringify(w.save())), v = World.load(j); if (v.ting.length !== w.ting.length) throw new Error(`lagring mistet ting: ${w.ting.length} → ${v.ting.length}`); v.step(1 / 60);
  } catch (e) { feil++; console.log(`FEIL frø ${n} (${steg}): ${e.message.split('\n')[0]} ${(e.stack || '').split('\n')[1]?.trim()}`); }
}
console.log(`${N} verdener, ${brudd} brudd, ${redig} kutt, ${flest} ting på det meste, verste bilde ${verst.toFixed(0)} ms, ${feil} feil`); process.exit(feil ? 1 : 0);
