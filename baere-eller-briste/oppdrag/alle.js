// Oppdragene. Hvert har én ny idé. Alt er i meter, kilo og newton, y peker opp.
// losning er kjørt i test/oppdrag.mjs. Den erstatter start når det finnes en.
import { tannhjul, inngrep } from '../src/lag.js';
import { egg, rect, stroke, translate } from '../src/geom.js';
import { klokkeform } from '../src/kjede.js';
import { krasjscene } from '../src/mann.js';
import { dekke, dekkfjaerer, skrog, vasaskrog, VASA } from '../src/maskiner.js';
import { magnetkg } from '../src/magnet.js';
import { boks, mange, skive, strek, planke, samle, uten, passe, hull } from './form.js';

const fast = flate => ({ type: 'fast', flate }), del = (flate, o) => ({ type: 'del', flate, ...o }), bolt = (x, y) => ({ type: 'bolt', x, y }), feste = (x, y) => ({ type: 'feste', x, y }), tau = (a, b) => ({ type: 'tau', a, b });
const lodd = (x, y, kg, str) => ({ type: 'lodd', x, y, kg, str, merke: 'lodd' }), hold = (sek, merke = 'lodd') => ({ type: 'hold', merke, sek });
const speil = p => p.map(([x, y]) => [-x, y]).reverse();
const BYGG = ['strek', 'frihand', 'boks', 'sirkel', 'kutt'], SKJAER = ['kutt', 'sirkel', 'boks', 'frihand'];

// ---------- former som brukes flere steder under ----------
const hylleKloss = boks(-.3, -.25, .24, .15);
const glassbjelke = mange([-.2, -.02], [-.12, -.02], [-.12, -.09], [.12, -.09], [.12, -.02], [.2, -.02], [.2, .07], [-.2, .07]);
const plate = boks(-.27, -.06, .27, .81), sprekk = mange([-.3, .372], [-.09, .3748], [-.09, .3752], [-.3, .378]);
const plateTau = [tau([-.18, .72], [-.18, .945]), tau([.18, .72], [.18, .945]), tau([0, .03], [0, -.42])];
const kake = boks(-.1, 0, .1, .03);
const R = { x0: -.2, x1: .2, s: .03, h: .38 }; // ramma i «Firkanten»: s er hvor mye den heller
const ben = (x, b = .04) => planke(b, [x - R.s * .05, .02 - R.h * .05], [x + R.s * 1.05, .02 + R.h * 1.05]);
const rammedeler = [del(boks(-.24, 0, .24, .04)), del(boks(-.24 + R.s, R.h, .24 + R.s, R.h + .04)), del(ben(R.x0)), del(ben(R.x1))];
const rammebolter = [bolt(R.x0, .02), bolt(R.x1, .02), bolt(R.x1 + R.s, R.h + .02), bolt(R.x0 + R.s, R.h + .02)];
const klippeV = mange([-4, -2.4], [-1.7, -2.4], [-1.7, -1.1], [-2, -1.1], [-2, 0], [-4, 0]), klippeH = [speil(klippeV[0])], bueSone = [-2.6, -1.1, 2.6, .3];
const elvV = mange([-11, -5], [-4, -5], [-4, -2.4], [-5, -2.4], [-5, 0], [-11, 0]), elvH = mange([11, -5], [11, 0], [5.6, 0], [5, -.08], [5, -2.4], [4, -2.4], [4, -5]), isblokk = boks(-4.94, -2.4, 4.94, -.04);
// Vippa i «Ring på»: en planke med bolt nær bakken, og en kloss på enden under klokka
const VIPPE = (() => { const px = -.03, py = .075, L = .44, b = .016, s = .03, v = -Math.asin((py - b * .55) / L), P = (a, c = 0) => [px + a * Math.cos(v) - c * Math.sin(v), py + a * Math.sin(v) + c * Math.cos(v)]; return { ting: [del(planke(b, P(-L), P(L))), del(rect(...P(L - s / 2 - .005, b / 2 + s / 2 + .0005), s, s, v))], ledd: [bolt(px, py)] }; })();
// Beltene i «Krasjtesten»: fra brystet og hodet til toppen av stolryggen
const KRASJTAU = (() => { const T = krasjscene().ting, m = q => T.find(t => t.merke === q), v = m('vogn').flate[0].reduce((a, p) => (p[1] > a[1] ? p : a), [0, -9]), f = [v[0] + .012, v[1] - .024]; return ['mann', 'mann-hode'].map(q => tau([m(q).x, m(q).y], f)); })();
// Dominoen i «Ett ledd mangler»: sju brikker, hver litt større enn den før
const KJEDE = (() => { const b = []; let x = .2, h = .1, s = 0; while (x < .6) { b.push(del(boks(x - h * .08, .5202, x + h * .08, .5202 + h), { mat: 'gran', navn: 'Brikka' })); s = x + h * .08 + .034; x += h * .56; h *= 1.05; } return { brikker: b, x: s }; })();
// Den raskeste veien i «Ett ledd mangler»: bratt først, og så flatere
const LEDDET = stroke(Array.from({ length: 17 }, (_, i) => [-.505 + .645 * i / 16, .66 - .125 * (i / 16) ** .7 - .02 * Math.sin(Math.PI * i / 16)]), .012, 5e-4)[0];
// En krok rundt kula: tykk i ryggen, tynn i spissen
const krok = (rygg, spiss, r = .0365, hals = .011) => {
  const ut = [], inn = [];
  for (let i = 0; i <= 28; i++) { const s = i / 28, a = Math.PI * (.6 + 1.12 * s), b = i < 3 ? rygg * .8 : rygg * Math.sin(Math.PI * Math.min(1, .28 + s * .6)) ** 1.2 + spiss * s; inn.push([r * Math.cos(a), r * Math.sin(a)]); ut.push([(r + b) * Math.cos(a), (r + b) * Math.sin(a)]); }
  return samle([[...ut, ...inn.reverse()]], boks(-hals, .09, hals, .21), mange([-hals, .1], [-.045, .04], [-.0125, .035], [-.004, .05], [hals, .075], [hals, .1]));
};
// Løftet: det lille hjulet på motoren, og det store som løser det
const hjul = o => translate(tannhjul(o.z, o.m, o.f), o.x, o.y), LH = { x: -.16, y: .42, z: 10, m: 1.2 * .0092, f: Math.PI / 2 }, LS = { x: 0, y: .42 + Math.sqrt((15 * LH.m) ** 2 - .16 ** 2), z: 20, m: LH.m }; LS.f = inngrep(LH, LS);
// Katapulten: midten av armen, og der kula ligger
const KV = Math.atan2(.29, .55), KC = Math.cos(KV), KS = Math.sin(KV), KP = (l, h) => [-1 + l * KC - h * KS, .42 + l * KS + h * KC], KA = [-1, .42, ...KP(-.53, .0635)], katapultarm = mange(KP(-.62, -.025), KP(.3, -.025), KP(.3, .025), KP(-.5, .025), KP(-.585, .025), KP(-.585, .1), KP(-.62, .1));
const juvV = mange([-17, -7], [-9, -7], [-9, -.9], [-10, -.9], [-10, 0], [-17, 0]), juvH = mange([17, -7], [17, 0], [10.7, 0], [10, -.12], [10, -.9], [9, -.9], [9, -7]);
// Dekke, trekanter og en strekkstav under
const fagverk = (b, dybde, felt, dekke) => {
  const X = i => -8.7 + 17.4 * i / felt, s = []; for (let i = 0; i < felt; i++) s.push(planke(b, [X(i), -.4], [X(i + .5), -dybde]), planke(b, [X(i + 1), -.4], [X(i + .5), -dybde]));
  return samle(boks(-9.9, -.06 - dekke, 9.9, -.06), boks(-9.9, -.9, -8.6, -.06), boks(8.6, -.9, 9.9, -.06), ...s, planke(b, [X(.5) - .15, -dybde], [X(felt - .5) + .15, -dybde]));
};
// Når bakken rister: et stativ, ei bokhylle og et tårn
const stativ = (b, x, topp = .02) => samle(planke(b, [-x, b * .4], [-.03, .29]), planke(b, [x, b * .4], [.03, .29]), boks(-.05, .3 - topp, .05, .3), boks(-x - .01, 0, x + .01, b));
const bokhylle = samle(boks(-.14, 0, -.11, 1.9), boks(.11, 0, .14, 1.9), ...[0, .45, .9, 1.35, 1.87].map(y => boks(-.14, y, .14, y + .03)));
const hoyt = (b, B, n, t = .7) => { const h = 7.8 / n, X = y => B + (t - B) * y / 7.8, L = []; for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, y0 = i * h + .05, y1 = (i + 1) * h; L.push(planke(b * .8, [-s * X(y0), y0], [s * X(y1), y1]), planke(b * .7, [-X(y1), y1], [X(y1), y1])); } return samle(planke(b, [-B, .05], [-t, 7.9]), planke(b, [B, .05], [t, 7.9]), boks(-B - .1, 0, B + .1, .18), boks(-t - .1, 7.75, t + .1, 8), ...L); };
const vegg = x => del(boks(x - .009, 0, x + .009, .12), { mat: 'pepperkake', merke: 'vegg', navn: 'Veggen' });
const takSone = [-.17, .12, .17, .21];

// Klang: staven henger i to tau, og buen er det man filer bort under
const stavTau = (x, h, y) => [-1, 1].map(s => tau([s * x, h - .004], [s * x, y + .01]));
const stembue = (w, d) => { const n = 24, p = []; for (let i = 0; i <= n; i++) { const q = 1 - 2 * i / n; p.push([q * w / 2, d * (1 - q * q)]); } return [[[-w / 2, -.01], [w / 2, -.01], ...p]]; };

const rammeRundt = (R, y, b) => [boks(-R - b / 2, y - R - b / 2, R + b / 2, y + R + b / 2)[0], [...boks(-R + b / 2, y - R + b / 2, R - b / 2, y + R - b / 2)[0]].reverse()];
const mg = (x, y, r, a) => ({ type: 'kule', mag: 1, x, y, str: r, a: a * Math.PI / 2, kg: magnetkg(r, .01) }), fest2 = (x, y) => ({ type: 'feste', x, y }), svevplate = boks(-.1098, .08, .1098, .12);
const naaler = mange([.6, 1.185], [-.6, 1.185], [-.6, 1.15], ...Array.from({ length: 20 }, (_, i) => [[-.6 + i * .06 + .012, 1.15], [-.6 + i * .06 + .03, 1.09], [-.6 + i * .06 + .048, 1.15]]).flat(), [.6, 1.15]), bal = (x, y, r = .192) => ({ type: 'kule', loft: 1, x, y, str: r, kg: .01 });
const SV = { x: -.12 + .7 * Math.sin(-55 * Math.PI / 180), y: .95 - .7 * Math.cos(-55 * Math.PI / 180) }; // kula i «Støtfangeren» henger ut til siden i et tau

export const OPPDRAG = [
  // ==================== 1 ====================
  { id: 'over-gapet', navn: 'Over gapet', kapittel: 'Første strek', tekst: 'Når du slipper, senkes loddet. Tegn noe det kan stå på.',
    hint: ['Tegn en strek fra den ene kanten til den andre.', 'Den må ligge litt innpå kanten på begge sider.'],
    laer: 'Fargene er tettest midt på, for der blir bjelken mest bøyd, og det er undersiden som strekkes.',
    scene: { bredde: .6, g: 9.81, t: .01, mat: 'akryl', ting: [fast(boks(-.21, -.14, -.1, 0)), fast(boks(.1, -.14, .21, 0)), fast(boks(-.21, -.18, .21, -.14)), lodd(0, .03, 5, .028)], ledd: [] },
    mat: ['akryl'], strek: .006, bilde: [-.15, -.07, .15, .072], maksKg: null, verktoy: BYGG, sone: [-.18, 0, .18, .03], start: null, mal: [hold(3)], stjerner: [.022, .0145],
    losning: { ting: [del(strek(.0048, [-.115, .02], [.115, .02]))], ledd: [] } },

  { id: 'fire-ganger', navn: 'Fire ganger så tungt', kapittel: 'Første strek', tekst: 'Samme gap, men loddet er fire ganger så tungt. Hvor mye mer må du egentlig tegne?',
    hint: ['Prøv streken fra i stad, bare dobbelt så høy. Tegn to streker rett over hverandre, så blir de til én.', 'Vil du ha tre stjerner? Hold høyden, og ta bort det som er svart.'],
    laer: 'Dobbelt så høy bjelke tåler fire ganger så mye, for styrken i bøying vokser med høyden ganger høyden.',
    scene: { bredde: .6, g: 9.81, t: .01, mat: 'akryl', ting: [fast(boks(-.21, -.14, -.1, 0)), fast(boks(.1, -.14, .21, 0)), fast(boks(-.21, -.18, .21, -.14)), lodd(0, .05, 20, .036)], ledd: [] },
    mat: ['akryl'], strek: .006, bilde: [-.155, -.07, .155, .09], maksKg: .08, verktoy: BYGG, sone: [-.18, 0, .18, .05], start: null, mal: [hold(3)], stjerner: [.037, .0266],
    losning: { ting: [del(mange([-.115, 0], [.115, 0], [.115, .004], [.036, .0125], [-.036, .0125], [-.115, .004]))], ledd: [] } },

  { id: 'svart', navn: 'Svart er dødvekt', kapittel: 'Første strek', tekst: 'Loddet veier fire tonn, som en elefant, og klossen tåler det lett. Slipp, og skjær vekk det svarte til minst halvparten er borte.',
    hint: ['Slipp loddet og se. Der det er svart, gjør klossen ingen nytte.', 'Øverst til høyre og venstre er det helt stille. Midt på nederst dras det, så la det stå.', 'Kraften går rett fra loddet og ned til støttene. Et tak med en list under holder.'],
    laer: 'Kraften tar bestemte veier gjennom en ting, og stoffet utenfor de veiene er bare vekt.',
    scene: { bredde: 2.4, g: 9.81, t: .02, mat: 'akryl', ting: [fast(boks(-.76, -.44, -.48, 0)), fast(boks(.48, -.44, .76, 0)), fast(boks(-1.2, -.6, 1.2, -.44)), lodd(0, .48, 4000, .15)], ledd: [] },
    mat: ['akryl'], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(boks(-.68, 0, .68, .48))], ledd: [] }, mal: [hold(3), { type: 'under', kg: 7.8 }], stjerner: [6.2, 4.7],
    losning: { ting: [del(uten(boks(-.54, 0, .54, .48), mange([-.44, .04], [.44, .04], [.07, .39], [-.07, .39]), mange([-.55, .06], [-.16, .49], [-.55, .49]), mange([.55, .06], [.55, .49], [.16, .49])))], ledd: [] } },

  { id: 'leddet', poeng: 'sek', navn: 'Ett ledd mangler', kapittel: 'Første strek', seier: 'Hele veien fram.', tekst: 'Kula skal velte dominoen, så den tunge kula ringer klokka. Men på midten mangler det et ledd, og det må du tegne.',
    hint: ['Slipp først, og se hvor det stopper.', 'Kula trenger en vei fra den ene hylla til den andre. Det er et lite trinn på venstre side som en planke kan hvile på.', 'Tegn en rett strek fra trinnet til venstre og ned på hylla til høyre. Tre stjerner? Den raskeste veien ned er ikke rett.'],
    laer: 'Hver brikke faller litt og gir fra seg mer enn den fikk, så ei lita kule kan velte noe som er større enn den selv.',
    scene: { bredde: 2, g: 9.81, t: .02, mat: 'gran', ting: [fast(boks(-1, -.1, 1, 0)), fast(planke(.02, [-.99, .8], [-.52, .672])), fast(boks(-1, .79, -.98, .9)), fast(mange([-.53, .3], [-.465, .3], [-.465, .63], [-.505, .63], [-.505, .66], [-.53, .66])), fast(boks(.1, .5, .72, .52)), ...KJEDE.brikker, { type: 'kule', x: KJEDE.x, y: .5502, kg: .3, str: .03, merke: 'tung', navn: 'Den tunge kula' }, { type: 'kule', x: -.94, y: .835, kg: .4, str: .035, merke: 'kule', navn: 'Kula' }, { type: 'del', flate: klokkeform(.84, .524, 1.5), mat: 'staal', uknuselig: 1, merke: 'klokke', navn: 'Klokka' }, fast(boks(.96, 0, .98, .73)), fast(boks(.78, .71, .961, .73)), fast(boks(.832, .664, .848, .711))], ledd: [bolt(.84, .641)] },
    mat: ['gran'], maksKg: .4, verktoy: ['strek', 'frihand', 'boks', 'sirkel', 'kutt'], sone: [-.505, .3, .19, .85], start: null, mal: [{ type: 'ring', merke: 'klokke' }], stjerner: [2.2, 1.55],
    losning: { ting: [del(uten(LEDDET, boks(-.6, .3, -.465, .6302), boks(.1, .3, .8, .5202), boks(-.6, .3, -.504, .7)))], ledd: [] } },
  { id: 'hylla', navn: 'Hylla', kapittel: 'Første strek', tekst: 'Klossen er boltet i veggen og bærer 200 kilo ytterst. Gjør den til en hylle: høyst 900 gram.',
    hint: ['Hjørnet nederst til høyre gjør ingenting.', 'Den øverste bolten holder igjen, den nederste dytter. Tenk på en stige som lener seg mot veggen.', 'Hull i midten er lov. Tre staver er nok.'],
    laer: 'I en hyllevinkel dras det øverst og trykkes på skrå under, og jo lengre det er mellom boltene, jo mindre må de ta.',
    scene: { bredde: 1, g: 9.81, t: .02, mat: 'gran', ting: [fast(boks(-.5, -.45, -.3, .3)), lodd(.16, .15, 200, .055)], ledd: [] },
    mat: ['gran'], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(hylleKloss)], ledd: [bolt(-.25, .1), bolt(-.25, -.2)] }, mal: [hold(3), { type: 'under', kg: .9 }], stjerner: [.65, .45],
    losning: { ting: [del(samle(boks(-.3, .122, .225, .15), boks(-.268, -.235, -.232, .15), planke(.03, [-.27, -.215], [.19, .135])))], ledd: [bolt(-.25, .1), bolt(-.25, -.2)] } },

  { id: 'krasjtesten', navn: 'Krasjtesten', kapittel: 'Første strek', seier: 'Han vil ha en tur til.', poeng: 'g', tekst: 'Vogna går rett i veggen, og sprellemannen har en måler i brystet. Sørg for at han aldri kjenner mer enn ti ganger sin egen tyngde.',
    hint: ['Slipp først og se hva som skjer. Han flyr videre når vogna stopper.', 'Velg Tau under Fest, og dra fra brystet hans til toppen av stolryggen. Da stopper han sammen med vogna.', 'Et tau til fra hodet hjelper, og det gjør også noe mykt foran på vogna: en lang kloss av isopor som får lov til å ryke, festet med en stiv bolt.'],
    laer: 'Belte og støtfanger gjør det samme: de gir ham lengre vei å stoppe på, og dobbelt så lang vei gir halvparten så mange g.',
    scene: krasjscene(), mat: ['isopor', 'gummi', 'gran'], maksKg: .3, verktoy: [...BYGG, 'tau', 'fjaer', 'bolt', 'feste'], sone: [-1.25, .15, -.4, .98], start: null, mal: [{ type: 'fram', merke: 'vogn', x: .6 }, { type: 'mykt', merke: 'mann', g: 10, sek: 5 }], stjerner: [8, 7],
    losning: { ting: [], ledd: KRASJTAU } },

  { id: 'hjornet', navn: 'Hjørnet', kapittel: 'Der det sprekker', tekst: 'Glasset skal tåle 9 kN, men det sprekker i de to hjørnene. Gjør det sterkere uten å legge til noe, bare ved å ta bort.',
    hint: ['Et skarpt hjørne samler kreftene i ett punkt. Hva om det ikke var skarpt?', 'Kutt en liten sirkel akkurat i hjørnet.', 'Tre stjerner? De øverste, ytterste hjørnene bærer nesten ingenting.'],
    laer: 'I et skarpt innvendig hjørne hoper spenningen seg opp, og derfor har flyvinduer runde hjørner.',
    scene: { bredde: .6, g: 9.81, t: .01, mat: 'glass', ting: [fast(boks(-.3, -.16, -.15, -.02)), fast(boks(.15, -.16, .3, -.02)), { type: 'presse', x: 0, y: .075, bredde: .06, rate: 5000, maks: 9000, merke: 'presse' }], ledd: [] },
    mat: ['glass'], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(glassbjelke)], ledd: [] }, mal: [{ type: 'last', merke: 'presse', N: 9000 }, { type: 'hel' }], stjerner: [1.28, 1.16],
    losning: { ting: [del(uten(glassbjelke, hull(-.12, -.02, .009), hull(.12, -.02, .009), mange([-.21, 0], [-.12, .08], [-.21, .08]), mange([.21, 0], [.21, .08], [.12, .08]), mange([-.121, -.091], [-.05, -.091], [-.121, -.05]), mange([.121, -.091], [.121, -.05], [.05, -.091])))], ledd: [] } },

  { id: 'stoppehullet', navn: 'Stoppehullet', kapittel: 'Der det sprekker', tekst: 'Plata har fått en sprekk, og et lodd på halvannet tonn henger i den. Du har ikke lim, men du har noe å bore med.',
    hint: ['Sprekken vil videre fra spissen sin. Spissen er problemet.', 'Bor et rundt hull akkurat der sprekken slutter.', 'Vil du ha flere stjerner, ligger det mye dødt stoff i hjørnene.'],
    laer: 'Et boret hull i enden av en sprekk gjør spissen rund, og slik har man stoppet sprekker i både skip og fly.',
    scene: { bredde: 1.8, g: 9.81, t: .01, mat: 'akryl', ting: [fast(boks(-.9, .9, .9, 1.02)), lodd(0, -.62, 1500, .12)], ledd: [] },
    mat: ['akryl'], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(uten(plate, sprekk))], ledd: plateTau }, mal: [hold(3), { type: 'hel' }], stjerner: [5, 4.3],
    losning: { ting: [del(uten(plate, sprekk, hull(-.09, .375, .026), mange([-.3, -.09], [-.09, -.09], [-.1, .375], [-.3, .375]), mange([.3, -.09], [.3, .36], [.1, -.09]), mange([-.09, .84], [0, .64], [.09, .84])))], ledd: plateTau } },

  { id: 'akkurat-der', poeng: 'mm', navn: 'Akkurat der', seier: 'Akkurat der.', kapittel: 'Der det sprekker', tekst: 'Søsken skal dele, og noen vil ha den minste biten. Få pepperkaka til å knekke inni ringen, så nær midten av den som mulig.',
    hint: ['Den ryker der den er svakest, ikke der du trykker.', 'Et lite, spisst hakk på undersiden holder. Sjokoladeplater bruker samme triks.', 'Vil du helt inn på midten, må spissen av hakket peke dit, og hakket må være smalt.'],
    laer: 'Et hakk er en bruddanviser: det er tynt der, og spenningen samler seg i spissen.',
    scene: { bredde: .24, g: 9.81, t: .008, mat: 'pepperkake', ting: [fast(boks(-.1, -.055, -.08, 0)), fast(boks(.08, -.055, .1, 0)), fast(boks(-.12, -.07, .12, -.055)), { type: 'presse', x: 0, y: .038, bredde: .02, rate: 15, maks: 60, merke: 'presse' }], ledd: [] },
    mat: ['pepperkake'], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(kake)], ledd: [] }, mal: [{ type: 'brudd', x: .045, y: .015, r: .018 }], stjerner: [.008, .003],
    losning: { ting: [del(uten(kake, mange([.041, -.001], [.049, -.001], [.045, .012]), mange([-.101, .008], [-.02, .031], [-.101, .031]), mange([.101, .008], [.101, .031], [.02, .031])))], ledd: [] } },

  { id: 'glasset', taalerBrudd: true, navn: 'Lillebror og kula', kapittel: 'Der det sprekker', tekst: 'Lillebror slipper snart en kule på to kilo over glassbordet. Redd bordet, det du bygger får gjerne ryke.',
    hint: ['Du kan bygge et tak over bordet, eller legge noe rett på glasset.', 'Akryl kan bøye seg mye lenger enn glass før den ryker. Gran splintres.', 'En akrylplate på en centimeter rett på bordet holder. Et skjevt tak av gran kan bli lettere, men er et lykketreff.'],
    laer: 'Energien i fallet må bli til bøyning et sted, og akryl kan bøyes mye lenger enn glass før den ryker.',
    scene: { bredde: 1, g: 9.81, t: .01, mat: 'gran', ting: [fast(boks(-.5, -.38, .5, -.3)), fast(boks(-.2, -.3, -.16, -.2)), fast(boks(.16, -.3, .2, -.2)), del(boks(-.21, -.2, .21, -.188), { mat: 'glass', merke: 'glass', navn: 'Glassbordet' }), { type: 'lodd', form: 'kule', x: 0, y: .33, kg: 2, str: .035, merke: 'kule' }], ledd: [] },
    mat: ['gran', 'akryl'], maksKg: .25, verktoy: BYGG, sone: [-.35, -.3, .35, .1], start: null, mal: [hold(4, 'glass')], stjerner: [.11, .055],
    losning: { ting: [del(boks(-.21, -.188, .21, -.1775), { mat: 'akryl' })], ledd: [] } },

  { id: 'stotfangeren', seier: 'Ruta er hel.', taalerBrudd: true, navn: 'Støtfangeren', kapittel: 'Der det sprekker', tekst: 'En kule på 25 kilo svinger rett mot vinduet. Sett noe i veien, så lett som mulig.', raad: 'Stål bøyer seg og blir stående slik. Den bøyen er energien kula hadde.',
    hint: ['Noe som bare står der, blir skjøvet med. Fest det til bakken på to steder.', 'Tre ryker, og da har kula det meste av farten igjen. Hva skjer med stål?', 'En stålstang på noen få millimeter holder, hvis den er festet nederst og står høyt nok til å treffe kula.'],
    laer: 'Stål som bøyer seg for godt, spiser opp energien, og derfor er fronten på en bil laget for å krølle seg.',
    scene: { bredde: 1.2, g: 9.81, t: .01, mat: 'staal', ting: [fast(boks(-.6, -.1, .6, 0)), fast(boks(-.17, .95, -.07, .99)), fast(boks(.225, 0, .2395, .06)), fast(boks(.2525, 0, .267, .06)), del(boks(.24, .001, .252, .44), { mat: 'glass', merke: 'rute', navn: 'Ruta' }), { type: 'lodd', form: 'kule', x: SV.x, y: SV.y, kg: 25, str: .043, merke: 'kule' }], ledd: [{ type: 'tau', a: [-.12, .96], b: [SV.x, SV.y], lengde: .71 }] },
    mat: ['staal', 'gran'], maksKg: null, verktoy: [...BYGG, 'bolt', 'feste'], sone: [-.08, 0, .21, .46], start: null, mal: [hold(5, 'rute')], stjerner: [.4, .15],
    losning: { ting: [del(boks(.05, 0, .054, .34), { mat: 'staal' })], ledd: [{ type: 'feste', x: .052, y: .02 }, { type: 'feste', x: .052, y: .06 }] } },

  { id: 'egget', seier: 'Egget er helt.', navn: 'Eggeslippet', taalerBrudd: true, kapittel: 'Der det sprekker', tekst: 'Egget skal falle 60 centimeter og være helt etterpå. Bygg noe rundt det.', raad: 'Et egg tåler et fall på noen få centimeter. Det må få lang vei å stoppe på.',
    hint: ['Det er ikke farten som knuser egget, det er rykket når det stopper. Gi det noen centimeter å stoppe på.', 'En ramme rundt med egget hengende midt i. Fjærer gir etter, et tau rykker til.', 'Stive fjærer rykker nesten like hardt som et tau. Velg «Strikk», og fest fire fra hjørnene. Lag rammen så stor som ruta. Den kan være tynn som en strek.'],
    laer: 'Jo lengre vei noe får å stoppe på, jo mindre blir kraften, og derfor finnes hjelmer og kollisjonsputer.',
    scene: { bredde: 1, g: 9.81, t: .01, mat: 'gran', ting: [fast(boks(-.5, -.1, .5, 0)), fast(boks(-.27, 0, .27, .14)), del(egg(0, .77), { mat: 'egg', merke: 'egg', navn: 'Egget' })], ledd: [] },
    mat: ['gran', 'akryl', 'staal'], maksKg: null, verktoy: [...BYGG, 'bolt', 'feste', 'tau', 'fjaer'], sone: [-.17, .6, .17, .94], start: null, mal: [{ ...hold(4, 'egg'), fall: 1 }], stjerner: [.02, .011],
    losning: { ting: [del(rammeRundt(.11, .77, .0026))], ledd: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ type: 'tau', a: [x * .1093, .77 + y * .1093], b: [x * .012, .77 + y * .015], k: 120, lengde: Math.hypot(.0973, .0943) })) } },

  // ==================== 3 ====================
  { id: 'firkanten', navn: 'Firkanten', kapittel: 'Dra og dytt', tekst: 'Fire planker og fire bolter, og alt klapper sammen. Hva mangler?',
    hint: ['Boltene er hengsler. En firkant kan skli over på skrå, det kan ikke en trekant.', 'Den vil falle mot høyre. Hvilke to hjørner kommer lenger fra hverandre da?', 'Et tau veier ingenting, men det må spennes den riktige veien.'],
    laer: 'Tre staver med hengsler er stive, fire er det ikke, og derfor er det trekanter i kraner, sykler og bruer.',
    scene: { bredde: 1.2, g: 9.81, t: .02, mat: 'gran', ting: [fast(boks(-.6, -.1, .6, 0)), lodd(R.s, R.h + .04, 60, .055)], ledd: [] },
    mat: ['gran'], maksKg: null, verktoy: [...BYGG, 'bolt', 'tau'], sone: [-.45, 0, .45, R.h + .04], start: { ting: rammedeler, ledd: rammebolter }, mal: [hold(3)], stjerner: [.75, .65],
    losning: { ting: rammedeler, ledd: [...rammebolter, tau([R.x0, .02], [R.x1 + R.s, R.h + .02])] } },

  { id: 'hengebrua', navn: 'Tauet er gratis', kapittel: 'Dra og dytt', tekst: 'Hold halvannet tonn oppe midt over kløfta. Tårnene står der, og tau får du så mye du vil av.',
    hint: ['Knyt tauet i toppen av et tårn og ned i brua, like ved loddet. Ett på hver side.', 'Med tau kan brua være mye tynnere enn du tror.', 'Når tauene bærer alt: hva er egentlig resten av brua til?'],
    laer: 'Et tau tåler bare strekk, men det er det til gjengjeld svært godt i, og derfor henger de lengste bruspennene i verden i kabler.',
    scene: { bredde: 6, g: 9.81, t: .06, mat: 'gran', ting: [fast(boks(-3, -1.2, -1.6, 0)), fast(boks(1.6, -1.2, 3, 0)), fast(boks(-1.97, 0, -1.77, 1.5)), fast(boks(1.77, 0, 1.97, 1.5)), lodd(0, .14, 1500, .24)], ledd: [] },
    mat: ['gran'], maksKg: 13, verktoy: [...BYGG, 'tau'], sone: [-1.75, 0, 1.75, .14], start: null, mal: [hold(3)], stjerner: [7.5, 2],
    losning: { ting: [del(boks(-.35, .06, .35, .14))], ledd: [tau([-1.87, 1.4], [-.25, .1]), tau([1.87, 1.4], [.25, .1])] } },

  { id: 'steinbrua', navn: 'Uten jern', raad: 'Betong tåler nesten ikke strekk. To rette bein ned i fjellet får bare trykk.', kapittel: 'Dra og dytt', tekst: 'Femten tonn på betong uten armering. Den tåler veldig mye trykk, men blir den dratt i, er det over.',
    hint: ['En rett bjelke blir alltid dratt i på undersiden. Hvordan slipper du det?', 'La kreftene gå på skrå ned i fjellveggen. Da er det bare trykk.', 'To rette bein er bedre enn en rund bue når lasten står på ett sted. 25 cm tykke holder, med en flat bit på toppen som loddet kan stå på.'],
    laer: 'Betong og stein tåler over ti ganger så mye trykk som strekk, og derfor bygde romerne buer.',
    scene: { bredde: 8, g: 9.81, t: .3, mat: 'betong', ting: [fast(klippeV), fast(klippeH), lodd(0, .3, 15000, .42)], ledd: [] },
    mat: ['betong'], maksKg: 2200, verktoy: BYGG, sone: bueSone, start: null, mal: [hold(3)], stjerner: [1000, 840],
    losning: { ting: [del(passe(samle(planke(.22, [-2.2, -1.06], [.05, .12]), planke(.22, [2.2, -1.06], [-.05, .12]), boks(-.4, .02, .4, .3)), bueSone, klippeV, klippeH))], ledd: [] } },

  { id: 'soyla', navn: 'Søyla', kapittel: 'Dra og dytt', tekst: 'Hold 100 kilo oppe på en høy, slank søyle av akryl. Den knuses ikke, den bøyer seg unna.',
    hint: ['En tynn stav smetter ut til siden lenge før stoffet gir seg.', 'Lik mengde stoff, bare lenger fra midten, gjør den mye stivere.', 'To rette bein på 8 mm, 6 cm fra hverandre og helt ned til gulvet, et tak på toppen og åtte skråstag i sikksakk mellom. Slik ser en mast ut.'],
    laer: 'En slank søyle knekker ut til siden, og den tåler fire ganger så mye når skråstagene halverer den frie lengden.',
    scene: { bredde: .82, g: 9.81, t: .006, mat: 'akryl', ting: [fast(boks(-.4, -.06, .4, 0)), lodd(0, .7, 100, .05)], ledd: [] },
    mat: ['akryl'], maksKg: .22, verktoy: BYGG, sone: [-.16, 0, .16, .7], start: null, mal: [hold(4), { type: 'hel' }], stjerner: [.17, .14],
    losning: { ting: [del(samle(boks(-.034, 0, -.026, .7), boks(.026, 0, .034, .7), boks(-.034, .692, .034, .7), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const s = i % 2 ? -1 : 1; return planke(.008, [s * .03, .008 + i * .068], [-s * .03, .076 + i * .068]); })))], ledd: [] } },
  { id: 'bordet', navn: 'Bordet', kapittel: 'Dra og dytt', tekst: 'Bordet skal bære 40 kilo, og her holder ingen lasten på plass for deg. Slipp det først, og se hva som skjer.',
    hint: ['Beina er sterke nok. Se hvilken vei hele bordet går.', 'En firkant kan bli skjev uten at noe blir lengre. En trekant kan ikke det.', 'Ett tynt skråstag på 6 mm, fra en fot til motsatt hjørne under plata, er nok.'],
    laer: 'En firkant kan bli skjev uten at noe blir lengre, men en trekant kan ikke det, og derfor har stillaser, reoler og kraner skråstag.',
    scene: { bredde: .8, g: 9.81, t: .01, mat: 'akryl', fri: 1, ting: [fast(boks(-.4, -.06, .4, 0)), lodd(0, .43, 40, .045)], ledd: [] },
    mat: ['akryl'], maksKg: .45, verktoy: BYGG, sone: [-.24, 0, .24, .43], start: { ting: [del(samle(boks(-.206, 0, -.194, .405), boks(.194, 0, .206, .405), boks(-.23, .4, .23, .43)), { merke: 'bord', navn: 'Bordet' })], ledd: [] }, mal: [hold(4), { type: 'hel' }], stjerner: [.335, .3],
    losning: { ting: [del(samle(boks(-.206, 0, -.194, .43), boks(.194, 0, .206, .43), boks(-.206, .407, .206, .43), planke(.005, [-.2, .015], [.2, .41])), { merke: 'bord', navn: 'Bordet' })], ledd: [] } },

  // ==================== 4 ====================
  { id: 'kroken', verk: 'frihand', navn: 'Kroken', kapittel: 'Små og store ting', tekst: 'Kula på 40 kilo skal henge fra bolten i taket, og røret er i veien på høyre side. Tegn en krok.',
    hint: ['Start på bolten, gå rundt på venstre side og under kula.', 'Den ryker på innsiden av ryggen. Gjør den tykk der, og tynn i spissen.'],
    laer: 'Når lasten henger ved siden av stoffet, får krokens rygg både strekk og bøyning, og derfor er kroken på en kran tykkest der.',
    scene: { bredde: .5, g: 9.81, t: .01, mat: 'pla', ting: [fast(boks(-.25, .22, .25, .26)), fast(boks(.045, .02, .1, .22)), { type: 'lodd', form: 'kule', x: 0, y: 0, kg: 40, str: .035, merke: 'kule' }], ledd: [] },
    mat: ['pla'], maksKg: .16, verktoy: [...BYGG, 'bolt'], sone: [-.15, -.12, .15, .22], start: { ting: [del(boks(-.012, .15, .012, .21))], ledd: [bolt(0, .195)] }, mal: [hold(4, 'kule')], stjerner: [.125, .1],
    losning: { ting: [del(krok(.024, .006))], ledd: [bolt(0, .195)] } },

  { id: 'pepperkakehuset', navn: 'Pepperkakehuset', fall: true, kapittel: 'Små og store ting', tekst: 'Veggene står løst, og melisposen på fire kilo skal stå på mønet. Tegn et tak av pepperkake.',
    hint: ['Et tak med bare to skråplater vil gli fra hverandre.', 'Bind sammen de to nederste hjørnene. Da får veggene bare tyngden rett ned.'],
    laer: 'To skråplater som lener seg mot hverandre, vil sprike, så noe nederst må holde dem sammen, enten huset er av tre eller pepperkake.',
    scene: { bredde: .5, g: 9.81, t: .02, mat: 'pepperkake', ting: [fast(boks(-.25, -.03, .25, 0)), vegg(-.12), vegg(.12), { ...lodd(0, .21, 4, .03), navn: 'Melisposen' }], ledd: [] },
    mat: ['pepperkake'], maksKg: .24, verktoy: BYGG, sone: takSone, start: null, mal: [hold(3), hold(3, 'vegg'), { type: 'hel' }], stjerner: [.12, .09],
    losning: { ting: [del(passe(samle(planke(.012, [-.15, .118], [.008, .21]), planke(.012, [.15, .118], [-.008, .21]), boks(-.029, .197, .029, .21), boks(-.135, .12, .135, .129)), takSone))], ledd: [] } },

  // ==================== konkurranser: så langt du kommer ====================
  { id: 'spagettibrua', navn: 'Spagettibrua', kapittel: 'Konkurranser', poeng: 'baerer', hoyest: 1, seier: 'Den ga alt den hadde.', tekst: 'Bygg ei bru av spagetti over én meter, på høyst ett kilo. Pressa trykker på midten til den ryker.',
    hint: ['Alt under pressa skal ned til de to sokkelene. Rette skrå bein tar trykket korteste vei.', 'Beina vil gli fra hverandre. Bind føttene sammen med en tynn strek langs bunnen, for den blir bare dratt i.', 'Lange, tynne bein knekker ut til siden. Støtt dem på midten, så tåler de fire ganger så mye.'],
    laer: 'Det som blir dratt i, kan være tynt, men det som blir trykket på, må være tykt eller kort, ellers knekker det ut.',
    skala: [[31, 'En rett planke'], [98.71, 'Nummer to i 2009'], [443.58, 'Verdensrekorden']], kilde: 'Studentene ved Okanagan College i Canada har konkurrert siden 1983, med samme spenn og samme vekt. Brua her er flat og kan ikke velte sidelengs, så den har det litt lettere.',
    scene: { bredde: 1.5, g: 9.81, t: .025, mat: 'spagetti', ting: [fast(boks(-.74, -.34, -.5, 0)), fast(boks(.5, -.34, .74, 0)), { type: 'presse', x: 0, y: .6, bredde: .06, rate: 60, maks: 40000, merke: 'presse' }], ledd: [] },
    mat: ['spagetti'], maksKg: 1, strek: .012, minst: .004, bilde: [-.72, -.2, .72, .66], verktoy: [...BYGG, 'bolt'], sone: null, start: null, mal: [{ type: 'mest', merke: 'presse' }], stjerner: [100, 300],
    losning: { ting: [del(samle(...[-1, 1].flatMap(q => [planke(.0122, [q * .51, .006], [0, .4]), boks(q > 0 ? .488 : -.53, 0, q > 0 ? .53 : -.488, .018), planke(.003, [q * .34, .1333], [q * .17, .002]), planke(.003, [q * .17, .2667], [q * .17, .002]), planke(.003, [q * .17, .2667], [0, .002])]), boks(-.51, 0, .51, .004), planke(.0025, [0, .002], [0, .4])))], ledd: [] } },

  { id: 'marshmallow', navn: 'Marshmallowen', kapittel: 'Konkurranser', poeng: 'hoyde', hoyest: 1, seier: 'Den står.', tekst: 'Bygg så høyt du kan av 60 gram spagetti. Marshmallowen settes på toppen, og så rister bordet.',
    hint: ['Marshmallowen er tyngre enn den ser ut til, og den sitter på det verst tenkelige stedet.', 'Jo bredere foten er, jo høyere kan tårnet bli før det velter.', 'Du har bare 60 gram. Er streken tynnere, rekker den lenger, men den knekker lettere.'],
    laer: 'Barnehagebarn slår økonomistudenter i denne konkurransen, for de prøver med marshmallowen på hele veien i stedet for å vente til slutt.',
    skala: [[.25, 'Økonomistudenter'], [.51, 'Snittet'], [.66, 'Barnehagebarn'], [.99, 'Arkitekter og ingeniører']], kilde: 'Tallene er fra foredraget «Build a tower, build a team» av Tom Wujec, TED 2010.',
    scene: { bredde: 1.3, g: 9.81, t: .0025, mat: 'spagetti', skjelv: { a: .35, f: 1.5, sek: 4.5, om: 1 }, ting: [fast(boks(-.65, -.08, .65, 0))], ledd: [] },
    mat: ['spagetti'], maksKg: .06, strek: .009, minst: .005, bilde: [-.65, -.06, .65, 1.24], verktoy: BYGG, sone: null, start: null, mal: [{ type: 'hoyt', sek: 6 }], stjerner: [.66, .99],
    losning: { ting: [del(samle(boks(-.0055, 0, .0055, 1.02), boks(-.2, 0, .2, .011)))], ledd: [] } },

  { id: 'isbrua', navn: 'Isbrua', kapittel: 'Små og store ting', tekst: 'En bil på tolv tonn skal over elva med julegaver, og isbrua er altfor tung. Sag den ned til 45 tonn uten at noen blir våte.',
    hint: ['Bilen flytter seg. Se hvor det lyser når den er midt på, og når den er ved kanten.', 'Ta fra undersiden, og la det være igjen mest ved endene.', 'Runde hjørner under brua. Is er skjør.'],
    laer: 'Når lasten flytter seg, må hvert sted tåle sitt verste øyeblikk, og ei tung bru må dessuten bære seg selv.',
    scene: { bredde: 22, g: 9.81, t: 3, mat: 'is', ting: [fast(elvV), fast(elvH), { type: 'bil', x: -8, y: 0, kg: 12000, fart: 4, str: 4, merke: 'bil', navn: 'Lastebilen' }], ledd: [] },
    mat: ['is'], maksKg: null, verktoy: SKJAER, sone: null, start: { ting: [del(isblokk)], ledd: [] }, mal: [{ type: 'fram', merke: 'bil', x: 7 }, { type: 'under', kg: 45000 }], stjerner: [36000, 31000],
    losning: { ting: [del(uten(isblokk, mange([-3.95, -3], [3.95, -3], [3.95, -1.55], [3.7, -1], [3.15, -.77], [-3.15, -.77], [-3.7, -1], [-3.95, -1.55])))], ledd: [] } },

  { id: 'maanekanten', navn: 'På kanten av krateret', kapittel: 'Små og store ting', tekst: 'Vi er på månen, og en steinprøve på 200 kilo skal holdes ut over krateret. Ingen bolter, bare balanse.',
    hint: ['Tegn en arm under loddet og langt inn på land, og gjør den tung i enden.', 'Vekt lengst bak hjelper mest. Nær kanten er den nesten til pynt.', 'Alt kan veie mindre enn loddet hvis det ligger langt nok bak.'],
    laer: 'Balanse er kraft ganger arm, og månens svake tyngde endrer ingenting, for den er like svak på begge sider.',
    scene: { bredde: 4, g: 1.62, t: .1, mat: 'staal', ting: [fast(mange([-2, -1.2], [.08, -1.2], [0, 0], [-2, 0])), lodd(.8, .1, 200, .17)], ledd: [] },
    mat: ['staal'], maksKg: 320, verktoy: BYGG, sone: [-1.7, 0, 1.1, .6], start: null, mal: [hold(7)], stjerner: [240, 190],
    losning: { ting: [del(uten(samle(boks(-1.7, 0, 1, .1), boks(-1.7, 0, -1.52, .6)), boks(.06, -.01, 1.01, .055), boks(-1.5, -.01, -.06, .055)))], ledd: [] } },

  // ==================== 5 ====================
  { id: 'bordet-rister', navn: 'Bordet rister', kapittel: 'Når bakken rister', tekst: 'Loddet må stå tretti centimeter over bordet. Om ett sekund kommer skjelvet.',
    hint: ['Det som står støtt i ro, kan velte når bakken flytter seg.', 'Bred nede, smal oppe.', 'To bein som skrever, og en list mellom dem nederst.'],
    laer: 'Et skjelv dytter sidelengs med en brøkdel av tyngden, og den som er bred nok i foten, blir stående.',
    scene: { bredde: 1, g: 9.81, t: .01, mat: 'gran', skjelv: { a: .4, f: 2.4, sek: 5.5, om: 1 }, ting: [fast(boks(-.5, -.06, .5, 0)), lodd(0, .3, 10, .04)], ledd: [] },
    mat: ['gran'], maksKg: .3, verktoy: BYGG, sone: [-.3, 0, .3, .3], start: null, mal: [hold(7), { type: 'hel' }], stjerner: [.075, .052],
    losning: { ting: [del(stativ(.009, .13))], ledd: [] } },

  { id: 'bokhylla', navn: 'Bokhylla', kapittel: 'Når bakken rister', tekst: 'Hylla er høy og smal, og det står noe tungt på toppen. Sørg for at den ikke velter over noen.',
    hint: ['Du kan gjøre den bred, men det blir tungt.', 'Veggen flytter seg sammen med gulvet. Den kan holde igjen.', 'Et tau fra toppen av hylla til veggen veier ingenting.'],
    laer: 'Høye møbler velter lett i skjelv, og ett eneste feste øverst i veggen er nok til å hindre det.',
    scene: { bredde: 3.2, g: 9.81, t: .3, mat: 'gran', skjelv: { a: .3, f: .7, sek: 6, om: 1 }, ting: [fast(boks(-1.6, -.15, 1.6, 0)), fast(boks(-1.6, 0, -.5, 2.3)), lodd(0, 1.9, 60, .11)], ledd: [] },
    mat: ['gran'], maksKg: 26, verktoy: [...BYGG, 'bolt', 'tau'], sone: [-.9, 0, .6, 2.3], start: { ting: [del(bokhylle)], ledd: [] }, mal: [hold(7.5)], stjerner: [23.5, 20.4],
    losning: { ting: [del(bokhylle)], ledd: [tau([-.56, 1.8], [-.125, 1.8])] } },

  { id: 'hoyhuset', navn: 'Høyt og tungt', kapittel: 'Når bakken rister', tekst: 'Tolv tonn, åtte meter over bakken, og så kommer det store skjelvet. Hold det oppe.',
    hint: ['Tyngden er lett å bære. Det er dyttet fra siden som velter tårnet.', 'Når tårnet dyttes mot høyre, vil venstre bein løfte seg. Hold det nede.', 'Skråstag i hver etasje, og bolter i bakken.'],
    laer: 'Høye bygg i jordskjelvland er dimensjonert for kreftene sidelengs, og derfor ser du så ofte store kryss i fasaden.',
    scene: { bredde: 14, g: 9.81, t: .12, mat: 'gran', skjelv: { a: .6, f: .5, sek: 7, om: 1 }, ting: [fast(boks(-7, -1, 7, 0)), { ...lodd(0, 8, 12000, .85) }], ledd: [] },
    mat: ['gran', 'staal'], maksKg: 1200, verktoy: [...BYGG, 'bolt', 'feste'], sone: [-2.6, 0, 2.6, 8], start: null, mal: [hold(8.5), { type: 'hel' }], stjerner: [420, 310],
    losning: { ting: [del(hoyt(.13, 1.7, 6))], ledd: [bolt(-1.7, .09), bolt(1.7, .09)] } },

  // ==================== 6 ====================
  { id: 'taarnet', navn: 'Tårnet i vinden', kapittel: 'Mesterstykker', tekst: 'Vinden dytter med 200 kN mot toppen, åtte meter over bakken. Bygg et tårn som blir stående.',
    hint: ['Uten bolter i bakken blåser det rett over ende.', 'Momentet vokser hele veien ned. Hvor må tårnet være bredest?', 'To bein som skrever: det ene dras, det andre trykkes, og ingen av dem må bøyes.'],
    laer: 'Vindens moment er størst ved bakken, og derfor skrever Eiffeltårnet med beina.',
    scene: { bredde: 12, g: 9.81, t: .1, mat: 'staal', ting: [fast(boks(-6, -1, 6, 0)), { type: 'presse', x: -.8, y: 7.6, bredde: .5, rate: 70000, maks: 200000, retning: [1, 0], merke: 'vind' }], ledd: [] },
    mat: ['staal'], maksKg: 6000, verktoy: [...BYGG, 'bolt', 'feste'], sone: [-3.2, 0, 3.2, 8], start: null, mal: [{ type: 'last', merke: 'vind', N: 200000 }, { type: 'hel' }], stjerner: [3300, 2600],
    losning: { ting: [del(samle(boks(-.3, 7.2, .3, 8), planke(.17, [-2.7, .02], [-.12, 7.8]), planke(.17, [2.7, .02], [.12, 7.8])))], ledd: [bolt(-2.67, .1), bolt(2.67, .1)] } },

  { id: 'storebrua', navn: 'Den store brua', kapittel: 'Mesterstykker', tekst: 'Tjue meter juv og en lastebil på 40 tonn. Alt du har lært, på én gang.',
    hint: ['Høyde gir styrke, og det er god plass under veien.', 'Trekanter under dekket, og korte felt der hjulene står.', 'Per kilo er gran sterkere enn vanlig stål. Prøv begge.'],
    laer: 'Et fagverk er en høy bjelke der alt det svarte er tatt bort: over trykkes det, under dras det, og skråstavene holder dem fra hverandre.',
    scene: { bredde: 34, g: 9.81, t: .13, mat: 'gran', ting: [fast(juvV), fast(juvH), { type: 'bil', x: -14, y: 0, kg: 40000, fart: 5, str: 5, merke: 'bil', navn: 'Lastebilen' }], ledd: [] },
    mat: ['gran', 'staal'], maksKg: 8000, verktoy: [...BYGG, 'bolt', 'tau'], sone: [-9.9, -5, 9.9, -.06], start: null, mal: [{ type: 'fram', merke: 'bil', x: 12.6 }], stjerner: [3000, 2250],
    losning: { ting: [del(fagverk(.45, 3.5, 6, .7))], ledd: [] } },

  // ==================== 7 ====================
  // ==================== Maskiner ====================

  { id: 'ringpaa', navn: 'Ring på', kapittel: 'Maskiner', seier: 'Pling!', tekst: 'Få klokka til å ringe. Kula ruller av seg selv, og det som går ned på den ene siden, kan gå opp på den andre.',
    hint: ['Hva om kula landet på den ene enden av en vippe?', 'Tegn en planke tvers over ruta, og sett en bolt midt på den, helt nede ved bakken. Legg en liten kloss på den andre enden.', 'Klossen går rett opp fra enden av planken, så enden må være under klokka. Treffer ikke kula, må planken lenger til venstre.'],
    laer: 'Når den ene enden av en vippe går ned, må den andre opp like fort, og slik kan noe tungt som faller, kaste noe lett til værs.',
    scene: { bredde: 1.6, g: 9.81, t: .02, mat: 'gran', ting: [fast(boks(-.8, -.1, .8, 0)), fast(planke(.02, [-.78, .74], [-.43, .66])), fast(boks(-.345, .52, -.325, .8)), fast(boks(-.8, .73, -.78, .84)), fast(boks(.3, .745, .46, .765)), fast(boks(.372, .7, .388, .746)), { type: 'kule', x: -.72, y: .79, kg: .5, str: .035, merke: 'kule', navn: 'Kula' }, { type: 'del', flate: klokkeform(.38, .56, 1.5), mat: 'staal', uknuselig: 1, merke: 'klokke', navn: 'Klokka' }], ledd: [bolt(.38, .677)] },
    mat: ['gran'], maksKg: .5, verktoy: ['strek', 'frihand', 'boks', 'sirkel', 'kutt', 'bolt'], sone: [-.5, 0, .62, .42], start: null, mal: [{ type: 'ring', merke: 'klokke' }], stjerner: [.22, .15],
    losning: { ting: VIPPE.ting, ledd: VIPPE.ledd } },

  { id: 'katapulten', navn: 'Katapulten', kapittel: 'Maskiner', seier: 'Rett i kurven.', poeng: 'energi', verk: 'fjaer', tekst: 'Kast kula over muren og ned i kurven, med ei fjær fra armen til bakken. Jo mindre energi i fjæra, jo flere stjerner.',
    hint: ['Velg Fjær under Fest, og «Trekker». Dra den fra den korte enden av armen og ned i bakken.', 'Gikk det for kort, dra fjæra lengre. Gikk det for langt, gjør den kortere eller mykere. Streken fra forrige kast ligger igjen, så du kan sikte.', 'Fester du den lenger ut på armen, drar den bedre i starten.'],
    laer: 'Energien i ei fjær er ½·k·x², så dobbelt så langt trekk gir fire ganger så mye.',
    scene: { bredde: 3.4, g: 9.81, t: .04, mat: 'gran', ting: [fast(boks(-1.7, -.2, 1.7, 0)), fast(mange([KA[0] - .12, 0], [KA[0] + .12, 0], [KA[0] + .035, KA[1] + .03], [KA[0] - .035, KA[1] + .03])), fast(boks(.3, 0, .4, .6)), fast(boks(KA[0] - .62, 0, KA[0] - .5, .1)), fast(boks(1.08, 0, 1.12, .3)), fast(boks(1.6, 0, 1.66, .62)), del(katapultarm, { merke: 'arm', navn: 'Armen' }), { type: 'kule', x: KA[2], y: KA[3], kg: 8, str: .036, merke: 'kule', navn: 'Kula' }], ledd: [bolt(KA[0], KA[1])] },
    mat: ['gran'], maksKg: null, verktoy: ['fjaer', 'tau'], sone: [-1.65, 0, .25, 1.4], start: null, mal: [{ type: 'kurv', merke: 'kule', x0: 1.12, x1: 1.6, y1: .3 }], stjerner: [236, 208],
    losning: { ting: [], ledd: [{ type: 'tau', a: [KA[0] + .18 * KC, KA[1] + .18 * KS], b: [-.74, 0], k: 6200, lengde: Math.hypot(KA[0] + .18 * KC + .74, KA[1] + .18 * KS) / 2 }] } },

  { id: 'loftet', navn: 'For svak motor', kapittel: 'Maskiner', seier: 'Opp går det.', tekst: 'Motoren orker ikke å løfte loddet alene. Sett et større tannhjul inntil, og heng loddet i det med et tau.',
    hint: ['Velg Tannhjul under Tegn, og dra det ut inntil det lille. Det smetter på plass av seg selv.', 'Jo flere tenner, jo sterkere drar det, og jo saktere går det.', 'Fest tauet omtrent 6 cm fra akselen, rett under den. Nærmere løfter det for kort, og lenger ute blir armen for lang for motoren.'],
    laer: 'Et hjul med dobbelt så mange tenner drar dobbelt så hardt og går halvparten så fort, så arbeidet blir det samme.',
    scene: { bredde: 1.2, g: 9.81, t: .01, mat: 'akryl', ting: [fast(boks(-.6, -.08, .6, 0)), del(hjul(LH), { merke: 'motor', navn: 'Motoren', tann: LH }), lodd(0, .002, 15, .045)], ledd: [{ type: 'bolt', x: LH.x, y: LH.y, fart: 2, maks: 3.4 }] },
    mat: ['akryl'], maksKg: null, verktoy: ['tannhjul', 'tau', 'kutt'], sone: [-.5, .1, .5, .85], start: null, mal: [{ type: 'loft', merke: 'lodd', y: .102 }, { type: 'hel' }], stjerner: [.55, .37],
    losning: { ting: [del(hjul(LS), { tann: LS })], ledd: [bolt(LS.x, LS.y), tau([LS.x, LS.y - .037], [0, .083])] } },

  { id: 'dansen', navn: 'Stopp dansen', kapittel: 'Maskiner', seier: 'Den ligger i ro.', poeng: 'grader', tekst: 'Dette er et snitt av Tacoma Narrows-brua, og i sterk vind begynner den å danse. Gi dekket en form som ligger i ro.',
    hint: ['Slipp den først og vent, så ser du hva vinden gjør bak de høye kantene.', 'Kantene lager virvlene. Sag dem av, både over og under.', 'En spiss nese foran deler vinden pent i to.'],
    laer: 'Den nye brua fra 1950 fikk åpne fagverk der den gamle hadde tette plater, og siden har alle hengebruer vært innom en vindtunnel.',
    scene: { bredde: 36, g: 9.81, t: 1, mat: 'gran', vist: .35, vind: { stoff: 'luft', fart: 25 }, ting: [], ledd: [] },
    mat: ['gran'], maksKg: null, verktoy: ['kutt', 'strek', 'frihand', 'boks'], sone: [-9.5, 9, 9.5, 15], start: { ting: [del(dekke('H'), { merke: 'dekket', navn: 'Dekket' })], ledd: dekkfjaerer() }, mal: [{ type: 'rolig', merke: 'dekket', grader: 5, sek: 20 }], stjerner: [3, 1.2],
    losning: { ting: [del(dekke('spiss'), { merke: 'dekket', navn: 'Dekket' })], ledd: dekkfjaerer() } },

  { id: 'svevet', seier: 'Det svever.', navn: 'Uten å røre', kapittel: 'Maskiner', tekst: 'Brettet skal bære loddet uten å hvile på noe. Sett magneter i brettet og i bakken.',
    hint: ['To nordsider dytter hverandre bort. Sett én magnet i bakken og én i brettet, med nord mot nord.', 'Nord er rød. Dra for å velge hvor den peker, eller bruk knappen som snur den. Suger de brettet ned, må den ene snus.', 'Kraften vokser fort når de kommer nær hverandre. Sett dem rett over hverandre og så høyt i bakken som du kan.'],
    laer: 'Når to magneter er et stykke fra hverandre, blir kraften seksten ganger mindre om avstanden dobles, og derfor finner brettet selv høyden der det svever.',
    scene: { bredde: .8, g: 9.81, t: .01, mat: 'akryl', ting: [fast(boks(-.4, -.1, .4, 0)), ...[-1, 1].map(s => ({ ...fast(boks(s * .12 - .009, 0, s * .12 + .009, .3)), mu: 0 })), del(svevplate, { mat: 'akryl', merke: 'brett', navn: 'Brettet' }), lodd(0, .12, .5, .03)], ledd: [] },
    mat: ['akryl'], maksKg: null, verktoy: ['magnet'], sone: [-.105, -.05, .105, .118], start: null, mal: [{ type: 'svev', merke: 'brett', sek: 3 }], stjerner: [.25, .13],
    losning: { ting: [-.07, .07].flatMap(x => [mg(x, -.0112, .0112, 1), mg(x, .092, .0112, -1)]), ledd: [-.07, .07].flatMap(x => [fest2(x, -.0112), fest2(x, .092)]) } },

  { id: 'naalene', seier: 'Den kom opp.', navn: 'Nåler i taket', kapittel: 'Maskiner', tekst: 'Løft loddet på 40 gram opp til streken med ballonger. Pass på taket.',
    hint: ['Trykk på loddet, så knytes en ballong fast. Lappen sier hvor mye den løfter.', 'Med lang snor når ballongen taket lenge før loddet når streken.', 'Dra fra loddet og slipp ballongen rett over, så blir snora kort. To store er nok, men det finnes noe lettere.'],
    laer: 'En ballong løfter tyngden av lufta den skyver unna, og derfor løfter en som er dobbelt så brei, omtrent åtte ganger så mye.',
    scene: { bredde: 1.2, g: 9.81, t: .01, mat: 'gran', ting: [fast(boks(-.6, -.1, .6, 0)), fast(naaler), lodd(0, 0, .04, .042)], ledd: [] },
    mat: ['gran'], maksKg: null, verktoy: ['ballong'], sone: null, start: null, mal: [{ type: 'loft', merke: 'lodd', y: .6 }], stjerner: [.021, .0185],
    losning: { ting: [bal(0, .29), bal(-.33, .22, .132), bal(.33, .22, .132)], ledd: [tau([0, .078], [0, .102]), tau([0, .078], [-.212, .17]), tau([0, .078], [.212, .17])] } },

  { id: 'staalflyter', navn: 'Stål flyter', kapittel: 'Til sjøs', seier: 'Skip ohoi.', tekst: 'Stål er åtte ganger så tungt som vann og synker som en stein. Tegn noe i stål som likevel holder loddet tørt.',
    hint: ['En massiv stålklump går rett til bunns, så det er formen som må gjøre jobben.', 'Tegn en bunn under loddet og en side på hver side, som en skål. Da tar vannet lufta inni med på kjøpet.', 'Vannet bærer like mye som det vannet båten skyver unna, veier. Bredere og dypere bærer mer.'],
    laer: 'Et skip flyter når det skyver unna like mye vann som det selv veier, og derfor teller lufta inni skroget med.',
    scene: { bredde: 1.2, g: 9.81, t: .1, mat: 'staal', hav: { y: .3 }, ting: [fast(boks(-1.6, -.1, 1.6, 0)), lodd(0, .26, 3, .05)], ledd: [] },
    mat: ['staal'], maksKg: null, verktoy: ['strek', 'frihand', 'boks', 'kutt'], sone: [-.5, .06, .5, .56], strek: .008, start: null, mal: [{ type: 'flyt', merke: 'lodd', sek: 6 }], stjerner: [5.6, 4.1],
    losning: { ting: [del(skrog(0, .254, .42, .22, .006, .86))] } },
  { id: 'kulaibolgene', navn: 'Kula i bølgene', kapittel: 'Til sjøs', seier: 'Tørr og fin.', tekst: 'Bygg en båt av gran som frakter kula gjennom bølgene. Kula ruller dit båten heller.',
    hint: ['Med flat bunn ruller kula ut til siden, og da heller båten enda mer.', 'Gi kula en plass den alltid ruller tilbake til, midt i båten.', 'Høye sider holder bølgene ute, og et skrog som er spisst nederst, holder kula på plass.'],
    laer: 'Last som får rulle, drar båten videre over den veien den alt heller, og derfor surres alt fast før et skip går ut.',
    scene: { bredde: 1.2, g: 9.81, t: .1, mat: 'gran', hav: { y: .3, hoyde: .06, lengde: .8 }, ting: [fast(boks(-1.6, -.1, 1.6, 0)), { ...lodd(0, .345, 1.5, .045), form: 'kule', navn: 'Kula' }], ledd: [] },
    mat: ['gran'], maksKg: null, verktoy: ['strek', 'frihand', 'boks', 'kutt'], sone: [-.5, .08, .5, .58], strek: .02, start: null, mal: [{ type: 'flyt', merke: 'lodd', sek: 10 }], stjerner: [.6, .35],
    losning: { ting: [del(samle(planke(.01, [-.25, .44], [0, .29]), planke(.01, [.25, .44], [0, .29])))] } },
  { id: 'vasa', navn: 'Vasa', kapittel: 'Til sjøs', seier: 'Hun rir den av.', tekst: 'Krigsskipet Vasa er for tungt på toppen, og nå kommer vindkastet. Legg i så lite ballast du kan, uten at hun kantrer.',
    hint: ['Slipp først, og se hva et vindkast på 8 meter i sekundet gjør.', 'Vekt lavt nede vil alltid ned igjen når skipet heller. Legg stål i bunnen av skroget.', 'Jo lavere vekta ligger, jo mindre trenger du. Under kjølen veier hvert kilo mest, men da må det boltes fast.'],
    laer: 'Den ekte Vasa sank i 1628 etter 1300 meter, for vekta satt for høyt, og et vindkast var nok til å få kanonportene under vann.',
    scene: { bredde: 44, g: 9.81, t: 1, mat: 'staal', vist: .3, hav: { y: VASA.y }, vind: { stoff: 'luft', fart: 8 }, ting: [{ type: 'del', flate: vasaskrog(), mat: 'gran', merke: 'skip', navn: 'Vasa', uknuselig: 1 }], ledd: [] },
    mat: ['staal'], maksKg: null, verktoy: ['boks', 'strek', 'frihand', 'bolt', 'kutt'], sone: [-8, 3, 8, 13], strek: .5, verk: 'boks', start: null, mal: [{ type: 'rolig', merke: 'skip', grader: 40, sek: 16 }], stjerner: [28000, 20500],
    losning: { ting: [del(boks(-2.2, 8.4, 2.2, 8.98))] } },

  { id: 'stemden', navn: 'Stem den', kapittel: 'Klang', seier: 'Stemt.', tekst: 'Glasstaven klinger for høyt. Sag i den til den gir A4, tonen et orkester stemmer etter.',
    hint: ['Tonen følger med mens du sager. Prøv én strek på midten av undersiden, og se hvor nåla går.', 'Stoff på midten gjør den stiv. Tar du bort noe der, blir tonen dypere.', 'Ble den for dyp? Kapp litt av endene. Der er stoffet bare vekt, så uten det går tonen opp igjen.'],
    laer: 'Stoffet på midten gjør staven stiv og tonen høy, mens stoffet i endene bare er vekt, og slik stemmes stavene i et klokkespill.',
    scene: { bredde: .7, g: 9.81, t: .01, mat: 'glass', ting: [fast(boks(-.34, .14, .34, .17))], ledd: [] },
    mat: ['glass'], maksKg: null, verktoy: ['kutt'], sone: null, start: { ting: [del(boks(-.3, 0, .3, .034), { merke: 'stav', navn: 'Staven' })], ledd: stavTau(.165, .034, .14) }, mal: [{ type: 'tone', merke: 'stav', hz: 440, cent: 40 }], stjerner: [18, 7],
    losning: { ting: [del(uten(boks(-.3, 0, .3, .034), stembue(.12, .00865)), { merke: 'stav', navn: 'Staven' })], ledd: stavTau(.165, .034, .14) } },

  { id: 'marimbaen', navn: 'Marimbaen', kapittel: 'Klang', seier: 'To rene oktaver.', tekst: 'En rett planke skurrer, for den andre tonen er 2,7 ganger grunntonen. Få den til å bli akkurat 4 ganger.',
    hint: ['Panelet viser hvor høy overtonen er. Den skal fra 2,7× til 4× grunntonen, og det er to oktaver opp.', 'Skjær en bue under midten. Begge tonene synker, men grunntonen synker mest.', 'Buen kan være omtrent halvparten så lang som planken, og to tredeler så dyp som den er høy.'],
    laer: 'Slik er hver stav på en marimba skåret, og det er buen under som gjør at det låter som et instrument og ikke som en planke.',
    scene: { bredde: .7, g: 9.81, t: .04, mat: 'gran', ting: [fast(boks(-.34, .14, .34, .17))], ledd: [] },
    mat: ['gran'], maksKg: null, verktoy: ['kutt'], sone: null, start: { ting: [del(boks(-.25, 0, .25, .032), { merke: 'stav', navn: 'Planken' })], ledd: stavTau(.165, .032, .14) }, mal: [{ type: 'tone', merke: 'stav', forhold: 4, cent: 60 }], stjerner: [30, 12],
    losning: { ting: [del(uten(boks(-.25, 0, .25, .032), stembue(.3, .0193)), { merke: 'stav', navn: 'Planken' })], ledd: stavTau(.165, .032, .14) } },
];
