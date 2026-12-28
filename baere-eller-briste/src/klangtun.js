// Klangtunet i Dalen: løser du et av oppdragene som handler om tone, blir løsningen din til et helt instrument.
// Planken din fra Marimbaen skjæres ut i ti størrelser, og hver størrelse har sin egen tone. Lager du en form halvparten så stor, klinger den en oktav høyere.
import * as G from './geom.js';
import { klang, slag, hzFor } from './tone.js';
import { klokkeform } from './kjede.js';
import { World } from './world.js';

export const iTunet = o => !!INSTR[o.id];
// toner: midi, fra lavt til høyt, i D-dur som musikken i dalen. b: hvor bred tomta er
export const INSTR = {
  ringpaa: { navn: 'Klokkespillet', slag: 'klokke', toner: [62, 66, 69, 71, 74, 78], b: 5.2, din: 'Klokkene henger her fordi du fikk klokka i «Ring på» til å ringe. De er like i formen, men den største er to og en halv gang så stor som den minste, og klinger så mye dypere.', laant: 'Seks klokker med samme form. Den største er to og en halv gang så stor som den minste, og klinger så mye dypere.', spill: 'Dra over klokkene, eller bruk 1 til 6.' },
  marimbaen: { navn: 'Marimbaen', slag: 'planke', toner: [62, 64, 66, 67, 69, 71, 73, 74, 76, 78], b: 4.4, din: 'Planken din, skåret ut i ti størrelser. Er en form halvparten så stor, svinger den dobbelt så fort, og tonen er en oktav høyere.', laant: 'Én planke, skåret ut i ti størrelser. Er en form halvparten så stor, svinger den dobbelt så fort, og tonen er en oktav høyere.', spill: 'Dra over plankene, eller bruk 1 til 0.' },
  stemden: { navn: 'Glasspillet', slag: 'glass', toner: [69, 71, 73, 74, 76, 78, 79, 81, 83, 86], b: 5, din: 'Glasstaven du stemte, skåret ut i ti størrelser. Den lengste er A4, tonen et orkester stemmer etter.', laant: 'Én glasstav, skåret ut i ti størrelser. Den lengste er A4, tonen et orkester stemmer etter.', spill: 'Dra over stavene, eller bruk 1 til 0.' },
};
const KLOKKE = 1046.5; // Hz når klokka er 11 cm bred (den samme som i «Ring på»)
export const KLOKKETONER = [[1, .62, 1], [2, 1, .72], [2.4, .3, .5], [3, .2, .36], [4, .3, .28], [5, .08, .16], [6, .07, .12]]; // ei støpt klokke: undertonen, slagtonen, liten ters, kvint, oktav. Den er hul og rund, så dette er hentet fra klokkestøping, ikke regnet i ett plan
const ramme = f => { const b = G.bounds(f); return { x0: b[0], y0: b[1], x1: b[2], y1: b[3], b: b[2] - b[0], h: b[3] - b[1] }; };

// Grunntonen til en form i dette stoffet, uten å stå fast noe sted
const minne = new Map();
export function grunntone(flate, mat, t) { const id = `${mat}|${t}|${JSON.stringify(flate)}`; if (!minne.has(id)) { const w = new World({ bredde: .7, t, mat }), d = w.add({ type: 'del', flate, mat }); minne.set(id, d ? klang(w, d, 3)?.hz[0] || 0 : 0); } return minne.get(id); }
// Hvor det er stoff i formen loddrett over x: [nederst, øverst]
const stoff = (f, x) => { const b = ramme(f), n = 120; let lo = null, hi = null; for (let i = 0; i <= n; i++) { const y = b.y0 + b.h * i / n; if (G.inside(f, x, y)) { lo ??= y; hi = y; } } return lo === null ? null : [lo, hi]; };

// Setter sammen instrumentet. o er oppdraget, egne er det du løste det med
export function tun(o, egne) {
  const I = INSTR[o.id], din = L => L?.ting?.find(t => t.type === 'del' && t.flate && t.merke === 'stav')?.flate, ting = [], ledd = [], mur = [], fast = (x0, y0, x1, y1) => mur.push({ type: 'fast', flate: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]] }); let B = 1, mat = 'staal', t = .02;
  if (I.slag === 'klokke') {
    const S = I.toner.map(m => KLOKKE / hzFor(m - 12)), b = S.map(s => .11 * s), luft = .05, W = b.reduce((s, v) => s + v + luft, luft), y = 1.62; let x = -W / 2 + luft; B = W + .24;
    I.toner.forEach((m, i) => { const s = S[i], cx = x + b[i] / 2, y0 = y - .03 - .092 * s; ting.push({ type: 'del', flate: klokkeform(cx, y0, s), mat: 'staal', uknuselig: 1, merke: 'stav', tone: m }); ledd.push({ type: 'bolt', x: cx, y: y0 + .078 * s }); x += b[i] + luft; });
    fast(-W / 2 - .07, 0, -W / 2, y + .09); fast(W / 2, 0, W / 2 + .07, y + .09); fast(-W / 2 - .12, y, W / 2 + .12, y + .055);
  } else {
    const glass = I.slag === 'glass'; mat = glass ? 'glass' : 'gran'; t = o.scene.t; let f = din(egne) || din(o.losning), f0 = grunntone(f, mat, t); if (!(f0 > 60)) { f = din(o.losning); f0 = grunntone(f, mat, t); } const r = ramme(f); f = G.translate(f, -(r.x0 + r.x1) / 2, -(r.y0 + r.y1) / 2);
    const K = I.toner.map(m => f0 / hzFor(m));
    if (glass) {
      const luft = .03, b = K.map(k => r.h * k), W = b.reduce((s, v) => s + v + luft, luft), y = K[0] * r.b + .12; let x = -W / 2 + luft; B = Math.max(W, .5) + .16;
      I.toner.forEach((m, i) => { const k = K[i], cx = x + b[i] / 2, topp = y - .05, g = G.translate(G.rotate(G.scale(f, k), Math.PI / 2, 0, 0), cx, topp - r.b * k / 2); ting.push({ type: 'del', flate: g, mat, merke: 'stav', tone: m }); ledd.push({ type: 'tau', a: [cx, topp - .012 * k * 2], b: [cx, y + .008] }); x += b[i] + luft; });
      fast(-W / 2 - .05, 0, -W / 2, y + .05); fast(W / 2, 0, W / 2 + .05, y + .05); fast(-W / 2 - .08, y, W / 2 + .08, y + .03);
    } else {
      const luft = .032, fx = r.b * .33, feste = (g, cx, s, over) => { for (const d of [1, .9, .8, .7, .5]) { const x = cx + s * d, q = stoff(g, x); if (q && q[1] - q[0] > 1e-3) return [x, over ? q[1] - (q[1] - q[0]) * .25 : q[0] + (q[1] - q[0]) * .25]; } return null; }; const H = K.reduce((s, k) => s + k * r.h + luft, .06), W = r.b * K[0] + .05; B = W + .16; let y = .06, forrige = null; const par = [];
      I.toner.forEach((m, i) => { const k = K[i], g = G.translate(G.scale(f, k), 0, y + r.h * k / 2), P = [-1, 1].map(s => [feste(g, 0, s * fx * k, true), feste(g, 0, s * fx * k, false)]); ting.push({ type: 'del', flate: g, mat, merke: 'stav', tone: m }); par.push(P); if (forrige) for (const j of [0, 1]) if (forrige[j][0] && P[j][1]) ledd.push({ type: 'tau', a: forrige[j][0], b: P[j][1] }); forrige = P; y += r.h * k + luft; });
      for (const j of [0, 1]) ledd.push({ type: 'tau', a: forrige[j][0], b: [forrige[j][0][0], H + .012] }); fast(-W / 2 - .05, 0, -W / 2, H + .05); fast(W / 2, 0, W / 2 + .05, H + .05); fast(-W / 2 - .08, H, W / 2 + .08, H + .032);
    }
  }
  const b = [...mur, ...ting].map(q => G.bounds(q.flate)).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]), m = .03 * (b[2] - b[0]), a = [b[0] - m, b[1] - m, b[2] + m, b[3] + 2 * m], s = Math.min(I.b / (a[2] - a[0]), 5.4 / (a[3] - a[1]));
  return { o: { id: o.id, navn: I.navn, scene: { bredde: B, g: o.scene.g, t, mat, ting: mur, ledd: [] }, losning: { ting, ledd }, mal: [{ type: 'hold', merke: 'stav' }] }, a, s, w: (a[2] - a[0]) * s, hoy: (a[3] - a[1]) * s };
}

// Delene som kan spille, med tonen de er skåret til. Formen er lik i alle størrelser, så alle svingningene følger med: halvparten så stor, dobbelt så fort
export function tunstaver(w, id, deltoner) {
  const I = INSTR[id], L = w.ting.filter(t => t.merke === 'stav' && t.fem).sort((a, b) => b.areal - a.areal); return L.map((t, i) => {
    const m = I.toner[i], f = hzFor(m); let k; try { k = klang(w, t, 5); } catch { return null; } if (!k?.hz.length) return null; const R = t.flate[0]; let best = null; for (const p of R) { const a = slag(t, k, ...p), v = Math.abs(a[0]); if (!best || v > best.v + 1e-6) best = { v, p, a }; }
    if (I.slag === 'klokke') { const D = KLOKKETONER.map(([r, a, T]) => [r === 2.4 && [2, 7, 9].includes(m % 12) ? 2.5 : r, a, T]); /* de fleste klokker har liten ters. D og A er støpt med stor, for ellers gnisser de mot D-dur. Slike har vært støpt siden 1985 */ return { t, k: { ...k, hz: D.map(q => q[0] * f / 2), tau: D.map(q => 3.2 * q[2]) }, p: best.p, m0: m, stemt: m, klokke: 1, del: D.map(([r, a, T]) => [r / 2, a, 4.4 * T]), slag: D.map(q => q[1]) }; }
    const h = f / k.hz[0], K = { ...k, hz: k.hz.map(v => v * h) }; return { t, k: K, p: best.p, m0: m, stemt: m, del: deltoner(K.hz, best.a, t.mat.id), slag: best.a };
  }).filter(Boolean);
}
