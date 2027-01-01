// Alt du kan prøve, på én side: et ekte bilde av hver ting, hva den heter, og én setning om hva du gjør der.
// Bildene ligger i bilder/ (m er mørkt, l er lyst) og er tatt av siden selv. Nederst ligger resten av forsøkene som små levende tegninger.
import { SKOLE } from './valg.js';
import { FORSOK } from './benk.js';
import { h } from './ui.js';

const forsok = id => a => a.kjorForsok(id), oppdrag = id => a => a.startOppdrag(a.oppdragene.find(o => o.id === id));
// De åtte det er best å begynne med. Resten ligger bak én knapp
export const BEST = { tur: 'Han går av seg selv. Tegn veien foran ham.', parade: 'Mus, elefant og måne. Hvem blir for tung?', sand: 'Bygg før floa kommer.', fyrverk: 'Tegn en form, og se den gå av.', duell: 'To bygger om kapp. Hvem mister lasten først?', bane: 'Tegn en bane, og kjør den.', laat: 'Tegn instrumentene, og spill på dem.', oppdrag: 'Små byggenøtter, og en ny hver dag.' };
// [bilde, navn, hva du gjør, åpne]
export const GRUPPER = [
  ['spill', 'Spill', [
    ['tur', 'Ut på tur', 'Han går av seg selv, og du tegner veien foran ham. 24 etapper, og en ny løype hver dag.', a => a.aapneTur()],
    ['parade', 'Bygg bro', 'Tegn en bro, og slipp dem løs. Mus, elg, bil, elefant og måne går over til den ryker.', a => a.aapneParade()],
    ['oppdrag', 'Oppdrag', a => `Bygg noe som holder, med så lite stoff som mulig. ${a.oppdragene?.length || 39} av dem, og ett nytt hver dag.`, a => a.ui.visKart()],
    ['sand', 'Sandslottet', 'Bygg i sand med bøtter, spade og drypp. Så kommer floa. Hvor lenge står flagget?', a => a.aapneSand()],
    ['bane', 'Berg-og-dal-banen', 'Tegn en bane i én strek, og kjør den. Fargen på skinna er kraften i setet.', a => a.aapneBane()],
    ['atom', 'Atomsmia', 'Se inn i metallet, der hver farge er et korn. Smelt det, smi det, og dra til det ryker.', a => a.aapneAtom()],
    ['krasj', 'Krasjtesten', 'Han ruller rett i veggen. Bygg det som gjør at han merker minst mulig.', forsok('krasj')],
    ['blikk', 'Hvor ryker den?', 'Tre ting om dagen. Trykk der du tror bruddet kommer, og gjett hvor mye den tåler.', a => a.aapneBlikk()],
    ['duell', 'Duell', 'To bygger samtidig, mot hverandre eller mot maskinen. Den som mister lasten først, taper.', a => a.ui.visDuellstart()],
    ['strikk', 'Strikkhopp', 'Velg strikken, og stopp så nær vannet du tør.', a => a.aapneStrikk()],
    ['stafett', 'Stafetten', 'Bygg én meter av maskinen, og send den videre til en venn.', a => a.ui.visStafettstart()],
    ['spagetti', 'Spagettibrua', 'Verdensrekorden er 443,58 kg. Hvor mye klarer din?', oppdrag('spagettibrua')],
    ['marsh', 'Marshmallowen', 'Bygg det høyeste tårnet som står, med en marshmallow på toppen.', oppdrag('marshmallow')]]],
  ['lek', 'Lek', [
    ['fyrverk', 'Fyrverkeri', 'Tegn noe på himmelen, og se det gå av i den formen. Lagre showet som film.', a => a.aapneFyrverk()],
    ['kjede', 'Kjedereaksjonen', 'Dytt til én ting, og la resten gå av seg selv.', forsok('kjede')],
    ['dalen', 'Dalen', 'Alt du klarer, blir stående her. Hver dag kommer det et uvær.', a => a.aapneDalen()],
    ['beist', 'Strandbeistet', 'Slipp det, så går det av seg selv.', forsok('beist')],
    ['bolge', 'Bølgen', 'Slå på noe, og se slaget løpe gjennom det, titusen ganger saktere.', a => a.aapneBolge()],
    ['elv', 'Lastens vei', 'Se lasten renne som en elv, helt ned til støttene.', forsok('elv')],
    ['bjeller', 'Bjelleklang', 'En sprettball som spiller på glasstaver.', a => a.spillBjeller()]]],
  ['lyd', 'Musikk', [
    ['laat', 'Lag en låt', 'Tegn instrumentene selv. Formen og stoffet bestemmer tonen.', a => a.aapneLaat()],
    ['dalkonsert', 'Dalen spiller', 'En konsert der byggverkene er instrumentene.', a => a.dalkonsert()],
    ['klangtun', 'Klangtunet', 'Spill med fingrene på klokker, glasstaver og en marimba.', a => a.klangtunet()],
    ['lese', 'Les i dalen', 'Lofi og en lykt for hvert minutt mens du jobber.', a => a.leseokt()]]],
  ['lag', 'Lag noe selv', [
    ['benk', 'Fri benk', 'Tomt bord og elleve stoffer, med motorer, magneter, vind og sjø.', a => a.ui.visBenk()],
    ['navn', 'Navnet ditt som bru', 'Skriv et ord, og se hvor mye det tåler.', a => a.ordbru()],
    ['heng', 'Heng den, snu den', 'Heng en kjetting fra taket. I speilet blir den en perfekt bue.', a => a.hengDen()],
    ['bilde', 'Fra et bilde', 'Ta bilde av en tegning på papir. Strekene blir til stoff.', a => a.ui.visFotostart()]]],
  ...(SKOLE ? [['regn', 'Regn', [
    ['oppgave', 'Lim inn en oppgave', 'Teksten blir til en bjelke, med utregningen linje for linje.', a => a.ui.visOppgavetekst()],
    ['ov', 'Øv til det sitter', 'Samme type oppgave med nye tall, dag etter dag. Hver gang du klarer den, får brua et spenn.', a => a.aapneOv()],
    ['eksamen', 'Eksamen', 'Blandede oppgaver på tid. Så blir svarene til ei bru, og karakteren står i nordlyset.', a => a.ui.visEksamen()],
    ['egen', 'Din egen bjelke', 'Skriv mål og laster, og se skjærkraft og moment mens du skriver.', a => a.regnEgen()],
    ['fagverk', 'Ditt eget fagverk', 'Tegn det, og få kraften i hver stav. Dra et snitt tvers gjennom.', a => a.aapneFagverk()],
    ['snitt', 'Tverrsnittet', 'Tegn enden av en bjelke, og se hvilken del av stoffet som gjør nytte.', a => a.aapneSnitt()],
    ['moment', 'Tegn momentet', 'Diagrammet du tegner, blir til en bjelke. Holder den, var det riktig.', a => a.aapneMoment()],
    ['regn', 'Regn først', 'Regn ut svaret på papir, og la bordet måle om det stemmer.', a => a.regn()]]]] : []),
];
// Forsøkene som allerede har et stort bilde, tas ikke med en gang til
const STORE = new Set(['bane', 'krasj', 'kjede', 'elv', 'bjeller', 'navn', 'heng', 'beist', 'krok']);
export const RESTEN = FORSOK.filter(f => !STORE.has(f.id));

// Første setning, og den neste også når den første er kort
const kortTekst = t => { const S = t.split(/(?<=[.?!]) /); return S[0].length < 38 && S[1] ? `${S[0]} ${S[1]}` : S[0]; };

let mer = false; // har du åpnet resten, er den åpen når du kommer tilbake
export function utforsk(app, lukk) {
  const lys = app.o.tema === 'lys', bilde = id => h('img', { src: `bilder/${id}-${lys ? 'l' : 'm'}.webp`, alt: '', width: 480, height: 300, loading: 'lazy', decoding: 'async' }), aapne = f => () => { // åpner det en skuff eller oppdragskartet, går krysset der tilbake hit. Det samme gjør Avslutt i det som fyller hele skjermen
    const topp = app.ui.kart.scrollTop; lukk(); Promise.resolve(f(app)).then(() => { const { ui } = app; if (!ui.skuff.hidden || !ui.kart.hidden) ui.fra = topp; else if (app.heng) app.heng.fra = topp; });
  };
  const kort = ([id, navn, tekst, f]) => h('button.ukort', { 'data-id': id, onclick: aapne(f) }, bilde(id), h('strong', {}, navn), h('small', {}, typeof tekst === 'function' ? tekst(app) : tekst)), alle = GRUPPER.flatMap(g => g[2]);
  const smaa = f => { const c = h('canvas', { width: 200, height: 132, 'aria-hidden': 'true' }); c._lag = () => app.mini(c, () => f.lag(app.font), { ramme: f.ramme, id: 'f:' + f.id }); return h('button.usmaa', { 'data-id': f.id, onclick: aapne(a => a.forsok(f)) }, c, h('strong', {}, f.navn), h('small', {}, kortTekst(f.tekst))); };
  const ekstra = { lag: [app.C?.klar && ['Tegn med ord', () => app.ordStart(), 'Si hva du vil ha, så tegner Claude det.']], regn: [['Ordboka', () => app.ordbok?.alle(), 'Slå opp ordene fra faget, med en tegning til hvert.']] };
  const del = (id, navn, ...inn) => h('section', { id: `u-${id}`, 'aria-label': navn }, h('h3', {}, navn), ...inn), G = [...GRUPPER.map(([id, navn, K]) => del(id, navn, h('div.ukorter', {}, ...K.filter(k => !BEST[k[0]]).map(kort)), ekstra[id]?.some(Boolean) && h('p.uekstra', {}, ...ekstra[id].filter(Boolean).map(([n, f, t]) => h('span', {}, h('button.lenke', { onclick: aapne(f) }, n), ' ', t))))), del('forsok', 'Forsøk', h('p.svak', {}, 'Ferdige ting å slippe løs, dra i og kutte i.'), h('div.usmaaer', {}, ...RESTEN.map(smaa)))];
  const hopp = h('div.uhopp', { role: 'group', 'aria-label': 'Hopp til' }, ...[...GRUPPER.map(g => [g[0], g[1]]), ['forsok', 'Forsøk']].map(([id, n]) => h('button', { onclick: () => document.getElementById(`u-${id}`)?.scrollIntoView({ behavior: app.ro ? 'auto' : 'smooth', block: 'start' }) }, n)));
  const rest = h('div.urest', { hidden: !mer }, ...G), n = alle.length - Object.keys(BEST).length + RESTEN.length, knapp = h('button.vanlig.uflere', { hidden: mer, onclick: () => { mer = true; rest.hidden = hopp.hidden = false; knapp.hidden = true; rest.querySelector('button')?.focus({ preventScroll: true }); } }, `Vis alt det andre (${n})`); hopp.hidden = !mer;
  const e = h('div.inn.utforsk', {}, h('section.best', { 'aria-label': 'Best å begynne med' }, h('div.ukorter', {}, ...Object.entries(BEST).map(([id, tekst]) => { const k = alle.find(k => k[0] === id); return kort([id, k[1], tekst, k[3]]); }))), knapp, rest); // de små tegnes først når de kommer til syne
  const S = globalThis.IntersectionObserver ? new IntersectionObserver(L => { for (const q of L) if (q.isIntersecting) { S.unobserve(q.target); q.target._lag(); } }, { rootMargin: '200px' }) : null; for (const c of e.querySelectorAll('canvas')) S ? S.observe(c) : c._lag(); return [hopp, e];
}
