# Bære eller briste: kontrakten mellom delene

**Hva det er.** Tegn hva som helst på et lysbord. Det blir ekte: tyngde, krefter, materiale. Du ser spenningen inni tingene som farger, slik ingeniører gjør med klar plast mellom to polarisasjonsfiltre. Blir spenningen for stor, sprekker tingen langs den veien den faktisk ville sprukket. Skjær vekk det som er svart (det bærer ikke), og gjør konstruksjonen lettere. Spill, verktøy og verksted i ett.

**Språk.** All tekst til brukeren er norsk bokmål, kort og vanlig. Kode, filnavn og felter som står under, er allerede bestemt.

**Teknikk.** Ren JavaScript-moduler uten byggesteg. Ingen nett-kall, ingen CDN. `lib/` har planck, polygon-clipping, delaunator, earcut og to fonter. Alt i SI: meter, kilo, newton, pascal, sekund. y peker opp. Alt må virke på 360 px bredde og med berøring, i lyst og mørkt tema, og uten lyd.

## Hvem eier hva
| Fil | Innhold |
|---|---|
| `src/geom.js`, `mesh.js`, `fem.js` | geometri, trekantnett, styrkeregning (ferdig, sjekket mot formler i `test/fasit.mjs`) |
| `src/materials.js`, `src/world.js`, `src/fordel.js` | materialer, verdenen, kreftene, brudd |
| `src/render.js`, `src/optics.js`, `src/lines.js` | tegningen |
| `src/sound.js` | lyd |
| `src/export.js` | STL, SVG, DXF, PNG |
| `src/app.js`, `src/tools.js`, `src/ui.js`, `css/`, `index.html` | appen |
| `src/missions.js`, `oppdrag/` | oppdragene |
| `src/store.js`, `src/claude.js`, `src/share.js` | lagring, Claude, deling |

Rør bare dine egne filer. Trenger du noe annet, si det i svaret ditt.

## Verdenen (`src/world.js`)
```js
import { World } from './world.js';
const w = new World({ bredde: 1.2, g: 9.81, t: .01 });  // bredde: hvor mange meter som er synlig, t: tykkelse på platene
w.add({ type: 'del', flate, mat: 'akryl', t? })          // noe som kan bøye seg og briste. flate = [ytterring, hull …] i verdenskoordinater
w.add({ type: 'fast', flate })                            // står bom fast (underlag, vegg, opplager)
w.add({ type: 'lodd', x, y, kg, form: 'lodd'|'kule' })     // uknuselig vekt, x, y er midten av bunnen (lodd) eller sentrum (kule)
w.add({ type: 'bil', x, y, kg, fart })                    // kjører mot høyre (fart < 0: venstre). x, y: midt mellom hjulene, på bakken
w.add({ type: 'presse', x, y, bredde, rate, maks, retning })  // presser med en kraft som vokser med rate N/s til maks. x, y: spissen
w.join({ type: 'bolt', x, y })                            // hengsler de to øverste tingene i punktet, eller tingen til veggen bak
w.join({ type: 'feste', x, y })                           // som bolt, men kan ikke rotere
w.join({ type: 'tau', a: [x, y], b: [x, y] })              // tar bare strekk
w.join({ type: 'tau', a, b, k: 900, lengde })              // ei fjær: et tau som også kan dytte. k i N/m, lengde er den slappe lengden
w.join({ type: 'bolt', x, y, fart: 2, maks: 40 })          // en motor: en bolt som går rundt med fart rad/s (positiv: mot klokka) og drar med høyst maks Nm
w.penn(x, y)                                              // en penn på en ting. w.penner = [{ id, t, l, sti: [[x, y] …] }]
w.settUtenpaa(true)                                       // delene går utenpå hverandre og støter ikke sammen (tannhjul griper likevel). World({ utenpaa: 1 })
w.step(dt)                                                // gå dt sekunder fram (kall med ≤ 1/30)
w.refresh()                                               // regn spenninger på nytt uten å gå fram (etter redigering i pause)
w.edit(del, [flate, …])                                   // bytt formen til én eller flere nye (i verdenskoordinater), fart og ledd følger med
w.remove(ting eller ledd)
w.pick(x, y, type?)                                       // øverste ting i punktet, eller null
w.grab(x, y), w.pull(x, y), w.release()                   // dra i noe. w.grip = {x, y, px, py, F} mens du drar
w.probe(x, y)      → { del, s1, s2, vinkel, vm, bruk } eller null   // hovedspenninger i Pa, bruk = andel av det materialet tåler
w.section(ax, ay, bx, by) → { del, N, V, M, pts: [{q, sn, st}], q0, q1, L, a, b } eller null
w.save() → JSON,  World.load(json) → ny verden
w.drain() → hendelser siden sist
```
**Ting** (`w.ting`, tegnes i rekkefølge): `{ id, type, flate, x, y, a, mat, t, kg }`. `flate` er i tingens eget koordinatsystem; `x, y, a` er plassering og vinkel. En `del` har i tillegg:
`fem` (se under), `s` Float32Array [sxx, syy, sxy] per punkt i Pa, `u` Float32Array [ux, uy] per punkt i meter (ekte størrelse), `ganger` (hvor mye bøyningen skal forstørres), `vis: {x, y, a}` (liten ekstra flytting så ting ser ut til å berøre hverandre når de bøyer seg), `bruk` (0–1, hvor nær brudd), `knekk` (last delt på knekklast for det svakeste staget i trykk, funnet med `fem.knekkform`: de bøyer synlig ut og gir etter når den når 1, sjekket mot Eulers formel), `rev` (øker når s og u endres).
**Punkt på skjermen:** p = (x_fem + ganger·ux, y_fem + ganger·uy), roter med a + vis.a, flytt med (x + vis.x, y + vis.y).
**`fem`:** `n` punkter i `x, y`; `el` med seks punktnumre per trekant (tre hjørner 0,1,2, så midten av kant 0–1, 1–2, 2–0), altså fire små trekanter: (0,3,5) (3,1,4) (5,4,2) (3,4,5); `edges` med [hjørne, midt, hjørne] per bit av randen; `ne` trekanter; `h` typisk trekantstørrelse. `fem` byttes ut når formen endres og kan deles av flere like ting: bufre per `fem`, ikke per ting.
**Bil:** tre ting med `type: 'kasse'` og `type: 'hjul'` (feltet `gruppe` er likt). **Presse:** én ting med `type: 'presse'` og `F` (newton nå), `maks`, `retning`, `bredde`.
**Ledd** (`w.ledd`): `{ id, type, x, y, a: ting, b: ting|null, fx, fy }`, for tau også `p: [x, y], q: [x, y], F, lengde`.
**Kontakter** (`w.kontakter`): `[{ x, y, fx, fy, a, b }]`, kraften på `b`.
**Hendelser:** `{ type: 'brudd', x, y, mat, sti: [[x, y] …], del, biter, grunn: { slag: 'strekk'|'trykk'|'flyt'|'knekking', sigma, grense, x, y, N, V, M, knekk, hakk: bool, lokal?: ett stag i en større form knakk ut }, kraft, smuler: [{x, y, r}], stier, laster, stotte: punkter som hviler på noe som står fast, mot: [[ting, punkt] …], traff?, stot? }`, `{ type: 'stot', x, y, F, mat }`, `{ type: 'knirk', x, y, bruk, mat }`, `{ type: 'ut', ting }`.

## Se igjen (`src/gjensyn.js`)
```js
const o = new Opptak();  o.ta(w)         // etter hvert w.step. Husker det siste halve sekundet, høyst 16 MB
o.brudd(hendelse, w)                      // det første bruddet. o.klar sier om det er noe å vise
const g = new Gjensyn(o, w, view, { ro }); while (g.lag());   // regner ut ett trinn av sprekken per kall
g.gaa(dt); const { verden, V, spiss, maks, akt } = g.bilde(); // tegn verden med kameraet V. akt 0: før, 1: sprekken, 2: etter
```
Sprekken følger veien hendelsen har i `sti`. For hvert trinn skjæres en smal åpning, og styrkeregningen løses på nytt med `laster`. Sjekket mot håndbokformelen for trepunktsbøying i `test/gjensyn.mjs`.
**Mens du skjærer:** har en del feltet `_ml` (lastene fra sist, i egne koordinater), regnes spenningen ut på nytt for den nye formen med en gang (`_forhand`).

## Materialer (`src/materials.js`)
`MATERIALER[id] = { id, navn, E, nu, rho, ft, fc, fy?, mu, sprett, farge: '#rrggbb', klar: 0–1, orden, lyd, kilde }`. `ft` strekkfasthet, `fc` trykkfasthet (positivt tall), `fy` flytegrense for seige materialer. `Kc` bruddseighet (Pa·√m): skarpe innvendige hjørner og sprekker vurderes med ekte bruddmekanikk (K mot Kc, kalibrert innen ±12 %), der et hakk regnes som laget med 1 mm radius. `grunn.hakk` er sann når det var et hakk som avgjorde. `orden` = hvor mange fargerunder fra uten last til brudd. `klar` = hvor gjennomsiktig det ser ut.

Stoffer med `variant` er bare for regneoppgaver, og de står ikke blant dem du tegner med: `KVALITETER` er S275 til S460, og `TREKLASSER` er C18, C24, C30 og limtre GL28c, GL30c og GL32c med karakteristisk bøyefasthet, uten sikkerhetsfaktorer.

## Tegningen (`src/render.js`)
```js
const r = new Render(canvas);            // WebGL2. Kaster en feil med norsk tekst hvis WebGL mangler
r.draw(w, view, o);                      // view = { cx, cy, k, w, h, dpr }: midten i meter, k = css-piksler per meter, størrelse i css-piksler
// o = { tema: 'mork'|'lys', filter: 0–1, natrium: bool, visning: 'lys'|'strekk'|'bruk', styrke: 1, kraftlinjer: bool, tid, ro: bool }
r.legend(canvas2d, o)                    // fargestripa: farge mot andel av bruddgrensen, for samme o
r.dispose()
```
`filter` 0 = kryssede filtre (svart bakgrunn, mørkt felt), 1 = parallelle (lyst felt). Mørkt tema starter på 0, lyst på 1, og brukeren kan vri fritt mellom.

## Utseendet
Et **lysbord med polarisasjonsfilter** i et prøvelaboratorium. Tre stoffer møtes: klar plast som lyser i spektralfarger, mørk grafitt med maskinerte kanter (det som står fast) og **messing** (lodd med inngravert vekt). Aksentfargen er **natriumgul** (#ffb21a på mørkt), lampen slike apparater ble brukt med. Mørkt tema er kryssede filtre: nesten svart, varmt, med fint målepapir. Lyst tema er parallelle filtre: hvitt lysbord der tingene er klare og kaster fargede skygger. Ingen lilla overganger, ingen neon-pynt, ingen glassmorfisme. Fargene i materialet skal være det sterkeste på skjermen, alt annet er rolig.
Font: `lib/schibsted.woff2` (Schibsted Grotesk, variabel 400–900) for tekst, `lib/martian.woff2` (Martian Mono, variabel) for tall og enheter.

## Oppdrag (`src/missions.js`)
```js
export const OPPDRAG = [ oppdrag, … ]                 // i rekkefølge
export class Runde { constructor(oppdrag, w); step(dt) → { status: 'gar'|'klart'|'feil', hvorfor, framdrift: 0–1, delmal: [{ tekst, ok, verdi }] } }
export function stjerner(oppdrag, kg) → 1|2|3
export function sjekk(oppdrag) → null | 'norsk feilmelding'   // tåler ukjente data fra andre
export function dagens(dato: 'ÅÅÅÅ-MM-DD') → oppdrag           // likt for alle samme dag, alltid mulig å klare
```
```js
oppdrag = {
  id, navn, kapittel, tekst,                    // tekst: én–to setninger om hva du skal
  hint: ['…'], laer: '…',                       // laer: én setning om ideen bak, vises når du har klart det
  scene: { bredde, g, t, mat, ting: […], ledd: […] },   // samme felter som w.add/w.join. Alt her er låst (laast: 1). merke: 'navn' på ting som målene peker på
  mat: ['gran', …], maksKg: 0.8 | null,         // hva og hvor mye du kan bygge med
  verktoy: ['strek','frihand','boks','sirkel','kutt','bolt','feste','tau'],
  sone: [x0, y0, x1, y1] | null,                // der du kan tegne
  start: { ting, ledd } | null,                 // ting du får utdelt og kan endre (ikke låst), f.eks. en kloss som skal gjøres lettere
  mal: [ { type: 'hold', merke, sek }           // tingen med merket må holde seg oppe (ikke falle mer enn 10 % av bredden) i sek sekunder, og stå i ro
       | { type: 'tone', merke, hz, cent }        // delen skal klinge i hz, innenfor cent. Eller forhold i stedet for hz: overtonen delt på grunntonen
       | { type: 'fram', merke, x }             // må passere x
       | { type: 'last', merke, N }             // pressa med merket må nå N uten at noe ryker
       | { type: 'brudd', x, y, r }             // noe må ryke innenfor sirkelen, og ikke utenfor
       | { type: 'hel' }                        // ingenting du har bygget, får ryke
       | { type: 'under', kg } ],
  stjerner: [kg2, kg3],                         // to og tre stjerner når du bruker mindre enn dette
  losning: { ting, ledd },                      // en løsning som er kjørt og klarer det (minst to stjerner)
}
```

## Lagring, deling, Claude
```js
import { Lager } from './store.js';   const L = await Lager.apne();
L.meg                                  // { navn } eller null
L.hent(nokkel), L.sett(nokkel, verdi)  // privat: framgang, innstillinger, egne byggverk (db i artefakten, ellers localStorage, ellers minnet)
L.byggverk() → [{ id, navn, tid, bilde }], L.lagreBygg({ navn, scene, bilde }) → id, L.hentBygg(id), L.slettBygg(id)
L.delt                                 // true når andre kan se det du deler
L.oppdrag() → [{ id, navn, av, tid, bilde }], L.delOppdrag(oppdrag, bilde) → id, L.hentOppdrag(id)   // felles for alle som har siden
L.toppliste(oppdragId) → [{ navn, kg, tid, meg }], L.meldInn(oppdragId, kg, scene)
import { tilKode, fraKode } from './share.js'   // scene/oppdrag ↔ kort tekst som kan limes inn hvor som helst ('BEB1.…', komprimert)
import { Hjelper } from './claude.js';  const C = await Hjelper.apne();
C.klar                                 // Claude er tilgjengelig i siden
C.forklar(hendelse, w) → { kort, lang }   // hvorfor brakk den. Virker alltid: regler først, Claude gir `lang` når den finnes
C.lagOppdrag(onske, framdrift) → oppdrag  // kontrollert med sjekk() og prøvekjørt før det leveres
C.tips(oppdrag, w) → tekst
```

## tone.js
`svingninger(fem, { antall, fast })` gir de laveste svingningene, `[{ lam, u }]` med ω² = lam·E/ρ. `klang(w, t)` gir `{ hz, modi, tau }` for en ting i verdenen og husker svaret til formen eller boltene endrer seg. `slag(t, klang, x, y)` sier hvor sterkt hver deltone svarer på et slag der. `note(hz)` gir `{ navn, cent }` med norske navn (H er hvit, B er svart). Lyden lages av `lyd.klinge(hz, tau, styrker, { okt, niva, pan })`.

## `src/heng.js`
`kjetting(p, q, L, lam, lodd, n)` gir `{ pkt, H, V, r }`: punktene til en kjetting med lengde L og lam kg/m mellom p og q, med lodd `[[s, kg] …]`. H og V er kreftene i p delt på g, r er hvor langt fra målet den endte (delt på L). `Heng` har tilstanden (`a, b, L, h, lodd: [{u, kg}], mat`), `regn()`, `steg(dt)`, `ned/flytt/opp` for hånda, `bygg({ rund })` som gir en `World` med buen (`merke: 'buen'`), og `tegn(…)`. Speilet ligger i y = 0, taket i y = `TAK`. `World({ vist })` demper hvor overdrevet bøyningen vises. `World({ fri: 1 })` holder ikke lasten på plass sidelengs, så rammer kan svaie over ende (`grunn.svai`). `world.svai(del)` gir `{ mu, x, kg }` for noe som står på flere bein, uten å påvirke noe.

## `src/plakat.js`
`plakat(app, { tema, overskrift, skala, verden, utsnitt })` gir et lerret på 827 × 1169 ganger skala. `fakta(app)` gir tallene og forslaget til overskrift.

## `src/lag.js`, `src/formverk.js`, `src/bokstaver.js`
`lag.js` er ren geometri: `finnBue(punkter)` gjør en frihåndsstrek til en perfekt sirkelbue eller ring, `fagverk(x0, y0, x1, y1, w, type, felt)` gir staver og knuter, `skrift(tekst, h, FONT, { sammen })` gir bokstaver som flater, `rundHjorne/rundInntil/rundAlle` runder hjørner (tangerer kantene, også kurver), `monster(flate, { type, rute, stoff, last, spar })` gir hullene i et mønster, `tannhjul(z, m, f)` gir evolventtenner og `inngrep(a, b)` vinkelen hjulet må stå i. En del med `tann: { z, m, f }` er et tannhjul: det er smurt og griper i andre hjul også når delene går utenpå hverandre.
`formverk.js` er verktøyene for alt dette. Hvert har `ned, flytt, opp, tegn` og låner magneten av `Verktoy`. `bokstaver.js` er omrisset av Schibsted Grotesk (SIL OFL), laget med fontTools, og hentes først når den trengs.

## `src/maskiner.js`
`strandbeist({ par, gaar, kg })`, `pumpejekk()` og `katapult()` gir ferdige verdener. `jansen(v, side)` gir punktene i beinet til Theo Jansen for vinkelen v på veiva.

## `src/vind.js`
`w.vind = { stoff: 'luft' | 'vann', fart }` setter i gang strømmen. `Vind` er en gitter-Boltzmann-løser (D2Q9, to avspenningstider og Smagorinsky) på et rutenett rundt benken. `sett(ting)` legger inn delene med fart og dreining, `steg()` går ett steg, og `krefter(n)` gir kraften på hver del som trykk og drag punkt for punkt. `Blaas` knytter den til verden: kreftene går inn i bevegelsen og i spenningsregningen, i vann kommer oppdriften i tillegg, og `kilder` er røykstripene som tegnes. Kreftene følger ½ρv², uansett hvor grovt rutenettet er.
Vinden går alltid 0,1 ruter per steg, så et bilde tar 2–7 steg. Går noe fortere enn rutenettet tåler, regnes resten av motstanden for seg.

## `src/sjo.js`
`w.hav = { y, hoyde, lengde }` fyller på vann: hvor høyt det står, og høyden og lengden på bølgene. `Sjo` tegner tingene inn i et rutenett og deler vannet i bassenger etter hvor trangt det er mellom dem. Bassenget som når kanten, er sjøen. Resten er rom (`rom`: `V`, `y`, `full`), med åpninger (`dorer`) som vannet renner gjennom etter høydeforskjellen. Trykket ρ·g·dybde summeres rundt hver ting og går inn i både bevegelsen og spenningen. `dytt(t)` retter kraften for hvert delsteg etter hvor mye oppdriften endrer seg når tingen flytter seg, ellers begynner alt å skjelve. `hoydeVed(x)` gir vannflata, `flate(rom)` radene som skal tegnes tørre.
Det du tegner, er tørt inni når du slipper det. Alt som flyter, ligger løst for anker, så det ikke driver ut av bildet. `sjo` og `vind` med luft kan stå på samtidig. Da begynner vinden ved vannflata.

Vannflata er også en streng med krusninger (`kr`): `_fortreng` lager bølger der noe går ned i vannet, og `hand = { x, y }` er hånda som drar i flata. `tort()` gir hvor tørt det er i hver rute, som en myk maske til tegningen.

## `src/avl.js`
`new Avl(scene, { maal: 'fram' | 'kast' | 'ro', antall, fro })` kjører kull på kull i lette verdener (`new World({ lett: true })`, bare bevegelse). `gaa(ms, steg)` regner litt av gangen, `prov()` prøver vinneren med spenning og brudd til slutt. `muter()` vrir hele tegningen mykt, så ledd og deler henger sammen, og sier nei til former som krysser seg selv, blir for store eller for tunge.

## `src/plast.js`
For materialer med `duktil` (hvor stor varig tøyning det tåler). `flyt(w, t, om2)` kalles etter hver spenningsregning: hvert punkt som er over grensen, glir litt i den retningen det blir dratt, og formen regnes på nytt med det som har glidd (`fem.solve(laster, om2, ut, glidd, Et)`). `glidd` har `NP` = 15 punkter per trekant, seks for visning og ni som regnes med. Når glidningen har flyttet noe, bøyer `boy()` selve formen: samme trekanter, nye plasser (`new Fem(null, nu, { som, x, y })`), så alt som hører til et punkt, beholder nummeret sitt. Boltene holder fast (`stille`), og det som står på, siger med (`folge`), ellers ville lasten falt ned på den for hvert steg. Høyst `VRI` radianer per bilde, og kortere steg når noe er i nærheten (`plass`). Sitter den fast i to bolter og ligger mot noe hardt, gjør `tvang()` glipa i bolten til kraft, så stålet bøyer seg i stedet for at bolten flytter seg. `slaa()` bruker energien i et slag til å bøye. `pakk()` og `pakkUt()` lagrer det stålet husker (nett, glidning og hardhet) sammen med formen, så samme last ikke bøyer det litt til for hver gang man bygger videre. Verdenen melder `{ type: 'flyt', del, grunn, … }` én gang per del, med de samme feltene som et brudd. I oppdrag med målet `hel` teller det som ødelagt. Etter `duktil` ryker den på vanlig måte.

## `src/stable.js`
`stabel(slag, x0, y0, x1, y1, s, g)` gir en liste med former, `vederlag()` klossene en steinbue må stemme mot, `kasse()` veggene rundt en haug med skiver, og `hengebru(a, b, s)` planker og bolter. Høyst `MEST` deler. `Bygg.stable(F, { mat, fast, bolter, ru })` setter dem inn på én gang, uten å regne dem mot hverandre. `ru: 1` på en del gir høy friksjon, som i hogde fuger. `Bygg.gjenta(ting, plasser, p, egen)` kopierer. `Bygg.frys()` gjør verdenen slik den er nå, til det du bygger på.

## Riv den (`app.riv`)
Slipper byggverket, setter ei kule i et tau til venstre for det (bare i verdenen som går, aldri i `S.bygg`), og regner etter noen sekunder ut hvor stor del av stoffet som står omtrent der det sto (`_staarIgjen`, som følger biter tilbake til delen de kom fra med `S.opphav`). Bøyd stål teller som falt. 60 % er nok til å prøve ei tyngre kule.

## `src/magnet.js` og `src/ballong.js`
Begge er kuler (`type: 'kule'`) med et merke: `mag: 1` eller `loft: 1` (og `farge`). Da følger lagring, deling, angre og flytting med gratis. `erLodd(t)` i `world.js` skiller dem fra ekte lodd.
- `magnetsteg(w, h, pl, siste)` kjøres i hvert lille tidssteg: sju dipoler per magnet når de er nær hverandre, og hver trekant i en ståldel blir en liten magnet. `magnetlaster` legger kraften på stålet inn i spenningen. `spon(x, w, view, lys)` tegner jernfilsponet. Nord peker langs `t.a`.
- `ballongsteg(w, h, pl)` gir oppdrift og luftmotstand, `smell(w, kontakter)` sprekker dem og sender hendelsen `smell`.
- Et stoff med `skjult: 1` (egget) kan ikke velges, teller ikke i vekten, og `rykk` er hvor mange newton et tau kan rykke i det.

## Bånd
`Bygg.baand(F, hengsler, ender, { mat })` lager korte biter (`G.bit`) med bolter mellom. Boltene har `lite: 1`: de tegnes ikke, og lasten deres fordeles på et mindre område. Er det flere enn tolv av dem, bruker verdenen færre runder per steg. Biter av gummi er `uknuselig`.

## `src/ord.js`
`beskjed(ønske, mat)` er teksten Claude får. `tolk(svar, bredde, mat)` gjør svaret til `{ navn, deler: [{ flate, mat }], ledd, b, h }` i meter med føttene på y = 0, eller kaster en setning. `prov(T)` slipper den på et tomt bord i to sekunder og gir `null` eller en setning om hva som gikk galt. `Hjelper.tegn()` i `claude.js` spør, prøver, og sender setningen tilbake én gang. `Bygg.sett(deler, ledd, x, y)` legger den på bordet. Knappen «Med ord» finnes bare på fri benk og bare når Claude er tilgjengelig. `test/svar/` er ekte svar.

## Oppdrag med maskiner
Målene `{ type: 'loft', merke, y }` (noe skal over en strek) og `{ type: 'kurv', merke, x0, x1, y1 }` (noe skal bli liggende mellom to vegger). `{ type: 'rolig', merke, grader, sek }` krever at noe vrir seg mindre enn et visst antall grader i vinden, og `poeng: 'grader'` gir stjerner etter hvor rolig. Til sjøs måles krengningen fra start. `{ type: 'flyt', merke, sek }` krever at noe holder seg tørt. `poeng: 'energi'` gir stjerner etter hvor mange joule fjærene er spent med. I oppdragene låses fagverk, rund av og mønster opp når man har klart det samme for hånd (`LAAST` i `app.js`).

## Det som er limt sammen, og boltene som skiller det igjen
Når `Bygg.leggTil` smelter noe sammen, husker delen formene den ble tegnet av (`t.former`, i delens egne koordinater, og med i `save()`). `Bygg.skille(t, p)` ser om punktet ligger inni to av dem, og gir gruppene `{ a, b }`, eller `null`. Ligger den ene nesten helt inni den andre, er det bare en strek som ble tykkere. Er punktet bare inni én form, men den er rund og punktet er nær midten, er det et hjul: det løsnes, og det andre får en arm fram til akselen (`nav`, `ore`). `Bygg.ledd` bruker `skill` når en bolt eller motor settes der, og motoren vrir alltid den minste av de to.

## `src/duell.js` og `src/duellspill.js`
`BRETT` er brettene, `brett(id, frø)` gir et vanlig oppdragsobjekt (`o`) og de to byggeområdene (`soner`). Venstre side er en nøyaktig, flyttet kopi av høyre, ikke et speilbilde, for da får de samme trekantnett og samme bru tåler like mye på begge sider. `maskin(id, P, nivå, side)` er flatene maskinen tegner. `Kamp` er dommeren: `steg(h)` etter hvert `w.step`, `brudd(e)` for hvert brudd, og `ut[side] = { verdi, hvorfor }` når en side har tapt. Den vet ikke noe om skjermen.
En sprekk er ikke et tap i seg selv. Det er loddet som avgjør, men faller det innen halvannet sekund etter sprekken, er det verdien da den sprakk som teller. Det står en vegg i midten, så det den ene mister, ikke river ned den andre. En utfordring er `{ duell: { id, fro, navn, verdi }, scene }` og går gjennom `tilKode`/`fraKode`; `motstander(r)` gjør den til flater på høyre side.
Hvert brett i `BRETT` har `prove`: `last` (lasten vokser), `skjelv` (bakken rister) eller `kule` (ei kule faller på taket hvert halvannet sekund, 1,4 ganger så tung hver gang). På «Egget» står et egg i et fast eggeglass, og den hvis egg ryker, har tapt. `ting`, `tapt` og `tall` er navnet i setninger, teksten når man taper, og hvor tallet står på brettet. En duell tar tre av de fem i `REKKE`, og `innst.duellbrett` husker hvor den neste begynner.
`Duell` i `duellspill.js` er turene, klokka og maskinen som bygger. `app.duell` er satt mens den varer, og `_nyScene` rydder den vekk. Den andres deler er `laast` mens du bygger, så de kan ikke sages i, og de teller ikke i vekten din.

## Mykt mot hardt
`World._gir(t, o, L)` er hvor mye en myk ting gir etter for et støt, og `_slag` deler støtet på det. Alt med E under 1e8 regnes som mykt, og tykkere er mykere.

## `src/demo.js`
`DEMO[verktøy]` er `{ f, d, t, r, v }`: det som var der, draget, trykkene, det du får, og det som forsvinner, i en rute på 200 × 90. `demo(v)` lager SVG-en. Alle verktøy i `GRUPPER` skal ha en, og `test/rettet.mjs` passer på det.

## `src/kjede.js`
`kjedereaksjon()` er scenen. `Kjede` teller: alt som ligger i ro etter .35 s, står på venteliste, og når noe av det flytter seg, er det neste ledd. `n`, `sek` og `front` (det siste som ble satt i gang, og det kameraet følger). `app.kjede` finnes bare på fri benk uten vind og sjø. `klokkeform(x, y, s)` er ei klokke, og en ting med `merke: 'klokke'` får `_slaatt` av verdenen når noe treffer den, også når slaget er over på en brøkdel av et steg. Målet `{ type: 'ring', merke }` er nådd når den blir truffet.

## `src/byggefilm.js`
`byggefilm(app, lagre)` spiller av angrehistorien (`steg(S)`, uten like steg) med `S._bruk`, og slipper til slutt. `app.bf` er satt mens den går, og et trykk eller en tast stopper den. `opptak(app, tittel)` tar opp bordet og det som er tegnet utenpå, og gir `{ blob, navn }`.

## `src/mann.js`
Sprellemannen er seks deler av materialet `leke` og fem bolter. `leke` er `skjult` (kan ikke velges, teller ikke i vekta, ingen farger) og har `treg`: `join` gir en bolt mellom to slike deler litt friksjon, så han står til noe dytter ham. Delene kjennes på `merke` (`mann`, `mann-hode`, `mann-arm`, `mann-bein`). Saga biter ikke på ham, og sletter du en arm, går hele mannen. `maal(w)` gir støtene siden sist: fartsendringen i brystet over en sekstidel, med tyngden lagt til, så 1 g er å stå stille. `t._maaler.storst` er det verste så langt. `tegn` maler ansikt, lue, knapper og støvler oppå, og ansiktet skifter når han faller og når det smalt. `krasjscene()` er både forsøket og oppdraget. Målet `{ type: 'mykt', merke, g, sek }` krever at han aldri kjenner mer enn `g`, og `poeng: 'g'` gir stjerner etter hvor mykt det var.

## `src/egenbjelke.js` og `src/egenvis.js`
`regn(o)` regner bjelken på papiret (opplager, V, M, spenning, nedbøyning) uten å røre verdenen. `bord(o)` bygger den samme bjelken med ekte lodd og gir `rader` med `maaling(w)`. `Egenpanel` viser de to ved siden av hverandre. De to veiene deler bare inndataene, så `test/egen.mjs` er en ekte kontroll.

## `src/profil.js`
`profil({ slag: 'ipe'|'heb', n })` og `profil({ slag: 'ror', D, t })` gir `A`, `I`, `W` og `h`, og `b`: tykkelsen et rektangel med samme høyde må ha for å få samme I. Bordet er like tykt overalt, så bjelken får `h` og `b`. Da er både spenningen ytterst og nedbøyningen rett, men ikke skjærspenningen i steget. Egenvekta legges på som jevn last, for arealet er et annet.

## `src/konk.js` og oppdrag med `hoyest`
Et oppdrag med `hoyest: 1` har ikke noe mål å nå, bare et tall som skal bli størst mulig. `poeng` er `baerer` (kilo, målet `{ type: 'mest', merke: 'presse' }`) eller `hoyde` (meter, målet `{ type: 'hoyt', sek }`). `stjerner` er nedre grenser, `skala` er lista `[tall, hvem]` på stigen, `kilde` sier hvor tallene er fra, og `minst` er den tynneste streken. `framgang[id].kg` er da rekorden, og størst vinner. `maksKg` sperrer Slipp. `Runde` setter marshmallowen på det høyeste punktet når den begynner, så den finnes aldri i det som lagres.

## Runden når det er for tungt
Med `runde.levende = true` (appen setter det når man har lov til å sage) blir status `tung` i stedet for `feil`. Runden går videre, og blir `klart` i det vekta er lav nok. Uten `levende`, i prøver og når oppdrag kontrolleres, er det fortsatt `feil`.

## Bolten ved en skjøt
`S.ledd({ type, x, y, som })` leter etter en skjøt innen `som` meter når punktet bare treffer én del. `somVed(p, som, slag)` gir planen (a har stoff i p, b får et øre dit), og `skille(t, p, som)` gjør det samme inni én del som er limt av flere former. `bare: 1` hopper over det og fester i veggen bak. Leddet får `som: 1`.

## Knekkformen fra forrige gang
`t._kf` husker holdepunktene (`a`, `b`, `fotter`) den ble regnet med, og bruker dem til neste friske søk. Et lite hopp i kontaktpunktene ga ellers et helt galt svar (0,09 ble 1,7).

## Krasjtesten på benken
`FANGERE` i `src/mann.js` er de ferdige delene, tegnet flatt med navet på bakhjulet i null. `app._vogna()` finner vogna ut fra de to hjulboltene, og `app.settFanger(id)` setter på, spoler og kjører. Beste resultat ligger i `innst.krasj`.

## Stafetten (`src/stafett.js`, `src/stafettspill.js`)
En stafett er `{ id, deler: [{ navn, knep?, inn, ut, ting, ledd }] }`. `inn` og `ut` er kula i porten: `{ y, vx, vy, w }`, og `ut` har også `sek`. Hvert bord er én meter bredt med porten i x = ±0,5. `oppdrag(inn, nr)` lager bordet som et vanlig oppdrag med `stafett: 1`, `fri: 1` (hele veggen er til å feste i) og målet `{ type: 'ut' }`. `ut(q, tid, w)` holder kula i 0,55 s, slipper den med farten sin og leser av når den går ut. Den brukes både av `Runde`, av maskinen og av bildet.

`inngang(u)` klemmer kula til det neste bord tåler. Det som er skrevet ned, er fasit: skiller fysikken seg litt fra maskin til maskin, begynner neste meter likevel likt.

Maskinen: `finn(inn, frø, brukt)` er en generator som prøver knepene i `SLAG` med lett fysikk først og ekte etterpå, og gir `null` mellom hvert forsøk så siden ikke henger. Et nytt knep er én funksjon som får kula og en terning og gir `{ d: [deler], l: [ledd], navn }`, tegnet på et bord som er 1,2 meter.

Det du tegner, får to usynlige fester (`type: 'feste', lite: 1`) av `skruFast`, og `losne` tar dem bort når delen får en bolt, et tau eller en motor.

## Berg-og-dal-banen (`src/bane.js`, `src/banespill.js`)
En bane er bare knutene: `{ P: [[x, y], …] }` i meter, der de tre første er `STASJON`. `kurve(P)` legger en naturlig kubisk spline gjennom dem og gir `{ x, y, s, th, k }` for hver kvarte meter, så krumningen er sammenhengende. `tur(K)` kjører vogna som en perle på en snor: kjettingen drar til første topp, og derfra bestemmer høyden, rulling og luft farten. Kraften i setet er `cos(th) + v²·k/g`.

`Glatter(P)` flytter knutene med gradienten av en straff for alt over 4,6 g og under −0,9 g, for krapp endring i krumning og for å gå langt fra det du tegnet. Ett `steg()` er noen millisekunder, så det kan vises mens det skjer.

`stolper(K)` setter en stolpe omtrent hver sjuende meter, der det er fritt ned. `belast(K, R, S, D)` fordeler toget og skinna på stolpen foran og den bak gjennom hele turen, og gir hvor mye hver får, hva den tåler (`taaler`: Euler for de lange, flytning for de korte) og når den første gir etter. Så lenge brukeren ikke har rørt tykkelsen, velges den så den verste er høyst 60 % brukt.

`Banespill` står i samme luke som `Heng` (`app.heng`): appen kaller `tegn`, `steg`, `ned`, `flytt`, `opp`, `treff` og `panel`, og lar resten være i fred. `bane: true` skiller dem. Koden er `{ b: [x, y, x, y, …] }` i centimeter.

## Vektløse deler (`uvekt`)
`new World({ uvekt: 1 })` lar tyngden dra i lodd og last, men ikke i delene (`setGravityScale(0)`). Spenningen regnes fra kreftene som virker, så egenvekta blir borte der også, uten noe unntak i `fem.js`. Brukes i Regn, i din egen bjelke når egenvekta ikke er med, og i fagverket på bordet. Lagres, deles og arves som de andre feltene i verdenen.

## Øv til det sitter (`src/ove.js`, `src/ovevis.js`)

Første gang er spørsmålene de vanlige. Når øvingen kommer igjen, velger `utgave(o, nr)` andre spørsmål på samme bjelke: `sted` (hvor momentet er størst), `skjaer` (største skjærkraft) eller `profil` (minste profil som holder). Den gir `[o, utg]`, og `utg` sendes videre til `tekst` og `sporsmal`.
`nyeTall(o, fro)` gir en bjelke av samme slag med andre tall: det som var midt på, er midt på, det som var likt, er likt, og tverrsnittet velges så den holder i omtrent tre av fire. `tekst(o)` skriver den som en oppgave, og leseren i `oppgavetekst.js` skal kunne lese den tilbake til de samme tallene. `sporsmal(o, valg)` gir svarene med steg, `les(s, enhet)` tar tall, enheter og regnestykker, og `vurder(sp, q, v, alle)` sammenligner et feil svar med de vanlige feilene (`feilgrep(o)`: hele bjelker regnet på den gale måten) og med følgefeil. Lista ligger i `innst.ove`: `{ id, o, snitt, ned, navn, bro, neste, nr }`. `etter(q, rent)` legger et spenn (høyst ett om dagen) og setter neste dag. `app.aapneOv(q | null, { mal, o })` åpner en, `app.oveta(o, valg)` legger til, og `app.oveklare()` er de som er klare i dag.

**Fagverk (`src/ovefag.js`)** har de samme funksjonene som bjelkene, og `ove.js` velger etter om oppgaven har `noder`. Svarene har fortegn: strekk er pluss. `sporsmal(T)` spør om støttene og tre staver, og viser veien dit: knute for knute når staven er nær, ellers et snitt.

**Tverrsnitt (`src/ovesnitt.js`, `src/ovesnittvis.js`)** er `{ tverr: 1, slag, fro }`: frøet gir målene gjennom `oppgave(fro, slag)` i `tverrsnitt.js`. De har de samme funksjonene som fagverkene. `bord(sp).vei(y)` er en verden der snittet ligger på en søyle `y` millimeter fra bunnen, og `tippet(w)` sier om det falt, og hvilken vei. `vei(panel, y)` snur snittet på bordet og bytter til den verdenen.

**Kraft på skrå:** en last kan ha `skra: { G, v, lodd, s }`. `F` er fortsatt den loddrette delen, så alt annet regner som før. `sporsmal` legger til den loddrette delen (`Fy`) og den vannrette støttekraften (`H`).

**Ut på tur (`src/gubbe.js`, `src/tur.js`, `src/turvis.js`)**: `gubbe.js` er sprellemannen på egne bein. Kroppen er en kapsel som ikke velter. `kikk` ser foran føttene én gang per steg og sier om han skal løfte foten (`t.steg`) eller bare gå opp en jevn bakke, `over` er filteret som gjør at han aldri dytter lave streker foran seg, og `gaa` styrer farten i hvert delsteg. Endrer du noe her, kjør `node test/tur.mjs tall`: det er lett å få ham til å snuble. `Tur` er bare regning og går i node: `fram(x)` lager løypa, `tegn(P)` gjør en strek `[x, y, bredde i H]` til stoff, `steg(dt)` er tida, og `_baere` legger vekta hans på de nærmeste støttene, fordi en tynn strek ligger an ved kanten av hullet og ikke ytterst. Alt måles i `H`, høyden hans. `aker` er akebakkene: `s` går fra `klar` til `venter` (han sitter på kjelken til noen kaller `dra()`), `ferd` og `ferdig`. På kjelken (`t.kjelke`) styrer `ake` i stedet for `gaa`: ingen motor, en tiendel av tyngden så hoppet kan ses, nesten ingen fart tapt i svinger (`slag` er rykket i H/s, og over `HARDT` faller han av), og hoppet følger kastbanen innen 5 %. Bakken har `fin: 1`, så skjøtene mellom de konvekse bitene ikke kjennes. Streker i en akebakke fryser fast i snøen (`_frys`, ledd av typen `feste`) og begynner under snøen (`_senk`). `porter` er steinportene: `tapper` går fra `henger` til `rister`, `faller` og `knust`, og istappen er ei usynlig kule på `ISKG` kilo, stilt så et tynt tak ryker og et tykt holder. `dorer` er steindørene: døra og skåla er to stive kropper som flyttes med samme fart hver sin vei, når det du har tegnet oppi skåla, er større enn `TUNG` (i H²). **Reisen** er 24 etapper i to deler (`DELER`) i `src/turbrett.js` (navn, blekk, hvor mye som må være igjen for sparestjerna, og hindrene). `new Tur(fro, { brett })` bygger en slik med `_bygg` i stedet for `fram`, legger ei hytte på slutten (`maal`), og er ferdig med `hvordan === 'hjem'`. Der er blekket det du har, uten påfyll. `stjerner` gir de tre. `node test/menneske.mjs brett` viser hvor ofte folk kommer hjem på hver etappe. Luene ligger i `LUER` i `gubbe.js` med hvor langt han må gå, eller hvor mange stjerner han må ha, for hver. `Turen` er en `app.heng` med `dekker: true`: bordet under tegnes ikke, og fargene i strekene males rett på lerretet fra spenningen i kanten av nettet. Alt lagres i `innst.tur`. Stjernene ligger der på navnet til etappen (`reise: { navn: [1, 0, 1] }`), så etapper kan flyttes. `runding(P)` i `tur.js` sier om en strek er en runding (`_ball`, en kule som ruller og veier noe) eller en stjerne. `turvis.opp` prøver stjernen på hele bevegelsen (`strek.R`), også det som ble tegnet etter at blekket tok slutt, og sender den rett til `_hendt`.

**Ballongen (`BALLONG`, `_ballong`, `_ballonger`, `slipp` i `tur.js`)**: en runding med snor (`snor(P)` finner sløyfa og halen, også tegnet nedenfra). Den venter med snora i hodehøyde. Han tar den når han går forbi, `han.svev` styrer farten i `gubbe.js`, og tyngden er av så lenge. Farten opp går jevnt fra `loft` til minus `loft` på `tid(r)` sekunder, så turen blir en bue på `rekkevidde(r)`. Et trykk, et hull i ballongen (istapper, dør) eller bakken slipper ham. `HINDER` har `juv`, et hull på over 4 H som er for bredt for en vanlig bro. `turvis.juv` avgjør når hintet vises. **Andre tegninger**: hjerte (`hjerte(P)`) og stjerne går av i formen (`_formr`, `skudd`), og en strek som krysser seg selv minst fem ganger på liten plass, blir en krusedull (`_krusedull`, tegnet med streken selv i `_krus`). Snøballer og krusedull sparkes foran ham (`_sprett`), så de aldri sperrer veien.

**Broer fryser fast (`_fryst`)**: det som har lagt seg til ro på bakken eller en stein, får ett eller to fester (`t.isp`). Da vipper den ikke opp når han går ut på enden. Kreftene regnes fortsatt som en planke på to kanter i `_baere`, og for det som er frosset fast, bærer snøen der streken ligger lavere enn .38 H over bakken. Bildet står stille mens du tegner (`_kamera`), og tida går på .62 de første 2,6 sekundene av en strek (`_haster`).

**Vinternatta (`src/forside.js`)**: `Forside` tegner på `#natt`, et lerret mellom bordet og `#over` som blandes med `screen` (mørk) eller `multiply` (lys). `app._nattmodus` velger: `hjem` på forsiden (snø, hytte, sprellemannen i kroken med `han`), `benk` bak oppdragene (bare himmel, dempet, og `snokant` på alt som ligger fast), eller ingenting (fri benk, hav, vind, duell, og når «Tall for den nysgjerrige (MPa og grader)» er på). Alt med `flate` stanses ut av natta med formen det vises med (`_synlig`), så svart i glasset fortsatt betyr at det ikke bærer. `feire(n)` sender opp raketter. På forsiden er alt utenfor kroken himmel å tegne på: `ned`, `flytt` og `opp` tar streken, og `_fyret` lar den gå av i samme form. Er fanen treg, tegnes himmelen sjeldnere, aldri utstansingen.

**Skolestoffet** er skjult bak `SKOLE` i `src/valg.js`. Prøvene for det åpner siden med `?skole`.

**Atomsmia (`src/atom.js`, `src/atomvis.js`)**: `Atomer` er bare regning og går i node. Lengden er avstanden mellom to naboer i ro, massen er ett atom, og energien er styrken i én binding. Kraftloven er V = 4((s/r)^2p − (s/r)^p) med p = 4 (seigt) eller 6 (sprøtt), kuttet der den er null, så energien er bevart. `steg(m)` er m små steg med Verlet, og hvert femte går varmen ut mot `T0` med farten `g`. `form` er støpeforma, `bord` er ambolten, `slag` er hammeren, og `dra()` gjør endene til klør. `les()` gir strekket og spenningen siden sist. `se()` teller naboer (5 og 7 er feil i krystallet) og finner retningen (`re`, `im`), `spenning()` jevner kreftene ut over naboene. `Atomsmie` er en `app.heng`. `VANLIG` er styrken til en støpt og bråkjølt stav, og alt i panelet er ganger den. Endrer du kraftloven, må `smelt`, `s` og `VANLIG` måles på nytt (`node test/atom.mjs tall`).
**Figurene i øvinger og eksamen:** `t.gjemt` på en ting gjør at den ikke tegnes (tauet og boltene dens heller ikke), og `t.paa` er teksten på et lodd (tom for ingen). `stottetegn` i `ovevis.js` tegner fast støtte og rulle som i lærebøkene. En last i en knute med en stav rett under blir ei pil ovenfra (`ovenfra` i `ovefag.js`).
**Sandslottet (`src/sand.js`, `src/sandvis.js`)**: `Sand` er bare regning og går i node. `s` er sand eller ikke, `w` er hvor våt, `los` er det som faller, `od` er hvor langt det er til noe som bærer, `P` er vekta på ruta. `steg(1/60)` gjør alt: `fall`, `topper` (`b` er høyden uten hull, `tak` er toppen), `sjo` (grunt vann med dybde `h` og fart `u`), `slit` og hver tredje gang `stabil`. `sum()` skal alltid være lik `sum0`. `flo(sek)` er floa, lik for alle. `Sandslott` er en `app.heng` og tegner i skjermpunkter med `maal()`, ikke med kameraet.

**Eksamen (`src/eksamen.js`, `src/eksamenvis.js`)**: `lag(id, fro)` gir oppgavene, `rett(sp, i, svar)` gir 1, ½ eller 0 for ett svar, og `sensur(e)` gir poeng, karakter og hvor mye som mangler til neste. `O.folgefeil(d)` sier om et galt svar bare skyldes noe lenger oppe. En eksamen er `{ id, fro, i, brukt, svar, levert? }` i `innst.eksamen`, og karakterene ligger i `innst.eksamener`. `Eksamenspanel` er `regnO.panel` og har `slippknapp()`, som får den store Slipp-knappen. `Sensur` er en `app.heng`. Endrer du en mal i `ove.js`, gir gamle koder andre oppgaver.

**Øvingsbrua (`src/juv.js`)** står helt vest i Dalen når det finnes øvinger. `innst.ovebru` er spennene `{ f: 13 tall fra 0 til 1 (`momentform(o)`), navn, dag }`, og `innst.dalbru` er hvor mange som var der sist, så nye spenn faller på plass når du kommer. `app.aapneDalen('bru')` går rett dit. `Juv` har `bakke(x, base)`, `bak()` og `foran()` på hver sin side av bakken, `spennVed(x, y)` og `slaa(i)`.

## `src/oppgavetekst.js`
`lesBjelke(tekst)` leser bjelker på norsk og engelsk uten å spørre noen. `beskjed(tekst)` er det Claude får, og `kontroller(json)` er den samme kontrollen for begge: alt utenfor grensene blir til en `TekstFeil` med en setning man kan vise. Er noe antatt, står det i `antatt`. Handler teksten bare om et snitt og et moment (T, I, U, rør, eller rett og slett «100 x 200 mm»), er det `lesTverrsnitt(tekst)` som svarer, og da åpnes Tverrsnittet. Oppgaveteksten er skrevet av andre, så Claude får beskjed om å behandle den som tekst, og svaret kan aldri bli til annet enn tall.

## Ditt eget fagverk (`src/fagverk.js`, `src/fagverkvis.js`)
Et fagverk er `{ rute, noder: [[x, y]] i meter, staver: [[i, j]], stotter: { i: 'fast'|'rulle'|'vegg' }, laster: [{ n, F, v }] }`. `regn(T)` gir `slag` (`tom`, `mekanisme`, `bestemt`, `ubestemt`), `S` per stav, `K` per støttekraft i `R`, og for en mekanisme `gang`: bevegelsen som ikke strekker noen stav. `steg(r)` løser knutene i en rekkefølge der det aldri er mer enn to ukjente, `snitt(r, a, b)` deler det, og `snittsteg` regner med moment om punktet der de to andre stavene møtes. `bord(r)` bygger det samme i akryl, forminsket, med lodd i samme forhold, og måler normalkraften på tvers av hver stav. `byggfeil(r)` sier hvorfor det ikke går. Skjermen står i luka `app.heng` og regner i ruter, ikke meter.

## Hvor ryker den? (`src/blikk.js`, `src/blikkvis.js`)
`MALER` er femten slags konstruksjoner. Hver får en terning og bygger en verden der alt henger på ett lodd. `REKKE` er de som er prøvd på forhånd: de ryker på samme sted (2 cm) og ved samme last (8 %) enten loddet vokser fort eller sakte. Tre om dagen, og lista begynner på nytt når den er brukt opp. Endrer du en mal, må lista prøves på nytt, for frøene gir da noe annet. `ryk(B)` er prøven uten bilde. Bruddet i appen er det samme som i «Til den ryker».

`regnO` kan ha fire felt til: `panel` (tegner sitt eget panel i `#regn`), `hand` (`ned`, `flytt`, `opp`, `avbryt`, `sveve`, `borte`: får det hånda gjør i stedet for verktøyet), `tegn(x, S, T, V)` (oppå bordet) og `brudd(e, kg)` (får svaret fra «Til den ryker» i stedet for kortet).

## To bolter tett sammen
Sitter to bolter nærmere hverandre enn 18 % av tingen, regnes de som én innspenning når knekkingen skal finnes (`_holdere`). Holdt igjen i to punkter alene ble hver liten regnefeil mange ganger større ute i enden, og ei tynn ramme kunne knekke ut av nesten ingenting.

## Strikkhopp (`src/strikk.js`, `src/strikkspill.js`)
`hopp(o)` regner hele hoppet på forhånd: en rad per 1/120 s med `[t, x, y, vx, vy, F, strekk]`. Bildet er en ren funksjon av raden, så tida kan gå sakte uten at noe endrer seg. `papir(o)` er energiloven uten luft. Rykket i g kommer bare an på tykkelsen: 1 + √(1 + 2EA/mg). `runde(frø)` gir fem hoppere, og dagens frø er datoen.

## Avkapp mens det står
`Runde._avkapp` følger de bitene som er sagd av etter Slipp. Henger en bit ikke lenger sammen med noe som bærer lasten (kontakt eller ledd) på .35 s, får den `avkapp`, og `w.masse()` hopper over den. `runde.kapp` er id-ene, og `spol()` tar dem ut av byggverket.

## Tegn momentet (`src/moment.js`, `src/momentvis.js`)
Et stykke er `{ a, b, c, d }`: verdien i hver ende, buen på midten og hvor skjev buen er (`verdi(d, u)`). Under jevn last er `d` null. Under en trekantlast har stykket i `O.S` også `dq`, som er hvor mye lasten vokser over det: momentet er da av tredje grad, og skjærkraften en bue. Krefter oppover, og støtter som må holde igjen, ligger som `vri` med `F` på delen, og `last()` skalerer dem sammen med tyngden.
`oppgave(type, frø)` eller `sett(o)` (støtter og laster som i «Din egen bjelke») gir `{ o, r, K, S, topp, maks, hopp }`. `r` er `regn(o)`, `K` er knekkpunktene, og `S` er de sanne stykkene mellom dem: `{ x0, x1, q, a, b, c }` med momentet i hver ende og pilhøyden på midten (`q·l²/8`). Det du tegner, er en liste `D` med `{ a, b, c }` eller `null` per stykke. Tegner noen to rette streker der det skulle vært en bue, får stykket også `knekk: [u, verdi]`, så den gale formen blir stående og blir dømt.

- `tolk(O, D, P)` gjør en frihåndsstrek om til rene stykker med minste kvadrater. Nesten rett blir rett, og nesten null blir null.
- `profil(O, D)` er høyden i hvert punkt: `h = √(6 · 1,2 · |M| / (b · σ))`. Der momentet er null, blir den aldri tynnere enn 0,36 av det tykkeste, for skjærkraften skal også fram. Overgangene er myke, for et hakk samler kreftene.
- `bord(O, P)` er verdenen, og `last(w, del, f, pl)` legger på en del av lasten ved å endre tyngden. `f = 1` er lasten i oppgaven.
- `dom(O, D)` gir `form` (0–100, alt i ett), `ren` (formen når størrelsen er tatt bort), `stor` (hvor stort diagrammet er, der 1 er riktig), poengene `formP` (av 40) og `storP` (av 30), og hvor mye den vil tåle. De siste 30 poengene er lasten. `snudd(O, D)` er strekningene der fortegnet er feil, og hvor stor del av diagrammet de er. `rad(O, D)` gir høyst to råd med regnestykket fra den enden der det er kortest.

**Skjærkraften:** `oppgave(type, frø, 'V')` har de samme feltene, men stykkene er skjærkraften: flate uten last, skrå under jevn last, og et hopp ved hver kraft. `felt(O)` deler bjelken i ruter, og `skrastag(O, D)` gir tykkelsen i hver rute, `t = 1,2 · V / (sin α · b · f)`, og hvilken vei staget heller. `bordV(O, D)` er fagverket med ledd i alle knuter. Uten `D` mangler skråstagene. Gurtene og stenderne er laget så sterke at det alltid er et skråstag som gir seg først. I `momentvis.js` er `sg` −1 for skjærkraften, for den tegnes med pluss oppover.

Regneoppgaver som styrer seg selv, kan gi `regnO.steg(dt)` (før hvert steg i verdenen) og `regnO.knakk(e)` (første brudd).

**Styrken nær en last (`world.js`):** formelen er for streng rett under en konsentrert last, så strekk der teller mindre. Det gjelder bare når trykket fra lasten er stort mot spenningen. Før gjaldt det alltid, og da tålte en utkraget bjelke med en rad lette lodd 1,7 ganger for mye.

## Lastens vei (`src/elv.js`)
Den loddrette delen av kreftene i et stoff er et strømningsfelt: v = −σ·d, der d er retningen «ned». Likevekt sier at feltet ikke har kilder inne i stoffet, så alt som går inn under lasten, må ut i støttene. `new Elv(w, { antall, hale, terning })` leser `t.laster` og `t._s`. `kart()` finner kilder, avløp (`ut`) og overganger mellom deler, én gang per steg i verdenen. `steg(dt)` flytter dråpene, `linjer(n)` gir hele strømlinjer, og `tegn(x, sk, k, T, lys, ro, { slor, tall, tykk, n })` tegner. Med `ro` tegnes linjene stille.

- En dråpe starter på en liten ring rundt lasten, trukket etter hvor mye som renner ut gjennom ringen akkurat der.
- Ved et avløp går dråpen ut med sannsynligheten `_del`: ved en knute med en tynn vaier renner det meste forbi.
- Spenningen er regnet i et rutenett, og retningene er litt unøyaktige. Kraften i støttene er mye sikrere. `_forMange` holder derfor igjen dråper på veier til støtter som har fått for mange.
- Lukkede sløyfer er ekte. De viser et stag som bøyer seg uten å føre last videre. Dråper som går i ring, byttes etter ni sekunder.
- Egenvekta er med i støttekreftene (prosentene), men har ingen egne dråper.

`app.settElv(ja)` slår den av og på (`app.rennende`), og hver ny scene slår den av. Et forsøk med `elv: true` starter med den på. `kjorForsok('elv')` er en tur: brua, steinbuen, haugen og så benken, med en knapp i meldingen for hvert steg. På brua ligger en liten oppgave (`app.elvMal`): del elva likt, og så 60 mot 40. Den godtas når loddet står fritt i 0,7 s og andelen er innenfor 1,5 prosentpoeng.

## Dalen (`src/dalen.js`, `src/dalenvis.js`)
`iDalen(o)` sier hvilke oppdrag som har en tomt: de som skal holde noe oppe, og ikke har motor, vind eller sjø. `Hus(M, o, egne, gulv)` er ett byggverk i sin egen verden: `ro()` kalles til det gir `true` (loddene er satt ned, pressa trykker fullt, bilen har stoppet midt på brua), og så `uvaer(F)` til det gir `{ holdt, f, brudd }`. Uværet øker tyngden i verdenen (`w.g`), så også egenvekta blir med. `f` er den største økningen før det ga etter, altså sikkerhetsfaktoren. `uvaer(dag)` er dagens F og navn, likt for alle.

Det du sist klarte et oppdrag med, lagres som `dal-<id>`. Finnes det ikke, brukes `oppdrag-<id>` (det du holdt på med), og ellers `o.losning`. Hvert byggverk tegnes av den vanlige tegneren og klippes ut langs kantene med et maskelerret (`_bilde`), så landskapet er vanlig 2D bak og foran. `VOKSER` er det dalen får når du har bygd så mye (snømann, juletre, tog, skiheis, kirke), og `innst.dalhar` husker hva du alt har sett. `innst.dalen` er dagens dom, og `innst.dallogg` de siste fjorten.

**Folk på bruene:** `gangvei(hus, a, s)` leter langs overflata fra den ene faste bredden til den andre, og gir veien som punkter i dalens mål, eller `null` når det er et hopp, en bratt bakke eller ikke noe luft under. Loddet teller ikke med, for det går de forbi. `Dalen._vei(q)` legger en trapp foran hver bredd, og `_gaa(p, dt)` flytter folk. Snøen venter til alle er av brua (`_stormsteg`), og ei bru som har gitt seg, er stengt til den står igjen.

## Ytre momenter og treghet
En del kan ha `vri: [{ x, y, M, w }]` i egne koordinater. Det er et ytre moment (pluss er mot klokka), og med `F: newton` er det en kraft rett opp. Begge settes på i løpet av et halvt sekund og følger biten det sitter i hvis delen ryker. `treg: n` gjør en del n ganger tregere uten at den blir tyngre. Sammen med at ingenting spretter i verdener med `uvekt` eller `treg`, gjør det at en lett bjelke under tunge lodd ligger i ro.

## Fasiten for det som regnes
`test/bjelkefasit.mjs` summerer bjelken i små biter og sammenlikner støttekrefter, største moment og nedbøyning. Så slår den inn hvert regnestykke i utregningen med tallene som står der. `test/fagverkfasit.mjs` ser på likevekten i hver knute og løser hver likning på nytt. Mellomsvar vises derfor med fire eller fem sifre. Rund aldri av til tre der tallet skal brukes videre.

## Lim inn en oppgave
`test/formuler.mjs [frø] [antall]` lager oppgavetekster av tilfeldige ledd, med fasit. Et feil svar uten varsel skal aldri forekomme. Når en ny skrivemåte skal forstås, legges den inn der først.
`lesBjelke(tekst)` gir `{ type, o, antatt, gjettet, ukjent, biter }`. `biter` er hele teksten delt i `[tekst, '' | 'brukt' | 'ukjent']`. Alt med tall og enhet som ikke ble brukt, er `ukjent`, og `gjettet` er setninger om det teksten ikke sa. `merk` er opplysninger, for eksempel at bjelken er speilvendt. Alt som leses, vises først som en skisse og en liste (`src/skisse.js`), og settes ikke opp før du har sagt at det stemmer. Rekkefølgen er: tverrsnitt, støtteslag, steder med navn (`rel`, `ende`), lengde, støtter, laster. Hvor en last står, regnes ut til slutt (`xAv`), når alle punktene er kjent. `test/oppgaver.json` har tekstene og fasiten. `NEI` er typene som får et nei med en grunn. Claude spørres bare når det som ble lest her, er usikkert.

## Laster som ikke er like hele veien
En fordelt last i «Din egen bjelke» er `{ q, x, x2 }`, eller `{ q, q2, x, x2 }` når den går jevnt fra `q` i `x` til `q2` i `x2`. `regn(o).D` har begge slagene som `{ q, q2, x, x2, k, Q, midt, jevn }`, der `k` er stigningen per meter, `Q` hele lasten og `midt` tyngdepunktet. På bordet blir den til en rad lodd som øker i størrelse, og hvert lodd står i tyngdepunktet av sin del. «Tegn momentet selv» er skjult når det er en trekant med, for der er diagrammet en tredjegradskurve.

## Tverrsnittet (`src/tverrsnitt.js`, `src/tverrsnittvis.js`, `src/snittekst.js`)
Et snitt er `{ R: [[s, x0, y0, x1, y1], …] }` i millimeter, y oppover. `s` er 1 for stoff og 0 for hull, og det siste rektangelet gjelder der de dekker hverandre. `mal` og `v` følger med når det kommer fra en av de seks ferdige formene. `baand(R)` deler det i vannrette bånd, og det er de som blir delene i utregningen, så et T-snitt alltid blir to deler. `regn(d)` gir `A`, `yT`, `xT`, `I`, `Iy`, `Ixy`, `o` og `u` (fra tyngdepunktet til topp og bunn), `c`, `W`, `biter` (løse biter, må være 1), `skjev` og `stiv` (målt mot en firkant med like mye stoff). `steg(d, M)` er utregningen, `omrisset(R)` er kantene som ringer, og `dom(d)` er utfordringen. Alt utenfra går gjennom `vask()`.

Skjermen er en `app.heng`. Bjelken bakover er noen hundre skiver tegnet bak hverandre i ett lerret, og bare på nytt når noe er endret. Fargen er `skala()` fra `optics.js`, så den er den samme som på bordet. Bøyingen er overdrevet, men i riktig forhold mellom snittene.

`styrke(r, M, m)` måler strekk mot `ft` og trykk mot `fc` hver for seg, og `kap` er momentet som bruker opp alt. `oppgave(frø)` lager en øvingsoppgave, `lesSvar()` tåler «17,4 · 10^6» og «1741 cm4», og `tips()` kjenner igjen svaret du får når du har gjort en vanlig feil.

I en bjelke er snittet `prof: { slag: 'snitt', R }`. På bordet får bjelken høyden til snittet og den tykkelsen som gir samme `I`. Er det lengre ut til den ene kanten, ganges den målte spenningen med `ytterst`, for bordet er alltid likt oppe og nede. Styrken på bordet skaleres samtidig, så den ryker ved den lasten papiret sier. `snittAv(tekst)` finner formen og målene i en oppgave, og `lesTverrsnitt(tekst)` tar oppgaver uten noen bjelke i.

## Oppgaveleseren: områder, navn og vakta
`omraade()` finner hvor en last ligger («mellom punktlastene», «den midterste tredjedelen», «de 2 første meterne fra B», «resten»). Står det et stedsord igjen som ingen har brukt, blir det rødt, heller enn at lasten stille legges over hele bjelken. `o.navn` er oppgavens egne støttebokstaver, og `stnavn(o)` i `egenbjelke.js` brukes overalt der de vises. Aluminium og limtre finnes bare til å regne med. `stottebokstaver()` finner hvilke punkter som er støtter, og et punkt som er plassert uten å bli brukt til noe, gir et varsel. `faktorer()`, `stolpe()` og `skraaKraft()` skriver om teksten før den leses, og sier hva de gjorde. `spurt` er det oppgaven spør om et bestemt sted.

## Ordboka (`src/ordbok.js`)
`ORD` er en liste med `{ id, navn, re, t, tegn(p) }`. `t` er forklaringen (én til tre korte setninger), og `tegn` får en `Blyant` på 240 × 104 med `kropp`, `pil`, `bue`, `lodd`, `stotte`, `vegg` og `ord`, og `p.t` er sekunder. `re` er slik ordet står i løpende tekst. Uten `re` finnes ordet bare i lista.

`Ordbok.merk()` går gjennom avsnittene i panelene (`DER`, `MED`) hver gang noe er lagt til på siden, og gjør det første treffet av hvert ord i hvert panel til en `button.ord`. Høyst to i hvert avsnitt, aldri inne i knapper, lenker, overskrifter eller `[data-uord]`, og aldri i noe som skrives om hele tiden. Teksten er den samme etterpå, så `textContent` kan leses som før. Skal et nytt ord inn, holder det å legge det til i `ORD`. `node test/ordbok.mjs` prøver at alle tegningene tegner og beveger seg.

## Fjorden (`src/fjorden.js`)
`iFjorden(o)` er oppdragene med sjø. De ligger etter tomtene i `Dalen.tomter`, med `skip: true`. `skipsramme(o, egne)` gir utsnittet, målestokken og hvor høyt skipet ligger. `SkipHus` arver `Hus`, men uværet er et annet: tyngden står stille, for blir alt tyngre, blir vannet det også, og da flyter skipet like høyt. I stedet vokser bølgene til `bolge(o, f)` meter, og vinden tar `f` ganger så hardt. Stegene er alltid 1/60 sekund, så det samme skipet får det samme svaret på alle maskiner. Svaret har `hva: 'vann'` eller `'kantret'`.
`Fjord` tegner i to lag: `bak()` er flata innover mot fjellet, med nordlyset speilet, og `foran()` er snittet gjennom vannet. `masker()` spør sjøen hvor det er tørt og vått inni skroget, så det tørre viskes ut av vannet. Når et skip er i uvær, følger vannflata rundt det skipets egen sjø, så bølgene du ser, er de samme som dytter på det.

## Dalen spiller (`src/orkester.js`)
`staver(w)` gir de tre største delene i et byggverk med tonen (`m0`), det beste stedet å slå (`p`) og deltonene (`del`: forhold til grunntonen, styrke, sekunder ved 440 Hz). Forholdene kommer rett fra `klang()` i `tone.js`. To ting er pynt: tonen flyttes til den i melodien, og den får henge lenger enn stoffet ville latt den (`HENG`). Deltoner som ligger tett på grunntonen, dempes så tonen blir klar.
`Orkester` deler byggverkene i grupper som får plass i bildet, og hver gruppe får like lang tid. `Musikk._konsert()` skriver takten og ber om hver tone med `ork.spill(midi, tid, styrke, lengde, rolle)`. Gir den `false`, spiller glasset i stedet, for eksempel når byggverkene ikke er på plass ennå. Det du ser, slippes løs i `steg()` når lyden faktisk høres (`outputLatency` er trukket fra).
`Dalen.spill()` begynner, `stopp()` slutter. Stoppes den midt i, legges hele koblingen i `Musikk` bort, for toner i køen kan ikke tas tilbake. `new Dalen(app, { visning: true })` setter opp hele dalen med løsningene og lagrer ingenting. `app.dalkonsert()` velger den når du har bygd under seks ting.

## Klangtunet (`src/klangtun.js`)
Oppdragene `ringpaa`, `stemden` og `marimbaen` (`iTunet(o)`) står i dalen som instrumenter, mellom det siste byggverket på land og fjorden. `INSTR[id]` har navnet, tonene (midi, i D-dur) og tekstene. `tun(o, egne)` skjærer formen med merket `stav` ut i én størrelse per tone (tonen går opp når formen blir mindre, i samme forhold), henger dem i et stativ og gir `{ o, a, s, w, hoy }`, der `o` er et vanlig oppdrag som `Hus` kan bygge. `tunstaver(w, id, deltoner)` gir delene som kan spille, med `stemt` satt til tonen de er skåret til. En tomt med et instrument har `q.tun` og `q.navn`.
I konserten tar et instrument bare toner det har (`Orkester._tun`), og klokkene bare rollen `klokke`. `Dalen._stav(q, x, y)` finner staven under fingeren, `slaa(q, s)` slår på den, `skala(q)` spiller opp og ned, og `tast(k)` tar tallene.
**Låta di:** `forDalen(d)` i `laat.js` gir `{ tempo, rader, akkord(k), takt(k) }`. `app.dalkonsert(laat)` og `Dalen.spill(laat)` spiller den, og `Musikk._laatkonsert` legger inn takten. Radene heter `rad0` til `rad4` og fordeles på byggverkene som er i bildet.

## Bølgen (`src/bolge.js` og `src/bolgevis.js`)
`new Bolge([{ R: ringer, m: materiale }], [x0, y0, x1, y1], { ruter, stotter })` er et rutenett der fart og spenning ligger forskjøvet en halv rute (Virieux 1986), i plan spenning. Lufta rundt har verken stoff eller spenning, så kantene er frie av seg selv. `slaa({ x, y, rx, ry, F, varer, smell, holder })` legger på et kort dytt, et smell til alle kanter, eller en last som blir stående, i newton per meter tykkelse. `gaa(n)` regner n steg på `dt`, `demp` bremser (per sekund), `fast[i].F` er kraften i støtte i, og `knus(taler)` lar ruter der strekket er større enn `taler` ryke. Støttene kan vippe: det er farten i snitt over klossen som er null. `fart(m)` gir lydfarten i en stang (`stang`), og den raske og den trege bølgen i en plate.
Skjermen er en `app.heng` med fire deler (`hva`: `slaa`, `last`, `lop`, `finn`). `app.aapneBolge({ R, mat })` åpner den med en form fra benken: den tegnes 40 cm bred, og tidene ganges med `skala` så de gjelder den ekte størrelsen. Fargene males i et lite bilde fra en tabell, uten skjermkortet. `steg` regner så mye den rekker innenfor en tidsgrense, så trege maskiner får saktere film, ikke hakking.

## Fyrverkeri (`src/fyrverk.js` og `src/fyrverkvis.js`)
`fyrverk.js` er regnestykkene, uten skjerm. `bombe(d, o)` lager ei bombe av `d = { form, f1, f2, str, egen, tekst }`: fart og lag for hver stjerne, og når den går opp (`t0`), av (`tb`) og er borte (`slutt`). Lufta bremser i takt med farten, så `plass(q, i, a)` er en formel og trenger ingen steg. Alle stjernene i ei bombe har samme bremsing `k`, og derfor holder formen seg. `s` er hvor mye mindre alt ser ut når publikum står lenger unna enn 340 m. En ny form legges i `FORMER` og gir en liste med `[x, y, lag]`, der 1 er helt ut og lag 1 får den andre fargen. `lagShow(kasse, hilsen)` gir sju takter i 58 slag i minuttet, som vintermusikken. 340 m er valgt fordi lyden da bruker ett slag.
`Himmel.mal(x, bredde, høyde, { k, x0, y0 }, tetthet, skudd, tid, o)` tegner alt på et hvilket som helst lerret, også filmen (1080 × 1350). Det som lyser selv, ligger i ett lag. Fjell, snø og røyk har et bilde av hvor lyse de er, og ganges med lyset fra bombene. Vannet er striper av det samme, speilet. Det som står stille, males på nytt bare når størrelsen endres.
`Fyrspill` er skjermen (en `app.heng` med `nattsky`, som gir vintermusikken). `_om(sekunder, f)` er køen for lyd og hendelser og følger tiden i scenen. `app.lyd.fyr(navn)` spiller `avfyr`, `smell`, `rull` og `knitter`. Alt lagres i `innst.fyrverk`. `tilMidnatt(d)` gir sekundene som er igjen på nyttårsaften, ellers `null`.

## Kameraet i en regneoppgave
`app._diaramme(r)` finner plassen når det er diagrammer under bjelken: målene over, bjelken og de to diagrammene (`_diamaal()`, faste piksler) skal få plass mellom menyen og det som ligger nederst. `tilpass` bruker den foran det vanlige. Skal noe tegnes lavere enn tallet under momentdiagrammet, må `D` økes.

## Tilbake-knappen
Alt som åpnes over forsiden eller benken, kaller `app._inn()`, som legger ett steg i loggen til nettleseren. `popstate` lukker én ting om gangen, og går videre ut først når ingenting er åpent. Et nytt panel som ikke bruker `_skuff`, må selv kalle `_inn()`. Prøvd i `test/tilbake.mjs`.

## Snarveier i egne skjermbilder
Har `app.heng` en `tast(k)`, får den tastene først. Ellers slipper bare mellomrom, pluss, minus og 0 gjennom, og ikke engang de tre siste når skjermbildet styrer kameraet selv (det har `til`).

## Leseøkt (`src/lese.js`)
`app.leseokt()` åpner dalen med `lese: true`, og `Dalen.lese` er da en `Leseokt` som eier panelet. `slag` er `velg`, `gaar`, `ferdig` eller `pause`. Tiden er `brukt` pluss det som har gått siden `fra` (klokka på maskinen, ikke bildene), og `_puls` ser etter hvert halve sekund også når fanen ligger bak. `ring(lyd, om)` legger klokkene i lydkøen når økta begynner, og gir en funksjon som tar dem tilbake ved pause.
`plasser(n, slutt, skilt)` gir hvor lyktene står, og `sted(X, t)` hvor lyktetenneren er. `lykt(…)` tegner én lykt, og `faste(n, slutt, skilt)` gir de som blir stående i dalen, én for hver hele økt.
`innst.lest` er regnskapet (`{ d: { dag: [minutter, økter] }, m, n }`), `innst.leser` er valgene, og `innst.lesegaar` er en økt som ikke er ferdig. Mens økta går, er temaet mørkt (`_lystema` setter det tilbake), `body.leser` gjør panelet lite, og `body.leserro` skjuler alt annet enn klokka og halverer bildefrekvensen.

## Lag en låt (`src/laat.js`, `src/laatvis.js`)
`laat.js` er regnestykket og takten, `laatvis.js` er skjermen (en `app.heng`). Ei låt er `{ v: 2, t: [fem ting { mat, p, trinn, form?, egen? }], s: [fem rader med to takter], o: [fem { steg: sprang }], tempo, trommer, bass, akkorder, stemt }`. Hver takt er 16 biter i et heltall, `p` er en liste med ringer i meter innenfor en rute på 0,3 m, `form` er navnet når formen er en av de ferdige, og `egen` betyr at du har tegnet eller saget den. `o` er tonen til ett enkelt slag, i trinn fra tonen tingen har. Med `stemt: 0` rundes ikke tonene av (det er ikke noe valg på skjermen for det ennå).
`klangen(verden, ting)` gir de ekte egentonene fra `tone.js`. `stem(hz, trinn)` trykker avstanden til 440 Hz sammen til tre tideler og går til nærmeste av de fem tonene D, E, Fiss, A og H (50–90 i MIDI-nummer). Den er aldri synkende: lysere hertz gir aldri dypere tone, og 440 Hz er alltid A4. Et sagsnitt som endrer tonen mer enn tre prosent, flytter alltid minst ett trinn. Overtonene følger med i samme forhold. Låter med `v: 1` brettet tonene i oktaver. De får `gml` i `vask()` og regnes om med `omregn()` når klangen er kjent, så de låter som før.
`form(punkter)` lager en fylt flate av en strek som går rundt, og en stav av en som er åpen. `sag(ring, strek)` beholder den største biten, eller gir `null` om snittet ikke går gjennom.
Takten går på lydklokka: hvert 40. ms legges det som kommer de neste 0,17 s, og ruta lyser når lyden faktisk høres. «Spill inn» legger slagene i steget som er nærmest det du hører, og hopper over det slaget når takten kommer dit, så det ikke klinger to ganger. `lagre()` spiller åtte takter i en `OfflineAudioContext` og skriver en WAV. `film()` legger tingene i to rader, gjemmer panelet og tar opp fire takter med lyd gjennom `opptak()` i `byggefilm.js`, i 1080 × 1080.
Låta ligger i `innst.laat`, den du har fått i `innst.laatVenn`, og i koder som `{ laat }` (`kort()` pakker den til noen få tall). Alt som kommer utenfra, går gjennom `vask()`. En `heng` kan ha `tast(k)`, `escape()` (sann når den har tatt imot), `gjorom()`, `slagverk` (flere fingre er flere slag) og `_piler()` (setter angreknappene).
Prøven er `test/laat.mjs`: glasstaven mot håndbokformelen, saga, tonene, takten, innspillingen, koden, lydfila, filmen, og at panelet får plass på telefon.

## Alt du kan prøve (`src/utforsk.js`)
Det som åpnes herfra, husker hvor du var (`ui.fra`, eller `heng.fra`), så krysset og Avslutt går tilbake hit. Bruk `ui.kryss()` for et kryss og `ui.lukk()` når noe annet skal åpnes.
`GRUPPER` er lista: `[bilde, navn, setning, åpne(app)]`. En ny ting legges inn her, med to bilder i `bilder/` (`<id>-m.webp` og `<id>-l.webp`, 480 × 300, se `verktoy/bilder/`). `RESTEN` er forsøkene i `benk.js` som ikke har et eget kort. De tegnes med `app.mini()` først når de kommer til syne. Siden bor i `#kart`, som oppdragene, og åpnes med `ui.visUtforsk()`. Første side viser fire snarveier og en dør hit. Prøven er `test/utforsk.mjs`: den åpner hvert eneste kort.

## Paraden (`src/parade.js`, `src/paradevis.js` og `src/gjester.js`)
- `parade.js` er spillet uten skjerm og kan kjøres i node: `new Parade(sted)`, `legg(strek)`, `angre()`, `tom()`, `start()`, `steg(dt)`, og `status`, `antall`, `hvorfor` (`brast`, `hull`, `sperret`), `blekk` og `topp`. `STEDER` er stedene, `GJESTER` er gjestene fra lettest til tyngst, og `dagens(nr)` er dagens bro.
- Broen er én FEM-del per sammenhengende tegning. Den er frosset fast der den hviler mot fjell, bunn, stein eller hylle. Kreftene der regnes av stivheten i hele broen (`_holde`, `_baere`), og ikke av kontakten i fysikken, så svaret er det samme hver gang.
- En strek som legges oppå en annen, legger seg ved siden av og gjør broen dobbelt så høy.
- `_dekk` finner veien gjestene går på. En stav som står på veien, går de tvers forbi. `_sperret` sier fra når det er for bratt.
- `paradevis.js` arver skjermen fra `Turen` og går gjennom `app.heng` som de andre skjermbildene (`dekker`). Rekorden ligger i `innst.parade`.
- En strek som går inn i fjellet, stopper i veggen (`_til_veggen`). Etter et brudd slipper alt som bare holdes i den ene enden (`_holde`), og veien under den som faller, kuttes i biter (`_knus`).
- Steder kan ha `bunn`, `stein`, `tak`, `dy`, `flak` med `vann` (mykt opplager, `MYKT`) og `taarn` (knagger i toppen). Forskyvningene i `fem.solve` er uten E og tykkelse, og det må mykheten også være.
- `start(fra)` begynner med gjest nummer `fra`. `paradevis.js` bruker det når broen er den samme som sist, pluss noe nytt.
- `paradefilm.js` spiller den samme broen en gang til i en egen `Paraden` på 360 x 640, og tar den opp med MediaRecorder. Den lagrer ingenting i innstillingene.
- Endrer du vekt, blekk eller bredde: kjør `node test/parade.mjs tall`. Den sjekker at én strek stopper ved bilen, og at månen går an på alle steder.

## Film (`src/paradefilm.js` og `src/turfilm.js`)
- `filmvindu(par, F, filnavn, tittel)` viser og tar opp en film. `F` er et spill på en egen skjerm (`skjermfor`) med `steg(dt)`, `bilde(x)`, `andel` og `ferdig`. `par` får `par.film` så lenge vinduet er åpent, og `tilbake()` lukker det.
- «Ut på tur» skriver ned alt som gjøres (`skrivned(T)` i `tur.js`), og filmen spiller det om igjen. Derfor må `Tur` gi samme svar hver gang: ikke bruk `Math.random()`, klokka eller lagrede svar fra andre spill der. `World.tilf` slår på det samme i fysikken (faste sprekker, fast antall deler per steg, ingen deling mellom nesten like former). `node test/tur.mjs tall` prøver det.

## Musikken (`src/musikk.js`)
`Musikk(lyd)` spiller bakgrunnsmusikken på åpningsbildet: seksten takter i D-dur på 76 slag i minuttet, satt sammen note for note, så det er ingen lydfil. `start()` og `stopp()` toner inn og ut, og alt går gjennom `lyd.master`, så lydstyrken og «Lyd» gjelder også her. `app._musikk()` bestemmer om den skal gå: bare på åpningsbildet, bare etter det første trykket (nettleseren slipper ingen lyd før det), og bare når `innst.musikk` ikke er `false`.
`Musikk(lyd, { stil, maal })` har to stiler: `hjem` (åpningsbildet) og `dalen` (58 slag i minuttet, klokkespill, uten trommer, med vind). `maal()` gir hvor spent det er akkurat nå, fra 0 til 1. Ti ganger i sekundet følger `_foelg()` etter: lysere flate, en kvint som skjelver, og flere sekstendedeler på `_tre` og `_staal` i den akkorden som spilles. Ved 0 er ingenting av dette med. `brudd()` demper alt et øyeblikk. `lyd.stemt` gjør at strengen fra kroken faller på toner i D-dur pentatont, til den er rett ved bruddet. `app._musikk()` bestemmer hvilken som spiller, og kalles når scenen byttes.
