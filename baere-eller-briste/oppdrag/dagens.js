// Dagens oppdrag: samme for alle samme dag, og alltid mulig å klare.
// Generatoren tegner først en løsning, regner ut hvor mye den bærer, og velger så lasten. Derfor følger det alltid med en løsning.
// test/oppdrag.mjs kjører et langt utvalg dager.
import * as G from '../src/geom.js';
import { MATERIALER } from '../src/materials.js';
import { boks, mange, planke, samle, uten } from './form.js';

const TYPER = ['bru', 'kloss', 'krok', 'hylle', 'mast'];
// Hvor store ting er i hvert materiale: bredden på bildet i meter, og tykkelsen på plata som andel av den
const SKALA = { akryl: [1, 2.6, .012], glass: [.8, 1.8, .014], pla: [.4, .9, .02], gran: [.8, 3, .02], pepperkake: [.3, .5, .04], betong: [5, 9, .045], is: [2.5, 5, .15], staal: [1.5, 6, .012] };
const VALG = { bru: ['akryl', 'gran', 'pepperkake', 'is', 'pla', 'staal', 'betong'], kloss: ['akryl', 'gran', 'betong', 'is', 'staal', 'glass'], krok: ['pla', 'akryl', 'staal', 'gran'], hylle: ['gran', 'akryl', 'staal', 'pla'], mast: ['gran', 'staal', 'akryl'] };
// Andel av styrken løsningen skal bruke, funnet ved å kjøre hundrevis av dager
const BRUK = { bru: .5, kloss: .5, krok: .5, hylle: .55, mast: .28 };
// Noen dager bestemmer seg selv: pepperkake på julaften, flaggstang på 17. mai
const MERKEDAG = { '12-24': ['bru', 'pepperkake'], '05-17': ['mast', 'gran'] };

export function dagens(dato) {
  const tekst = String(dato).slice(0, 40), d = /^\d{4}-\d{2}-\d{2}$/.test(tekst) ? Date.parse(tekst + 'T00:00:00Z') : NaN, dag = Number.isFinite(d) ? Math.floor(d / 864e5) : fro(tekst) % 1e5, r = tilfeldig(fro('bære eller briste ' + tekst));
  const [type, mat] = MERKEDAG[tekst.slice(5)] || (ty => [ty, VALG[ty][Math.floor(r() * VALG[ty].length)]])(TYPER[(dag * 2 + Math.floor(dag / 5)) % 5]), [b0, b1, tk] = SKALA[mat], B = pent(b0 + (b1 - b0) * r()), t = pent(B * tk);
  const o = LAG[type]({ r, mat, m: MATERIALER[mat], B, t, side: r() < .5 ? -1 : 1, navn: mat === 'pla' ? '3D-print' : MATERIALER[mat].navn, nv: mat === 'pla' ? '3D-print' : MATERIALER[mat].navn.toLowerCase() });
  return { id: 'dagens-' + tekst.replace(/[^\w-]/g, '').slice(0, 20), kapittel: 'Dagens', ...o };
}

// ---------- byggeklosser. Alle mål er andeler av bredden B, og ganges opp til slutt ----------
const S = (f, B) => G.scale(f, B).map(r => r.map(p => p.map(v => +v.toPrecision(5)))), speil = f => f.map(r => r.map(([x, y]) => [-x, y]).reverse()), snu = (f, side) => (side < 0 ? speil(f) : f);
const fast = flate => ({ type: 'fast', flate }), del = flate => ({ type: 'del', flate }), masse = (f, t, m) => G.area(f) * t * m.rho;
const styrke = m => Math.min(m.fy || 1e99, m.ft, m.fc) * ({ is: .45, glass: .6 }[m.id] || 1); // is og glass er skjøre, så der er vi forsiktige
const LODD = .046, HODE = .047; // halv høyde på loddet, og halv bredde på det det står på

// Et tak med strekkbånd: to skråstag fra opplagerne (−g, g) opp til loddet i x0, og et bånd nederst
const tak = (g, H, x0, b, c, ut) => samle(boks(-g - ut, 0, g + ut, c), planke(b, [-g - ut * .4, b * .4], [x0 - HODE * .55, H - b * .55]), planke(b, [g + ut * .4, b * .4], [x0 + HODE * .55, H - b * .55]), boks(x0 - HODE, H - b * .9, x0 + HODE, H));
// Hvor mye kraft et slikt tak bærer, i newton: båndet dras, stagene kan knekke
function takLast(g, H, x0, b, c, m, B, t, u) {
  const a = g + x0, d = g - x0, h = H - b * .5 - c * .5, R = Math.max(a, d) / (2 * g), T = a * d / (2 * g * h), ls = Math.hypot(Math.max(a, d) - HODE * .5, h), N = R * Math.hypot(a, h) / h;
  return Math.min(u * .42 * styrke(m) * c * B * t / T, u * .3 * m.fc * b * B * t / N, .6 * Math.PI ** 2 * m.E * t * (b * B) ** 3 / 12 / (ls * B) ** 2 / N);
}

const LAG = {
  bru({ r, mat, m, B, t, navn, nv }) {
    const g = .17 + .07 * r(), H = .085 + .05 * r(), x0 = g * (.7 * r() - .35), sterk = m.ft / m.fc <= .31, b = .02, c = sterk ? .026 : .017, ut = .03, f = S(tak(g, H, x0, b, c, ut), B), kg = nett(Math.min(takLast(g, H, x0, b, c, m, B, t, BRUK.bru) / 9.81, masse(f, t, m) * 1200)), M = masse(f, t, m), rom = .5, s = v => +(v * B).toPrecision(5);
    return { navn: `Bru i ${nv}`, tekst: `Gapet er ${lengde(2 * g * B)}, og loddet veier ${vekt(kg)}${som(kg)}. Du har ${nv}, og ikke for mye av det.`,
      hint: ['Loddet står ikke midt på i dag, så brua trenger ikke være lik på begge sider.', 'Bruk høyden. To skråstag og et bånd under er lett og sterkt.'].slice(Math.abs(x0) < .03 ? 1 : 0), laer: sterk ? `${navn} tåler lite strekk, så det er båndet på undersiden som må være tykkest.` : 'Skråstagene trykkes og båndet under dras, og ingen av dem trenger å bøye seg.',
      scene: scene(B, t, mat, [fast(S(boks(-rom, -.2, -g, 0), B)), fast(S(boks(g, -.2, rom, 0), B)), fast(S(boks(-rom, -.26, rom, -.2), B)), lodd(x0 * B, H * B, kg, B)]),
      mat: [mat], maksKg: rund(M * 2.6), verktoy: BYGG, sone: [s(-g - .12), 0, s(g + .12), s(H)], start: null, mal: [{ type: 'hold', merke: 'lodd', sek: 3 }], stjerner: [rund(M * 1.55), rund(M * 1.1)], losning: { ting: [del(f)], ledd: [] } };
  },
  kloss({ r, mat, m, B, t, nv }) {
    const g = .16 + .07 * r(), H = .16 + .07 * r(), x0 = g * (1.1 * r() - .55), sterk = m.ft / m.fc <= .31, b = .026, c = sterk ? .032 : .02, ut = .035, f = S(tak(g, H, x0, b, c, ut), B), kloss = S(boks(-g - .05, 0, g + .05, H), B), M = masse(f, t, m), K = masse(kloss, t, m), kg = nett(Math.min(takLast(g, H, x0, b, c, m, B, t, BRUK.kloss) / 9.81, M * 1200)), under = rund(Math.max(K * .5, M * 1.5));
    return { navn: `Klossen i ${nv}`, tekst: `Klossen veier ${vekt(K)} og bærer et lodd på ${vekt(kg)}${som(kg)}. Få den under ${vekt(under)} uten at den ryker.`,
      hint: ['Slipp loddet og se hvor det er svart. Der kan du skjære.', 'Kraften går i to skrå veier ned til støttene, og undersiden holder dem sammen.'], laer: 'Det som lyser, bærer, og det som er svart, blir bare båret.',
      scene: scene(B, t, mat, [fast(S(boks(-g - .09, -.16, -g, 0), B)), fast(S(boks(g, -.16, g + .09, 0), B)), fast(S(boks(-.5, -.22, .5, -.16), B)), lodd(x0 * B, H * B, kg, B)]),
      mat: [mat], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(kloss)], ledd: [] }, mal: [{ type: 'hold', merke: 'lodd', sek: 3 }, { type: 'under', kg: under }], stjerner: [rund(M * 1.3), rund(M * 1.08)], losning: { ting: [del(f)], ledd: [] } };
  },
  krok({ r, mat, m, B, t, side, nv }) {
    const R = .05 + .025 * r(), rygg = R * .68, hals = Math.max(.018, R * .3), topp = R * 2.4 + .1 + .08 * r(), bolt = topp - .05, f = S(snu(krok(R * 1.045, rygg, R * .17, hals, bolt + .028), side), B), M = masse(f, t, m), kg = nett(Math.min(BRUK.krok * styrke(m) * t * (rygg * B) ** 2 / (9.4 * R * 1.045 * B) / 9.81, M * 900)), s = v => +(v * B).toPrecision(5);
    const rorX = side > 0 ? [R + .02, R + .13] : [-R - .13, -R - .02], b0 = [{ type: 'bolt', x: 0, y: s(bolt) }];
    return { navn: `Krok i ${nv}`, tekst: `Kula veier ${vekt(kg)}${som(kg)}${som(kg) && ','} og skal henge fra bolten. Røret er i veien på ${side > 0 ? 'høyre' : 'venstre'} side.`,
      hint: [`Gå rundt på ${side > 0 ? 'venstre' : 'høyre'} side og inn under kula.`, 'Den ryker på innsiden av ryggen, så gjør den tykk akkurat der.'], laer: 'Jo lenger kroken må gå utenom lasten, jo mer blir ryggen bøyd.',
      scene: scene(B, t, mat, [fast(S(boks(-.5, topp, .5, topp + .07), B)), fast(S(boks(rorX[0], R * .5, rorX[1], topp), B)), { type: 'lodd', form: 'kule', x: 0, y: 0, kg, str: s(R), merke: 'kule' }]),
      mat: [mat], maksKg: rund(M * 2.2), verktoy: [...BYGG, 'bolt'], sone: [-.36, -.24, .36, topp].map(s), start: { ting: [del(S(boks(-hals, bolt - .06, hals, bolt + .028), B))], ledd: b0 }, mal: [{ type: 'hold', merke: 'kule', sek: 4 }], stjerner: [rund(M * 1.4), rund(M * 1.08)], losning: { ting: [del(f)], ledd: b0 } };
  },
  hylle({ r, mat, m, B, t, side, nv }) {
    const L = .34 + .16 * r(), h = .24 + .1 * r(), x = L - .055, a = .032, b = .038, c = .034, v = p => snu(p, side), X = q => side * q, y1 = -.045, y0 = y1 - h; // veggen er i x = −0,3, hylla går L ut
    const V = -.3, f = S(v(samle(boks(V, -a, V + L, 0), boks(V + .05 - b / 2, y0 - .032, V + .05 + b / 2, 0), planke(c, [V + .05, y0], [V + x - .01, -a * .55]))), B), kloss = S(v(boks(V, y0 - .05, V + L, 0)), B), M = masse(f, t, m), K = masse(kloss, t, m), s = q => +(q * B).toPrecision(5);
    const kg = nett(Math.min(BRUK.hylle * .19 * styrke(m) * a * B * t * h / (x - .05), .25 * Math.PI ** 2 * m.E * t * (c * B) ** 3 / 12 / ((x * x + h * h) * B * B) * h / Math.hypot(x, h)) / 9.81), last = Math.min(kg, nett(M * 1200)), under = rund(Math.max(K * .45, M * 1.45)), bolter = [y1, y0].map(y => ({ type: 'bolt', x: s(X(V + .05)), y: s(y) }));
    return { navn: `Hylle i ${nv}`, tekst: `Klossen er boltet i veggen og bærer ${vekt(last)}${som(last)}. Skjær den ned fra ${vekt(K)} til under ${vekt(under)}.`,
      hint: ['Hjørnet nederst og lengst fra veggen bærer ingenting.', 'Tre staver holder: en øverst, en langs veggen og en på skrå.'], laer: 'Den øverste bolten holder igjen og den nederste støtter, og jo lenger det er mellom dem, jo lettere får de det.',
      scene: scene(B, t, mat, [fast(S(v(boks(-.5, y0 - .13, V, .12)), B)), lodd(X(V + x) * B, 0, last, B)]),
      mat: [mat], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(kloss)], ledd: bolter }, mal: [{ type: 'hold', merke: 'lodd', sek: 3 }, { type: 'under', kg: under }], stjerner: [rund(M * 1.25), rund(M * 1.08)], losning: { ting: [del(f)], ledd: bolter } };
  },
  mast({ r, mat, m, B, t, side, nv }) {
    const H = .42 + .2 * r(), W = .13 + .08 * r(), b = .022, T = .034, f = S(samle(boks(-T, H - .08, T, H), planke(b, [-W, .004], [-T * .45, H - .025]), planke(b, [W, .004], [T * .45, H - .025])), B), M = masse(f, t, m), l = Math.hypot(W, H), s = q => +(q * B).toPrecision(5);
    const F = Math.min(BRUK.mast * .3 * styrke(m) * b * B * t * 2 * W / l, .3 * 2 * Math.PI ** 2 * m.E * t * (b * B) ** 3 / 12 / (l * B) ** 2 * 2 * W / l, M * 9.81 * 900), N = nett(F), bolter = [-1, 1].map(q => ({ type: 'bolt', x: s(q * (W - .003)), y: s(.014) }));
    return { navn: `Mast i ${nv}`, tekst: `Vinden dytter med ${kraft(N)} mot toppen, ${lengde((H - .03) * B)} over bakken. Den kommer fra ${side > 0 ? 'venstre' : 'høyre'}.`,
      hint: ['Den må boltes i bakken, ellers blåser den over ende.', 'To bein som skrever slipper å bøye seg: det ene dras, det andre trykkes.'], laer: 'Dobbelt så bredt mellom beina gir halvparten så mye kraft i hvert av dem.',
      scene: scene(B, t, mat, [fast(S(boks(-.5, -.08, .5, 0), B)), { type: 'presse', x: s(-side * (T + .03)), y: s(H - .035), bredde: s(.035), rate: N / 2.5, maks: N, retning: [side, 0], merke: 'vind' }]),
      mat: [mat], maksKg: rund(M * 2.6), verktoy: [...BYGG, 'bolt', 'feste'], sone: [-.32, 0, .32, H].map(s), start: null, mal: [{ type: 'last', merke: 'vind', N }, { type: 'hel' }], stjerner: [rund(M * 1.5), rund(M * 1.1)], losning: { ting: [del(f)], ledd: bolter } };
  },
};
const BYGG = ['strek', 'frihand', 'boks', 'sirkel', 'kutt'], SKJAER = ['kutt', 'sirkel', 'boks', 'frihand'];
const scene = (bredde, t, mat, ting) => ({ bredde, g: 9.81, t, mat, ting, ledd: [] }), lodd = (x, y, kg, B) => ({ type: 'lodd', x: +x.toPrecision(5), y: +y.toPrecision(5), kg, str: +(LODD * B).toPrecision(4), merke: 'lodd' });
function krok(r, rygg, spiss, hals, topp) { // innsiden følger kula, ryggen er tykkest
  const ut = [], inn = []; for (let i = 0; i <= 28; i++) { const s = i / 28, a = Math.PI * (.6 + 1.12 * s), b = i < 3 ? rygg * .8 : rygg * Math.sin(Math.PI * Math.min(1, .28 + s * .6)) ** 1.2 + spiss * s; inn.push([r * Math.cos(a), r * Math.sin(a)]); ut.push([(r + b) * Math.cos(a), (r + b) * Math.sin(a)]); }
  return samle([[...ut, ...inn.reverse()]], boks(-hals, r * 2.35, hals, topp), mange([-hals, r * 2.6], [-r * 1.23, r * 1.1], [-r * .34, r * .96], [-r * .1, r * 1.37], [hals, r * 2.05], [hals, r * 2.6]));
}

// ---------- tall og ord ----------
function fro(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function tilfeldig(a) { return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rund = v => +v.toPrecision(2), pent = v => +v.toPrecision(2), komma = (v, d) => String(+v.toFixed(d)).replace('.', ',');
const nett = v => { const e = 10 ** Math.floor(Math.log10(v)), q = v / e; return +(e * [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8].filter(n => n <= q * 1.0001).pop()).toPrecision(3); }; // rundt av nedover, så løsningen fortsatt holder
const vekt = k => (k < 1 ? `${Math.round(k * 1000)} gram` : k < 1000 ? `${komma(k, k < 10 ? 1 : 0)} kilo` : `${komma(k / 1000, 1)} tonn`), lengde = m => (m < 1 ? `${Math.round(m * 100)} cm` : `${komma(m, 1)} m`), kraft = F => (F < 1000 ? `${Math.round(F)} N` : `${komma(F / 1000, 1)} kN`);
const LIKT = [[1, 'en liter melk'], [4.5, 'en katt'], [7, 'en bowlingkule'], [12, 'ei full bøtte vann'], [25, 'en sekk sement'], [75, 'en voksen person'], [200, 'en løve'], [600, 'ei ku'], [1500, 'en personbil'], [4000, 'en elefant'], [12000, 'en buss'], [30000, 'en lastet tømmerbil']];
const som = k => { const l = LIKT.find(([v]) => k / v < 1.25 && v / k < 1.25); return l ? `, omtrent som ${l[1]}` : ''; };
