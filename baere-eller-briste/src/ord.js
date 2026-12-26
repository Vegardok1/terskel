// Tegn med ord: Claude får beskrive en ting med enkle former, og her blir de til stoff som tåler å bli sluppet.
// Alt som kommer inn, er data fra utsiden: tall kontrolleres, former ryddes, og det som ikke går opp, blir borte i det stille eller gir en setning
// Claude kan rette etter. Ingenting herfra blir til kode eller HTML.
import * as G from './geom.js';
import { MATERIALER, STOFFER } from './materials.js';
import { World } from './world.js';
import { Bygg } from './bygg.js';

export const ARK = [100, 70]; // Claude tegner på et ark med disse målene, og y peker opp
const MAKS = { deler: 24, former: 60, punkter: 160, ledd: 30 }, tall = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && Math.abs(v) < 400);

export const beskjed = (onske, mat, fra = null) => `Du tegner ting til et byggespill. Tegningen din blir til ekte materiale på et bord, sett rett fra siden, og så slippes den og tyngden tar tak i den. Svar bare med ett JSON-objekt, uten forklaring.

Arket er ${ARK[0]} bredt og ${ARK[1]} høyt. x går mot høyre, y peker opp, og bakken er y = 0. Tingen står på bakken og fyller det meste av arket.

{ "navn": "kort navn på norsk", "deler": [ { "former": [ … ], "hull": [ … ], "mat": "gran" } ], "ledd": [ { "type": "bolt", "x": 0, "y": 0 } ] }

En form er én av disse:
{ "mangekant": [[x, y], …] }  best til kropper og alt med myke linjer, 8–40 punkter rundt kanten
{ "strek": [[x, y], …], "tykk": 5 }  til bein, armer, haler og stolper, med runde ender
{ "boks": [x0, y0, x1, y1] }
{ "sirkel": [x, y, radius] }

Regler:
- Folk skal kjenne den igjen med en gang, bare på omrisset. Overdriv det som er typisk. Bruk gjerne 8–25 former.
- Former i samme del smelter sammen, og må overlappe hverandre godt. Ingenting tynnere enn 3.
- hull er former som skjæres ut, til øyne, vinduer og mønster. Minst 1,5 i radius, og minst 2 fra kanten.
- Den må stå støtt: flate føtter på bakken, og tyngden mellom dem.
- Skal noe kunne bevege seg (hjul, propell, arm, hode som nikker), lager du det som en egen del som ligger oppå den andre der det sitter en bolt, og legger et ledd i samme punkt. "bolt" kan svinge, "feste" kan ikke, og "motor" går rundt av seg selv med "fart" i radianer per sekund. Positiv fart er mot klokka, så en bil som skal kjøre mot høyre, har hjul med negativ fart, omtrent −4. Deler uten ledd ramler fra hverandre.
- mat er valgfritt. Lar du være, brukes ${MATERIALER[mat]?.navn.toLowerCase() || 'akryl'}. Du kan velge: ${STOFFER.join(', ')}.

Et lite eksempel, en leketraktor: {"navn":"Traktor","deler":[{"former":[{"mangekant":[[22,20],[82,20],[84,24],[84,38],[80,41],[54,42],[54,62],[52,65],[24,65],[22,62]]},{"strek":[[72,40],[72,54]],"tykk":4}],"hull":[{"boks":[29,45,47,58]}]},{"former":[{"sirkel":[32,18,18]}],"hull":[{"sirkel":[32,29,2.5]},{"sirkel":[32,7,2.5]},{"sirkel":[43,18,2.5]},{"sirkel":[21,18,2.5]}]},{"former":[{"sirkel":[74,11,11]}]}],"ledd":[{"type":"motor","x":32,"y":18,"fart":-3},{"type":"bolt","x":74,"y":11}]}

${fra ? `Dette tegnet du sist: ${fra}

Behold det som det er, bortsett fra det som skal endres, og svar med hele JSON-objektet. Endringen: «${onske}»` : `Tegn dette: «${onske}»`}`;

const enForm = q => {
  if (!q || typeof q !== 'object') return null; if (tall(q.boks, 4)) { const [a, b, c, d] = q.boks, [x0, x1, y0, y1] = [Math.min(a, c), Math.max(a, c), Math.min(b, d), Math.max(b, d)]; return x1 - x0 > .3 && y1 - y0 > .3 ? [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]] : null; }
  if (tall(q.sirkel, 3) && q.sirkel[2] > .3) return G.circle(...q.sirkel, 44); if (Array.isArray(q.mangekant) && q.mangekant.length > 2 && q.mangekant.length <= MAKS.punkter && q.mangekant.every(p => tall(p, 2))) { const r = G.ringArea(q.mangekant) < 0 ? [...q.mangekant].reverse() : q.mangekant.map(p => p), u = G.union([r], [[r]], .04).sort((a, b) => G.area(b) - G.area(a))[0]; return u || null; }
  if (Array.isArray(q.strek) && q.strek.length > 1 && q.strek.length <= MAKS.punkter && q.strek.every(p => tall(p, 2))) { const t = Math.min(40, Math.max(2.4, Number.isFinite(q.tykk) ? q.tykk : 4)); return G.stroke(q.strek, t, .05)[0] || null; } return null;
};
const smelt = L => { const F = L.map(enForm).filter(Boolean); return F.length ? G.union(F[0], F.slice(1), .04).filter(f => G.area(f) > 2) : []; };

// Gir { navn, deler: [{ flate, mat }], ledd } i meter med føttene på y = 0 og midten på x = 0, eller kaster en setning om hva som er galt
export function tolk(svar, bredde, mat = 'akryl', ark = null) {
  if (!svar || typeof svar !== 'object' || !Array.isArray(svar.deler) || !svar.deler.length) throw new Error('Feltet «deler» mangler.'); let deler = [];
  for (const d of svar.deler.slice(0, MAKS.deler)) { let F = smelt((Array.isArray(d?.former) ? d.former : [d]).slice(0, MAKS.former)); if (!F.length) continue; const H = Array.isArray(d.hull) ? d.hull.slice(0, 40).map(enForm).filter(Boolean) : []; if (H.length) F = F.flatMap(f => G.difference(f, H, .04)).filter(f => G.area(f) > 2); F.sort((a, b) => G.area(b) - G.area(a)); const m = MATERIALER[d.mat] ? d.mat : mat; F.forEach((flate, i) => { if (i && G.area(flate) < .004 * G.area(F[0])) return; deler.push({ flate, mat: m }); }); }
  if (!deler.length) throw new Error('Ingen av formene lar seg tegne.'); const ledd = (Array.isArray(svar.ledd) ? svar.ledd : []).slice(0, MAKS.ledd).filter(l => l && Number.isFinite(l.x) && Number.isFinite(l.y) && ['bolt', 'feste', 'motor'].includes(l.type));
  // En bolt trenger stoff i begge delene. Mangler den ene (hjulet stikker nedenfor karosseriet), får den nærmeste et øre som når fram.
  for (const l of ledd) { const p = [l.x, l.y], har = deler.filter(d => G.boltbar(d.flate, ...p, 4)); if (har.length !== 1) continue; let b = null, bd = 16; for (const d of deler) if (d !== har[0]) for (const r of d.flate) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), q = [a[0] + t * dx, a[1] + t * dy], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < bd) { bd = e; b = { d, q }; } }
    if (b) { const n = bd || 1, inn = [b.q[0] + (b.q[0] - p[0]) / n * 3, b.q[1] + (b.q[1] - p[1]) / n * 3], u = G.union(b.d.flate, [G.stroke([p, inn], 5.5, .05)[0]], .04); if (u.length === 1) b.d.flate = u[0]; } }
  // Deler som ligger oppå hverandre uten noe som binder dem, ville sprengt hverandre fra hverandre. De smelter sammen, eller den ene viker.
  const felles = (a, b) => ledd.some(l => G.boltbar(a.flate, l.x, l.y, 4) && G.boltbar(b.flate, l.x, l.y, 4)); for (let i = 0; i < deler.length; i++) for (let j = i + 1; j < deler.length; j++) { const a = deler[i], b = deler[j]; if (!a.flate || !b.flate || felles(a, b)) continue; const s = G.intersection(a.flate, [b.flate], .04).reduce((q, f) => q + G.area(f), 0); if (s < .3) continue; if (a.mat === b.mat) { const u = G.union(a.flate, [b.flate], .04); if (u.length === 1) { a.flate = u[0]; b.flate = null; } } else { const [stor, liten] = G.area(a.flate) > G.area(b.flate) ? [a, b] : [b, a], r = G.difference(stor.flate, [liten.flate], .04).sort((p, q) => G.area(q) - G.area(p))[0]; if (r) stor.flate = r; } }
  { const stor = Math.max(...deler.map(d => (d.flate ? G.area(d.flate) : 0))); deler = deler.filter(d => d.flate && (G.area(d.flate) > .02 * stor || ledd.some(l => G.boltbar(d.flate, l.x, l.y, 4)))); } /* en løs flis ved siden av er bare rusk */ const B = deler.map(d => G.bounds(d.flate)), b = [Math.min(...B.map(q => q[0])), Math.min(...B.map(q => q[1])), Math.max(...B.map(q => q[2])), Math.max(...B.map(q => q[3]))], w = b[2] - b[0], h = b[3] - b[1]; if (!(w > 4) || !(h > 2)) throw new Error('Tegningen er for liten. Bruk hele arket.');
  const k = ark ? ark.k : Math.min(.62 * bredde / w, .42 * bredde / h), mx = ark ? ARK[0] / 2 : (b[0] + b[2]) / 2, my = ark ? Math.min(0, b[1]) : b[1], X = x => (x - mx) * k, Y = y => (y - my) * k; /* med et ark fra tilArk() skal alt som ikke er endret, havne nøyaktig der det sto */ const sann = ledd.map(l => ({ type: l.type === 'feste' ? 'feste' : 'bolt', x: X(l.x), y: Y(l.y), ...(l.type === 'motor' && { fart: Math.max(-12, Math.min(12, Number.isFinite(l.fart) && l.fart ? l.fart : -3)) }) }));
  return { navn: String(svar.navn || '').replace(/[<>{}\[\]\\]/g, '').slice(0, 40), deler: deler.map(d => ({ flate: d.flate.map(r => r.map(p => [X(p[0]), Y(p[1])])), mat: d.mat })), ledd: sann.filter(l => deler.some(d => G.boltbar(d.flate, l.x / k + mx, l.y / k + my, 4))), b: k * w, h: k * h, ...(ark && { ark }) };
}

// Det du har tegnet selv, skrevet slik Claude ville tegnet det, så det kan endres med ord. Gir { svar, ark, ider, plass }, eller null når det er for mye eller ingenting
export function tilArk(w) {
  const T = w.ting.filter(t => t.type === 'del' && t.dyn && !t.laast && !t.mat.skjult && t.merke !== 'klokke'); if (!T.length || T.length > 16) return null; const inne = new Set(T), F = T.map(t => w.verdensflate(t)), B = F.map(f => G.bounds(f)), b = [Math.min(...B.map(q => q[0])), Math.min(...B.map(q => q[1])), Math.max(...B.map(q => q[2])), Math.max(...B.map(q => q[3]))], s = Math.min(.8 * ARK[0] / (b[2] - b[0]), .72 * ARK[1] / (b[3] - b[1])); if (!(s > 0) || !Number.isFinite(s)) return null; // litt luft rundt, så det er plass til en hatt
  const cx = (b[0] + b[2]) / 2, P = ([x, y]) => [+((x - cx) * s + ARK[0] / 2).toFixed(1), +((y - b[1]) * s).toFixed(1)], glatt = r => { let e = .12, q = r.map(P); for (let i = 0; i < 9; i++) { const n = tynn(q, e); if (n.length <= 48) return n; e *= 1.7; } return tynn(q, e).slice(0, 150); };
  const svar = { navn: 'det som står på bordet', deler: T.map((t, i) => ({ former: [{ mangekant: glatt(F[i][0]) }], ...(F[i].length > 1 && { hull: F[i].slice(1, 25).map(h => ({ mangekant: glatt(h) })) }), mat: t.mat.id })), ledd: w.ledd.filter(l => l.type !== 'tau' && !l.lite && inne.has(l.a) && inne.has(l.b)).slice(0, MAKS.ledd).map(l => { const [x, y] = P([l.x, l.y]); return { type: l.fart ? 'motor' : l.type, x, y, ...(l.fart && { fart: +l.fart.toFixed(1) }) }; }) };
  return { svar, ark: { k: 1 / s }, ider: T.map(t => t.id), plass: [cx, b[1]] };
}
// Færre punkter, men ingen lenger unna den ekte kanten enn e
function tynn(r, e) {
  const n = r.length; if (n < 5) return r; let a = 0, b = 0, d = -1; for (let i = 1; i < n; i++) { const q = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (q > d) { d = q; b = i; } } const ta = (i, j) => { const ut = []; let m = -1, k = -1; for (let q = i + 1; q < j; q++) { const v = G.segDist(...r[q % n], ...r[i % n], ...r[j % n]); if (v > m) { m = v; k = q; } } if (m > e) ut.push(...ta(i, k), ...ta(k, j)); else ut.push(r[i % n]); return ut; }; return [...ta(a, b), ...ta(b, n)];
}

// Settes ned på et tomt bord i to sekunder. Gir null når alt er i orden, ellers en setning om hva som gikk galt
export async function prov(T, { bredde = 1.2, g = 9.81, t = .01 } = {}) {
  const w = new World({ bredde, g, t, mat: T.deler[0].mat, utenpaa: T.utenpaa }); w.add({ type: 'fast', flate: G.rect(0, -.05 * bredde, 6 * bredde, .1 * bredde) }); const B = new Bygg(w), n = B.sett(T.deler, T.ledd, 0, bredde * 4e-4); if (n.length < T.deler.length) return 'Noen av delene ble for tynne eller for små.'; const v0 = n.map(q => q.a), y0 = n.map(q => q.y); let brudd = 0;
  for (let i = 0; i < 120; i++) { w.step(1 / 60); brudd += w.drain().filter(e => e.type === 'brudd').length; if (i % 12 === 11) await new Promise(r => setTimeout(r, 0)); } if (n.some(q => !Number.isFinite(q.x + q.y + q.a))) return 'Delene sprenger hverandre fra hverandre. Legg ledd der de ligger oppå hverandre.'; if (brudd) return bredde < 3 ? 'Den røk av sin egen vekt. Gjør de tynneste delene tykkere.' : null; // en giraff på femti meter skal få lov til å gå i knærne
 
  // Står motoren fast fordi delene tar i hverandre, som gondolene i et pariserhjul, får de gå utenpå hverandre
  const M = w.ledd.filter(l => l.fart && l.b); if (M.length && !T.utenpaa && M.some(l => Math.abs((l.a.a - l.b.a)) < .3 * Math.abs(l.fart) * 1.3)) { T.utenpaa = 1; return prov(T, { bredde, g, t }); }
  const los = n.filter((q, i) => n.length > 1 && !w.ledd.some(l => l.a === q || l.b === q) && y0[i] - q.y > .12 * T.h); if (los.length) return `${los.length === 1 ? 'En del falt' : `${los.length} deler falt`} av fordi ingenting holdt ${los.length === 1 ? 'den' : 'dem'}. Smelt formene sammen, eller legg til ledd.`; const stor = n.reduce((a, q, i) => (q.kg > n[a].kg ? i : a), 0); if (!T.ledd.some(l => l.fart) && Math.abs(n[stor].a - v0[stor]) > .6) return 'Den veltet. Gi den bredere føtter, eller flytt tyngden inn over dem.'; return null;
}
