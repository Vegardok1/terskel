// Scenene appen selv har med: åpningsbildet, den tomme benken i fire størrelser, og prøvebenken med ferdige forsøk.
import { krasj } from './mann.js';
import { magnetkg } from './magnet.js';
import { FARGER } from './ballong.js';
import { kjedereaksjon } from './kjede.js';
import { World } from './world.js';
import * as G from './geom.js';
import { stabel } from './stable.js';
import { Heng } from './heng.js';
import { kurve, STASJON } from './bane.js';
import { EKSEMPEL } from './banedata.js';
import { skrift, monster } from './lag.js';
import { strandbeist, pumpejekk, katapult, tacoma, virvelgata, vindtunnel, isfjell, vasaskip, pepperskip, skottene, klumsete } from './maskiner.js';

export const STORRELSER = [
  { id: 'lomme', navn: 'Lommestørrelse', maal: '20 cm', bredde: .2, t: .004, mat: 'akryl', kg: [.5, 1, 2, 5, 10, 20] },
  { id: 'bord', navn: 'Bord', maal: '1,2 m', bredde: 1.2, t: .01, mat: 'akryl', kg: [1, 2, 5, 10, 20, 50] },
  { id: 'hus', navn: 'Hus', maal: '12 m', bredde: 12, t: .15, mat: 'gran', kg: [100, 200, 500, 1000, 2000, 5000] },
  { id: 'bro', navn: 'Bru', maal: '60 m', bredde: 60, t: .6, mat: 'staal', kg: [1000, 5000, 10000, 20000, 40000, 100000] },
];
export const TYNGDE = [{ id: 'jord', navn: 'Jorda', g: 9.81 }, { id: 'mars', navn: 'Mars', g: 3.71 }, { id: 'maane', navn: 'Månen', g: 1.62 }, { id: 'ingen', navn: 'Ingen', g: 0 }];
export const storrelseFor = b => STORRELSER.reduce((a, s) => (Math.abs(Math.log(s.bredde / b)) < Math.abs(Math.log(a.bredde / b)) ? s : a));
export const TYKKELSER = { lomme: [.002, .004, .008, .02], bord: [.003, .005, .01, .02, .05], hus: [.05, .1, .15, .3], bro: [.2, .4, .6, 1.2] };

const gulv = (w, y = 0) => { const B = w.bredde; const t = w.add({ type: 'fast', flate: [[[-B * 1.6, y - B * .06], [B * 1.6, y - B * .06], [B * 1.6, y], [-B * 1.6, y]]] }); t.laast = 1; return t; };
export function tomBenk({ bredde = 1.2, t = .01, g = 9.81, mat = 'akryl' } = {}) { const w = new World({ bredde, t, g, mat }); gulv(w); return w; }

// En strek med ulik bredde underveis, til krokformen
function baand(p, br) { const v = [], h = []; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], q = br(i / (p.length - 1), i) / 2; v.push([p[i][0] + n[0] * q, p[i][1] + n[1] * q]); h.push([p[i][0] - n[0] * q, p[i][1] - n[1] * q]); } return [[...h, ...v.reverse()]]; }
// Skaft rett ned, en myk skulder og så en bøye rundt (x, y) med radius R. b er bredden der den er tykkest.
function krokform(x, y, R, b, skaft) {
  const p = [], h = y + R * 1.62, topp = h + skaft, a0 = .72; for (let i = 0; i < 10; i++) p.push([x, topp - skaft * i / 10]);
  const e = [x + R * Math.cos(a0), y + R * Math.sin(a0)], c1 = [x, h - R * .42], c2 = [e[0] - R * .42 * Math.sin(a0), e[1] + R * .42 * Math.cos(a0)]; for (let i = 0; i < 14; i++) { const t = i / 14, u = 1 - t; p.push([0, 1].map(k => u * u * u * [x, h][k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * e[k])); }
  for (let i = 0; i <= 44; i++) { const a = a0 - i / 44 * 4.02; p.push([x + R * Math.cos(a), y + R * Math.sin(a)]); }
  const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = S[S.length - 1], myk = (t, a, c) => { const u = Math.max(0, Math.min(1, (t - a) / (c - a))); return u * u * (3 - 2 * u); }, br = i => { const t = S[i] / L; return b * (.7 + .3 * myk(t, .12, .42) - .52 * myk(t, .62, 1)); };
  const f = baand(p, (_, i) => br(i)), tupp = p[p.length - 1]; return G.union(f, [G.circle(x, topp, b * .6, 40), G.circle(tupp[0], tupp[1], br(p.length - 1) / 2 * .995, 24)], b * .006)[0];
}

// Åpningen: en krok med et lodd som gynger
export function aapning() {
  const w = new World({ bredde: .8, t: .01, mat: 'akryl' }), R = .1, y = .29, k = w.add({ type: 'del', flate: krokform(0, y, R, .05, .07), mat: 'akryl' }); w.join({ type: 'bolt', x: 0, y: y + R * 1.62 + .07 });
  const l = w.add({ type: 'lodd', x: 0, y: .002, kg: 100, str: .05 }); w.join({ type: 'tau', a: [0, y - R - .006], b: [0, .002 + .094] }); l.pb.setLinearVelocity({ x: .24 * w.S, y: 0 }); k.merke = 'krok'; l.merke = 'lodd'; w.handkraft *= 2.2; /* den skal ryke samme hvor på kroken du tar tak */ return w;
}
export const AAPNINGSRAMME = [-.17, 0, .17, .555];

// «Bjelleklang» (James Pierpont, 1857) for sprettball og glasstaver. Plassene er funnet ved å la kula sprette og sette neste stav der den er når
// neste tone skal komme. Lengden på hver stav gir tonen (tone.js), og boltene sitter der staven likevel står stille. Akryl gir et klakk i pausene.
// [x, y, helling, lengde, tone]. test/tone.mjs sjekker at kula treffer alle i riktig rekkefølge.
export const BJELLER = [[-1.206, -0.2632, -0.21, 0.1972, 'E6'], [-1.0009, -0.254, -0.06, 0.1972, 'E6'], [-0.7828, -0.4102, 0.03, 0.1972, 'E6'], [-0.6186, -0.3606, -0.06, 0.18, ''], [-0.4088, -0.5132, 0, 0.1972, 'E6'], [-0.2088, -0.4901, 0, 0.1972, 'E6'], [-0.011, -0.6016, 0, 0.1972, 'E6'], [0.1963, -0.6386, 0, 0.18, ''], [0.3886, -0.684, -0.03, 0.1972, 'E6'], [0.605, -0.7549, 0.03, 0.1806, 'G6'], [0.787, -0.7842, -0.03, 0.2215, 'C6'], [0.9973, -0.8675, 0, 0.209, 'D6'], [1.2146, -0.9284, 0.03, 0.1972, 'E6']];
export function klokkespill() {
  const w = new World({ bredde: 2.4, t: .01, mat: 'glass', bolt: .5 }), y0 = 1.3; gulv(w); for (const [x, y, a, l, n] of BJELLER) { const c = Math.cos(a), s = Math.sin(a), h = l / 2, q = l * .2758; w.add({ type: 'del', mat: n ? 'glass' : 'akryl', flate: G.beam([x - c * h, y + y0 - s * h], [x + c * h, y + y0 + s * h], .0095) }); for (const k of [-1, 1]) w.join({ type: 'bolt', x: x + k * c * q, y: y + y0 + k * s * q }); }
  w.add({ type: 'kule', x: -1.2, y: y0, kg: .06, str: .024, sprett: .8 }); return w;
}

// Et ord som bru: bokstavene i ett stykke mellom to klosser, med et lodd midt oppå
export function ordbru(ord, FONT, kg = 20) {
  const w = tomBenk({}), gap = .62; for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.rect(s * (gap / 2 + .06), .07, .12, .14) }).laast = 1;
  let f = FONT ? skrift(ord, 1, FONT, { sammen: true }) : []; if (!f.length) f = [G.rect(.5, .5, 5, 1)[0]].map(r => [r]); const b = f.map(G.bounds).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]), s = Math.min(.8 / (b[2] - b[0]), .3 / (b[3] - b[1])), x0 = -(b[0] + b[2]) / 2 * s; if ((b[2] - b[0]) * s < gap + .05) return ordbred(w, f, b, gap, kg); f = f.map(q => G.translate(G.scale(q, s), x0, .1402 - b[1] * s));
  return ordlast(w, f, kg);
}
// Korte ord blir ikke brede nok i vanlig høyde. Da strekkes de til de rekker over
function ordbred(w, f, b, gap, kg) { const sx = (gap + .1) / (b[2] - b[0]), sy = Math.min(sx, .3 / (b[3] - b[1])); return ordlast(w, f.map(q => q.map(r => r.map(p => [(p[0] - (b[0] + b[2]) / 2) * sx, .1402 + (p[1] - b[1]) * sy]))), kg); }
function ordlast(w, f, kg) { for (const q of f) { const t = w.add({ type: 'del', flate: q, mat: 'akryl' }); if (t) t.merke = 'ordet'; } const r = w.bredde * .05; let topp = .1402; for (let i = -8; i <= 8; i++) for (let y = .5; y > topp; y -= .001) if (w.pick(i / 8 * r, y, 'del')) { topp = y; break; } w.add({ type: 'lodd', x: 0, y: topp + .0015, kg, str: r }); return w; }

// En kasse full av skiver, og en presse som klemmer. Slik så de først kraftkjedene, i gjennomsiktig plast og polarisert lys
function kraftkjeder() {
  const w = tomBenk({}), b = .31; for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.rect(s * (b + .025), .25, .05, .5) }).laast = 1; for (const f of stabel('kuler', -b + .002, .002, b - .002, .43, .036)) w.add({ type: 'del', flate: f, mat: 'akryl' });
  w.add({ type: 'presse', x: 0, y: .5, bredde: 2 * b - .008, rate: 3200, maks: 19000 }); return w;
}
// Hver brikke er en fjerdedel høyere enn den forrige. Den minste velter den største likevel
function domino() {
  const w = tomBenk({}); let h = .026, x = -.47; const D = []; while (x + h < .66) { D.push([x, h]); x += h * .62; h *= 1.2; } D.forEach(([x, h], i) => { const f = G.rect(x, h / 2 + 2e-4, h * .17, h); w.add({ type: 'del', flate: i ? f : G.rotate(f, -.3, x + h * .085, 2e-4), mat: 'gran' }); }); // den første står på hell
  return w;
}
function rivekule() {
  const w = tomBenk({}); for (const f of stabel('mur', .12, 0, .5, .46, .046)) w.add({ type: 'del', flate: f, mat: 'gran' }); const p = [-.06, .98], L = .72, v = -1.05; w.add({ type: 'fast', flate: [[[-.42, 1], [.0, 1], [.0, 1.03], [-.42, 1.03]]] }).laast = 1; w.add({ type: 'fast', flate: G.rect(p[0], .985, .05, .03) }).laast = 1;
  const K = w.add({ type: 'kule', x: p[0] + L * Math.sin(v), y: p[1] - L * Math.cos(v), kg: 60, str: .055 }); w.join({ type: 'tau', a: [p[0], .985], b: [K.x, K.y], B: K, lengde: L }); return w;
}
// Tre stålstenger i en skrustikke, og en rund ambolt å bøye dem rundt
function smie() {
  const w = tomBenk({}); w.mat = 'staal'; w.vist = 1 / 18; /* ekte bøy, uten overdrivelse */ w.utenpaa = 1; /* stengene ligger ved siden av hverandre */ const kloss = [[-.44, .1], [-.26, .1], [-.26, .62], [-.44, .62]]; w.add({ type: 'fast', flate: [kloss] }).laast = 1; w.add({ type: 'fast', flate: G.circle(.02, .24, .06, 72) }).laast = 1; w.add({ type: 'fast', flate: G.union([[[-.05, 0], [.09, 0], [.055, .06], [.045, .2], [-.005, .2], [-.015, .06]]], [G.circle(.02, .24, .03, 40)], 1e-4)[0] }).laast = 1;
  for (const [y, h] of [[.5445, .004], [.43, .007], [.306, .011]]) { w.add({ type: 'del', flate: G.rect(.01, y, .72, h), mat: 'staal' }); for (const x of [-.33, -.285]) w.join({ type: 'bolt', x, y }); } return w;
}
// Tre klosser med magneter som ikke liker hverandre. Skinnene holder dem fra å snu seg, resten gjør feltet
function svev() {
  const w = new World({ bredde: 1, t: .01, mat: 'akryl' }), r = .03, kg = magnetkg(r, .01); w.add({ type: 'fast', flate: G.rect(0, -.05, 1, .1) }); for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.rect(s * .1, .28, .018, .56), mu: 0 });
  [.034, .150, .276].forEach((y, i) => { const d = w.add({ type: 'del', flate: G.rect(0, y, .178, .066), mat: 'akryl' }), m = w.add({ type: 'kule', mag: 1, x: 0, y, a: i % 2 ? -Math.PI / 2 : Math.PI / 2, str: r, kg }); w.join({ type: 'feste', x: 0, y, ting: [m, d] }); }); w.add({ type: 'lodd', x: 0, y: .312, kg: .3, str: .032 }); return w;
}
// Et lite trehus i en snor. Kutt snora, så drar det
function tilVaers() {
  const w = new World({ bredde: 1.2, t: .01, mat: 'gran' }), b = .1, h = .135, s = (...p) => G.stroke(p, .0044, 1e-4)[0]; w.add({ type: 'fast', flate: G.rect(0, -.05, 1.2, .1) });
  const D = [s([-b, .0022], [b, .0022]), s([-b, .001], [-b, h]), s([b, .001], [b, h]), s([-b - .002, h], [b + .002, h]), s([-b - .024, h - .012], [0, h + .072], [b + .024, h - .012]), s([.024, .002], [.024, .078], [.066, .078], [.066, .002]), s([-.07, .05], [-.02, .05], [-.02, .1], [-.07, .1], [-.07, .05], [-.07, .1]), s([-b, .075], [-.07, .075])], H = w.add({ type: 'del', flate: G.union(D[0], D.slice(1), 1e-5)[0], mat: 'gran' });
  w.join({ type: 'tau', a: [-.085, -.002], b: [-.085, .003], A: w.ting[0], B: H, lengde: .24 }); [[-.17, .5, .14], [.1, .46, .12], [.27, .66, .145], [-.05, .77, .15], [.2, .95, .13]].forEach(([x, y, r], i) => { const q = w.add({ type: 'kule', loft: 1, x, y, str: r, kg: .01, farge: FARGER[i] }); w.join({ type: 'tau', a: [0, h + .07], b: [x, y - r * .98], A: H, B: q }); }); return w;
}
// Et samlebånd: to hjul med motor, en rem av klar gummi og noen klosser som får skyss
function samleband() {
  const w = new World({ bredde: 1.2, t: .012, mat: 'gran' }), R = .062, br = .0095, y = .3, x = .26, r = R + br / 2 + .0006, P = [], m = 9, k = 18; w.add({ type: 'fast', flate: G.rect(0, -.05, 1.2, .1) }); w.add({ type: 'fast', flate: G.rect(.52, .13, .16, .26) });
  for (const s of [-1, 1]) { const h = w.add({ type: 'del', flate: G.circle(s * x, y, R, 60), mat: 'gran' }); w.join({ type: 'bolt', x: s * x, y, fart: -2.6, ting: [h] }); }
  for (let i = 0; i < k; i++) P.push([-x + 2 * x * i / k, y + r]); for (let i = 0; i < m; i++) { const a = Math.PI / 2 - Math.PI * i / m; P.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } for (let i = 0; i < k; i++) P.push([x - 2 * x * i / k, y - r]); for (let i = 0; i < m; i++) { const a = -Math.PI / 2 - Math.PI * i / m; P.push([-x + r * Math.cos(a), y + r * Math.sin(a)]); }
  const B = P.map((p, i) => { const t = w.add({ type: 'del', flate: G.bit(p, P[(i + 1) % P.length], br), mat: 'gummi' }); t.uknuselig = 1; return t; }); P.forEach((p, i) => w.join({ type: 'bolt', lite: 1, x: p[0], y: p[1], ting: [B[(i + P.length - 1) % P.length], B[i]] }));
  [['akryl', G.rect(-.24, y + r + br / 2 + .0262, .05, .05)], ['pla', G.rect(-.14, y + r + br / 2 + .0202, .06, .038)], ['akryl', G.circle(-.05, y + r + br / 2 + .0232, .022)]].forEach(([mat, f]) => w.add({ type: 'del', flate: f, mat })); return w;
}
// En drage av isopor med lang hale. Vinden løfter den, snora holder igjen, og halen passer på at den ikke tipper rundt
function drage() {
  const w = new World({ bredde: 2.4, t: .01, mat: 'isopor' }), v = -.245, C = .42, R = (x, y) => [-.2 + x * Math.cos(v) - y * Math.sin(v), .75 + x * Math.sin(v) + y * Math.cos(v)]; w.add({ type: 'fast', flate: G.rect(0, -.05, 2.4, .1) });
  const rygg = Array.from({ length: 11 }, (_, i) => { const x = -C / 2 + C * i / 10; return R(x, .03 * (1 - (2 * x / C) ** 2)); }), K = R(-.04, -.14), s = (p, b) => G.stroke(p, b, 1e-4)[0], d = w.add({ type: 'del', flate: G.union(s(rygg, .016), [s([R(-C * .36, .008), K], .011), s([R(C * .16, .02), K], .011)], 1e-5)[0], mat: 'isopor' }); w.join({ type: 'tau', a: [-.95, 0], b: K, A: w.ting[0], B: d, lengde: 1 });
  let f = d, p = R(C / 2, 0); for (let i = 0; i < 22; i++) { const q = [p[0] + .05, p[1] - .004], h = w.add({ type: 'del', flate: G.bit(p, q, .0085), mat: 'isopor' }); w.join({ type: 'bolt', lite: 1, x: p[0], y: p[1], ting: [f, h] }); f = h; p = q; } w.vind = { stoff: 'luft', fart: 5 }; return w;
}
export const FORSOK = [
  { id: 'bane', bane: true, navn: 'Berg-og-dal-banen', tekst: 'Tegn en bane i én strek, og kjør den. Fargen på skinna er kraften i setet.', ramme: [-50, -2, 50, 40], lag: () => { const w = new World({ bredde: 100, t: 1, mat: 'staal' }), K = kurve([...STASJON, ...EKSEMPEL], 1.2); w.add({ type: 'fast', flate: G.rect(0, -1.5, 100, 3) }); w.add({ type: 'del', flate: G.stroke(K.x.map((x, i) => [x, K.y[i]]), 1.5, .05)[0], mat: 'staal' }); return w; } },
  { id: 'krasj', navn: 'Krasjtesten', tekst: 'Sprellemannen ruller rett i veggen, og måleren i brystet sier hvor hardt det var. Bygg en støtfanger foran på bilen, og prøv igjen.', ramme: [-1.3, -.08, 1.3, 1.06], lag: () => krasj(World) },
  { id: 'kjede', navn: 'Kjedereaksjonen', tekst: 'Ei kule setter i gang en hel rekke ting etter hverandre. Lag din egen: velter du fem ting eller flere på rad, teller appen dem.', ramme: [-1.22, -.04, 1.24, 1.27], kamera: true, lag: () => kjedereaksjon() },
  { id: 'svev', navn: 'Svev', tekst: 'Tre klosser med hver sin magnet, og ingen av dem rører hverandre. Dytt den øverste ned og slipp, eller sett et tyngre lodd på.', ramme: [-.34, -.02, .34, .56], lag: () => svev() },
  { id: 'ballong', navn: 'Til værs', tekst: 'Et trehus på 27 gram i en snor. Kutt snora med saga, så flyr det. Stikk hull på én og én ballong for å lande.', ramme: [-.6, -.02, .6, 1.36], lag: () => tilVaers() },
  { id: 'band', navn: 'Samlebåndet', tekst: 'Remmen er klar gummi, og fargene viser hvor hardt den dras. Lag din egen med Bånd: tegn helt rundt to hjul og gi dem motor.', ramme: [-.5, -.02, .62, .62], lag: () => samleband() },
  { id: 'drage', navn: 'Dragen', tekst: 'Isopor, ei snor og en lang hale i fem meter i sekundet. Kutt halen med saga, og se hva den er til.', ramme: [-1.12, -.03, 1.12, 1.35], lag: () => drage() },
  { id: 'heng', heng: true, navn: 'Heng den, snu den', tekst: 'Heng en kjetting fra taket og se den i speilet. Der blir den en perfekt bue. Gaudí tegnet slik.', ramme: [-4.2, -.3, 4.2, 5.3], lag: () => { const h = new Heng(); h.heng(.5, 1000); return h.bygg(); } },
  { id: 'navn', navn: 'Navnet ditt som bru', tekst: 'Skriv et ord i feltet. Bokstavene blir til stoff, og loddet står midt oppå. Hvor mye tåler navnet ditt?', ramme: [-.46, -.02, .46, .6], ord: true, lag: F => ordbru('NAVN', F) },
  { id: 'rive', navn: 'Rivningskula', tekst: 'Seksti kilo i et tau, og en mur som bare står der. Bygg en bedre mur med Stable.', ramme: [-.78, -.02, .82, 1.06], lag: () => rivekule() },
  { id: 'smie', navn: 'Smia', tekst: 'Stål ryker ikke, det bøyer seg og blir sånn. Ta tak ytterst i en stang og dra den rundt ambolten.', ramme: [-.46, -.02, .52, .72], lag: () => smie() },
  { id: 'kraftkjeder', navn: 'Kraftkjedene', tekst: 'Kraften går ikke jevnt nedover i en haug. Den tar noen få veier, som lyn, og skivene ved siden av merker nesten ingenting.', ramme: [-.42, -.02, .42, .72], lag: () => kraftkjeder() },
  { id: 'domino', navn: 'Domino', tekst: 'Hver brikke er en femtedel høyere enn den før. Den minste veier noen gram, og velter den største likevel.', ramme: [-.66, -.02, .72, .42], lag: () => domino() },
  { id: 'beist', navn: 'Strandbeistet', tekst: 'Elleve lengder, funnet av Theo Jansen, og så går det av seg selv. Se beina lyse når de bærer. Pennen tegner skrittet.', ramme: [-.42, -.02, .62, .56], folg: 'kropp', lag: () => strandbeist() },
  { id: 'avl', navn: 'Den som lærte å gå', tekst: 'Ti litt forskjellige utgaver løper om kapp. Den beste får ti nye barn, og så om igjen.', ramme: [-.6, 0, .9, .7], avl: true, lag: () => klumsete() },
  { id: 'isfjell', navn: 'Isfjellet', tekst: 'Ni tideler ligger under vann. Slipp det, så ruller det rundt til det finner roen. Tegn gjerne ditt eget.', ramme: [-27, 3, 27, 46], lag: () => isfjell() },
  { id: 'skott', navn: 'Skottene', tekst: 'To like skrog med samme flenge i siden. Det ene er delt i fire tette rom, og bare ett av dem går rundt.', ramme: [-.6, 0, .6, .74], lag: () => skottene() },
  { id: 'pepperskip', navn: 'Pepperkakeskipet', tekst: 'Last i begge ender og en bølgetopp under midten. Slik har ekte skip knekt i to.', ramme: [-.6, 0, .6, .78], lag: () => pepperskip() },
  { id: 'vasa', navn: 'Vasa', tekst: 'Krigsskipet som sank på jomfruturen i 1628. Et vindkast på 8 m/s er nok.', ramme: [-17, 3, 17, 36], lag: () => vasaskip() },
  { id: 'tacoma', navn: 'Brua som danset', tekst: 'Et snitt av Tacoma Narrows-brua i 25 m/s. Vent et halvt minutt. Ingen har fortalt den at den skal vri seg, vinden gjør det alene.', ramme: [-17.5, 2, 17.5, 21.5], lag: () => tacoma() },
  { id: 'virvel', navn: 'Virvelgata', tekst: 'Vannet slipper virvler over og under i tur og orden. Når takten passer til fjærene, begynner kula å hoppe.', ramme: [-.58, .02, .6, .82], lag: () => virvelgata() },
  { id: 'vinge', navn: 'Vingen', tekst: 'Se strømmen følge oversiden. Bytt ut vingen med noe du tegner selv.', ramme: [-.58, .02, .6, .86], lag: () => vindtunnel() },
  { id: 'pumpe', navn: 'Pumpejekken', tekst: 'Et lite tannhjul driver et stort. Se kraften gå fra tann til tann, gjennom staget og ut i bjelken.', ramme: [-.42, -.02, .6, .56], lag: () => pumpejekk() },
  { id: 'katapult', navn: 'Katapulten', tekst: 'Ei strukket fjær og en arm. Flytt fjæra, bytt kula, og se hvor langt den går.', ramme: [-1.72, -.12, 1.7, 1.5], lag: () => katapult() },
  { id: 'bein', navn: 'Som et bein', tekst: 'Mønsteret inni er tettest der det trengs mest, slik det er i lårbeinet ditt. Slipp, og se hvilke vegger som jobber.', ramme: [-.5, -.02, .5, .46], lag: () => { const w = tomBenk({}), h = .13, y = .16 + h / 2 + 2e-4, f = G.rect(0, y, .82, h); for (const q of [-1, 1]) w.add({ type: 'fast', flate: G.rect(q * .36, .08, .07, .16) }).laast = 1; const H = monster(f, { type: 'bein', rute: .036, stoff: .32, tol: 3e-4, last: (x, z) => Math.min(1, .12 + 1.05 * Math.max(0, 1 - Math.abs(x) / .36) * Math.abs(z - y) / (h / 2) + .35 * Math.exp(-(((Math.abs(x) - .36) / .07) ** 2)) + .5 * Math.exp(-((x / .06) ** 2))) }); w.add({ type: 'del', flate: [f[0], ...H.map(q => [...q[0]].reverse())], mat: 'akryl' }); w.add({ type: 'lodd', x: 0, y: y + h / 2 + .001, kg: 60 }); return w; } },
  { id: 'bjeller', navn: 'Bjelleklang', tekst: 'En sprettball og glasstaver. Lengden på staven bestemmer tonen. Trykk Slipp, med lyd på.', ramme: [-1.34, .12, 1.38, 1.46], lag: klokkespill },
  { id: 'natur', navn: 'Naturens bru', tekst: 'Vi begynner med en kloss og tar bort alt som ikke bærer. Se hva som blir igjen.', ramme: [-.52, -.02, .52, .56], slank: true, lag: () => { const w = tomBenk({}); for (const q of [-1, 1]) w.add({ type: 'fast', flate: G.rect(q * .4, .05, .07, .1) }).laast = 1; w.add({ type: 'del', flate: G.rect(0, .2151, .87, .23), mat: 'akryl' }); w.add({ type: 'lodd', x: 0, y: .3303, kg: 500 }); return w; } },
  { id: 'gren', navn: 'Naturens hylle', tekst: 'To bolter i veggen og en last ytterst. Er det en gren, et bein eller en vinge?', ramme: [-.5, -.02, .45, .62], slank: true, lag: () => { const w = tomBenk({}); w.add({ type: 'fast', flate: G.rect(-.43, .33, .1, .62) }).laast = 1; w.add({ type: 'del', flate: G.rect(-.05, .3, .66, .36), mat: 'pla' }); for (const y of [.17, .44]) w.join({ type: 'bolt', x: -.345, y }); w.add({ type: 'lodd', x: .235, y: .4801, kg: 60 }); return w; } },
  { id: 'krok', navn: 'Krok', tekst: 'Dra i loddet. Der kroken krummer mest på innsiden, ryker den.', lag: () => { const w = aapning(); return w; }, ramme: AAPNINGSRAMME },
  { id: 'skive', navn: 'Skive i presse', tekst: 'Klem på en skive, og den sprekker på langs. Slik prøves betong i strekk.', ramme: [-.1, -.02, .1, .17], lag: () => { const w = tomBenk({ bredde: .4 }); w.add({ type: 'del', flate: G.circle(0, .0502, .05, 72), mat: 'betong' }); w.add({ type: 'presse', x: 0, y: .106, bredde: .03, rate: 800, maks: 12000 }); return w; } },
  { id: 'bjelke', navn: 'Bjelke', tekst: 'Strekk under, trykk over, og nesten ingenting i midten. Dra et snitt og se.', ramme: [-.45, -.02, .45, .3], lag: () => { const w = tomBenk(); for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.union(G.rect(s * .3, .04, .05, .08), [G.circle(s * .3, .08, .025, 40)], 1e-4)[0] }).laast = 1; w.add({ type: 'del', flate: G.rect(0, .1305, .74, .05), mat: 'akryl' }); w.add({ type: 'presse', x: 0, y: .162, bredde: .03, rate: 330, maks: 6000 }); return w; } },
  { id: 'hull', navn: 'Hull i plate', tekst: 'Kreftene må rundt hullet. På kanten blir spenningen omtrent tre ganger så stor.', ramme: [-.13, 0, .13, .42], lag: () => { const w = new World({ bredde: .5, t: .005, mat: 'akryl' }), f = G.union(G.rect(0, .26, .07, .24), [G.rect(0, .372, .12, .036), G.rect(0, .15, .12, .036)], 1e-5)[0]; w.add({ type: 'del', flate: G.difference(f, [G.circle(0, .26, .014, 48)], 1e-5)[0], mat: 'akryl' }); for (const x of [-.045, 0, .045]) w.join({ type: 'bolt', x, y: .374 }); w.add({ type: 'lodd', x: 0, y: .005, kg: 380, str: .042 }); w.join({ type: 'tau', a: [0, .146], b: [0, .083] }); return w; } },
  { id: 'bue', navn: 'Romansk bue', tekst: 'Løse steiner uten lim. Så lenge alt bare trykker, står den.', ramme: [-1.5, -.1, 1.5, 1.9], lag: () => {
    const w = tomBenk({ bredde: 3.6, t: .3, mat: 'betong' }), r = .85, R = 1.17, n = 11, y0 = .5; for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.rect(s * (r + R) / 2, y0 / 2, (R - r) * 1.35, y0) }).laast = 1;
    const d = Math.PI / n, stein = [[]], m = 5; for (let i = 0; i <= m; i++) { const a = Math.PI / 2 - d / 2 + d * i / m; stein[0].push([R * Math.cos(a), R * Math.sin(a)]); } for (let i = m; i >= 0; i--) { const a = Math.PI / 2 - d / 2 + d * i / m; stein[0].push([r * Math.cos(a), r * Math.sin(a)]); }
    const c = G.centroid(stein), lok = G.translate(stein, -c[0], -c[1]); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + d * (i + .5), q = Math.hypot(...c); w.add({ type: 'del', lokal: 1, flate: lok, x: -q * Math.sin(a), y: y0 + .001 + q * Math.cos(a), a, mat: 'betong' }); } w.add({ type: 'lodd', x: 0, y: y0 + R + .004, kg: 250, str: .13 }); return w; } },
  { id: 'elv', navn: 'Lastens vei', tekst: 'Hver dråpe er like mye last. De forsvinner aldri på veien, så støtten med flest dråper bærer mest. Kantene oppe og nede er tørre, for der går det bare strekk og trykk på langs. Dra i loddet: Klarer du å dele elva likt?', elv: true, ramme: [-1.42, -.32, 1.42, .72], lag: () => {
    const w = new World({ bredde: 3, t: .02, mat: 'akryl' }), y0 = .06, y1 = .44, n = 6, d = 2.4 / n, N = i => -1.2 + i * d, B = [G.beam([-1.22, y0], [1.22, y0], .05), G.beam([N(.5), y1], [N(n - .5), y1], .05)]; for (let i = 0; i < n; i++) B.push(G.beam([N(i), y0], [N(i + .5), y1], .032), G.beam([N(i + .5), y1], [N(i + 1), y0], .032)); const plan = B.map(b => (Array.isArray(b[0][0][0]) ? b[0] : b));
    for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.union(G.rect(s * 1.2, -.14, .16, .22), [G.circle(s * 1.2, -.005, .04, 40)], 1e-4)[0] }).laast = 1; const bru = w.add({ type: 'del', flate: G.union(plan[0], plan.slice(1), 1e-4)[0], mat: 'akryl' }); w.join({ type: 'bolt', x: -1.2, y: y0, ting: [bru, w.ting.find(t => t.type === 'fast' && t.x < 0)] }); /* boltet i A og fri til å rulle i B, så den blir liggende når du drar i loddet */ w.add({ type: 'lodd', x: -.6, y: y1 + .026, kg: 150, str: .11 }); return w; } },
  { id: 'bilbru', navn: 'Bil over bru', tekst: 'Se hvordan skjærkraft og moment flytter seg når bilen kjører over.', ramme: [-12.9, -3.2, 11, 3.4], diagram: true, lag: () => {
    const w = new World({ bredde: 30, t: .25, mat: 'staal' }); for (const s of [-1, 1]) { const f = [[[-15, -3], [-6, -3], [-6, -.7], [-7, -.7], [-7, 0], [-15, 0]]].map(r => (s < 0 ? r : r.map(p => [-p[0], p[1]]).reverse())); w.add({ type: 'fast', flate: f }).laast = 1; } w.add({ type: 'del', flate: G.rect(0, -.351, 13.9, .7), mat: 'staal' }); w.add({ type: 'bil', x: -10.5, y: 0, kg: 40000, fart: 2.2, str: 3.6 }); return w; } },
  { id: 'haug', navn: 'Haug av skiver', tekst: 'Trykket går ikke jevnt nedover. Det finner veier, som lyn gjennom haugen.', ramme: [-.17, -.02, .17, .32], lag: () => {
    const w = tomBenk({ bredde: .5, t: .01 }); for (const s of [-1, 1]) w.add({ type: 'fast', flate: G.rect(s * .131, .11, .02, .22) }).laast = 1; const r = [.0195, .0165]; let y = r[0] + .001; for (let i = 0; i < 5; i++) { const n = i % 2 ? 5 : 6; for (let j = 0; j < n; j++) w.add({ type: 'del', flate: G.circle((j - (n - 1) / 2) * .04, y, r[(i * 3 + j * 2) % 5 < 2 ? 1 : 0], 26), mat: 'akryl' }); y += .0355; }
    w.add({ type: 'presse', x: 0, y: y + .012, bredde: .232, rate: 1400, maks: 16000 }); return w; } },
  { id: 'fagverk', navn: 'Fagverk', tekst: 'Rette staver med bolter. Hver stav blir enten dratt i eller klemt sammen.', ramme: [-.5, -.02, .5, .45], visning: 'strekk', lag: () => {
    const w = tomBenk({ t: .006 }), y = .16, h = .2, s = .22; for (const q of [-1, 1]) w.add({ type: 'fast', flate: G.rect(q * s * 1.5, .068, .07, .136) }).laast = 1;
    const N = [[-1.5 * s, y], [-.5 * s, y], [.5 * s, y], [1.5 * s, y], [-s, y + h], [0, y + h], [s, y + h]], S = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [0, 4], [4, 1], [1, 5], [5, 2], [2, 6], [6, 3]], T = S.map(([a, b]) => w.add({ type: 'del', mat: 'akryl', flate: G.stroke([N[a], N[b]], .026, 2e-4)[0] }));
    N.forEach((p, i) => { const m = S.map((q, k) => (q.includes(i) ? T[k] : null)).filter(Boolean); for (let k = 1; k < m.length; k++) w.join({ type: 'bolt', x: p[0], y: p[1], ting: [m[k], m[0]] }); });
    const l = w.add({ type: 'lodd', x: .5 * s, y: .02, kg: 160 }); w.join({ type: 'tau', a: [.5 * s, y], b: [.5 * s, l.y + l.str * .8] }); return w; } },
];
