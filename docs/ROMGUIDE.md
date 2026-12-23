# Slik bygger du et rom i Terskel

Terskel er et hus uten ende. Hver dør er en app. Et rom er **én JavaScript-fil** som kaller `room({...})`.
Rommet kjører i et bur (Web Worker). Det har ikke tilgang til side, nett eller lagring, bare til `w`.
Tekst som brukeren ser er på norsk. Navn i koden er på engelsk eller norsk, som du vil.

```js
room({
  id: 'ekko',                       // likt filnavnet, små bokstaver a-z og bindestrek
  name: 'Ekkorommet',               // står på døra
  about: 'Alt du legger her, svarer.', // én kort setning
  size: [12, 5, 14],                // bredde (x), høyde (y), dybde (z) i meter. 8–60 m.
  accent: '#c96f4a',                // fargen på døra
  setup(w) { },                     // bygg rommet
  update(w, t, dt) { },             // ca. 60 ganger i sekundet, bare mens noen ser rommet
  receive(w, thing, at) { },        // noen la en ting her. at = [x, y, z]
});
```

## Koordinater
Origo er midt på gulvet. x mot høyre, y opp. **Inngangen er midt på sørveggen (z = +dybde/2)**, og den besøkende ser mot **−z**.
Hold 3 m fritt foran inngangen. Hold også midten av de tre andre veggene fri (2,4 m bredt, 2,7 m høyt), for der kan det komme flere dører. Øyehøyde er 1,65 m. Det første blikket fra døra er rommets plakat: komponer det.

## Bygge
Alle tar `{pos:[x,y,z], rot:[x,y,z], scale, color:'#rrggbb', glow, rough, metal, opacity, wire, double, flat, visible, parent}` og gir et håndtak.
`rot` er i radianer. `glow` 0–5 gjør at fargen lyser. `rough` 0–1 (standard 0.8). `parent` er et annet håndtak, gjerne `w.group()`.

| Kall | Egne felt |
|---|---|
| `w.box` | `size:[x,y,z]` |
| `w.sphere` | `r`, `seg` |
| `w.cyl` | `r` eller `r1` (topp) og `r2` (bunn), `h`, `seg`, `open` |
| `w.cone` | `r`, `h`, `seg` |
| `w.torus` | `r`, `tube` |
| `w.capsule` | `r`, `h` |
| `w.plane`, `w.disc` | `size:[b,h]`, `r`. Vender mot +z |
| `w.lathe` | `points:[[radius,y],...]`, `seg` |
| `w.tube` | `points:[[x,y,z],...]`, `r`, `closed` |
| `w.mesh` | `positions`, `indices`, `unlit`, `colors` (r,g,b per punkt, lineært: bruk `linear('#rrggbb')`). Endre `h.positions`/`h.colors` og kall `h.touch('positions')` |
| `w.line` | `points`. Tynn strek. Endre `h.points`, kall `h.touch('points')` |
| `w.points` | `count`, `size` (meter), `soft`, `add`. Skriv i `h.data` (xyz) og `h.colors` (lineær rgb, som over), kall `h.touch()` og `h.touch('colors')` |
| `w.instances` | `shape:'box','sphere','cyl','cone','disc','blade'`, `count`. `h.at(i,{pos,size,rot,color})`. Enhetsform på 1 m. **Bruk denne for mange like ting** |
| `w.text` | `text`, `size` (bokstavhøyde i m), `align`, `max` (bredde i m), `font:'sans','serif','mono','hand'`, `weight`. Vender mot +z |
| `w.picture` | `image` (se under), `size:[b,h]` |
| `w.light` | `color`, `intensity` (1–30), `range`. Høyst 4 per rom |
| `w.group` | samler andre |
| `w.button` | `label`, `onClick`. Alle `onClick` får `(at, h)`, ikke argumentene dine: skriv `onClick: () => start()` |
| `w.slider` | `label`, `min`, `max`, `value`, `step`, `width`, `onChange` |

Håndtak: `.pos(x,y,z) .rot(x,y,z) .scale(s) .color(c) .glow(g) .opacity(o) .visible(b) .text(s) .set({...}) .onClick(fn) .onThing(fn) .remove()`, og `h.p` er siste plass.

`w.env({...})` setter stemningen: `sky:[topp,bunn]`, `stars:antall`, `fog:[farge,nær,fjern]`, `ambient:[farge,styrke]`, `sun:{dir,color,intensity}`,
`floor:{kind:'wood','stone','tile','sand','grass','water','metal','carpet','plain','none', color}`, `walls:{kind:'plaster','brick','wood','plain', color}` eller `null` (friluft), `ceiling:{color}` eller `null`.
`w.block({min:[x,z],max:[x,z]})` eller `w.block({x,z,r})` stopper den besøkende. `w.ground({w,d,nx,nz,heights})` gir terreng å gå på (rad for rad fra z = −d/2, x fra −w/2). Terrenget må du også tegne med `w.mesh`.

## Ting: det som bæres mellom rom
En ting har **fasetter** (sider): `number`, `text`, `color`, `series` (tallrekke), `image` (`{w,h,d:Uint8Array rgb}`), `melody` (`[{n: midi eller null, b: taktslag}]`), `shape` (`{p,i}`, ca. 1 m stor).
**`thing.as('series')` gir alltid et gyldig svar**, også når tingen egentlig er en tekst eller en farge. Du trenger aldri å sjekke typen. `thing.has('image')` sier om siden er ekte. `thing.name` og `thing.trail` (rommene den har vært i) er fine å vise.

Lag nye ting med `w.thing({name, facets, pos, from})`. Send med `from: thing` når den er laget av en annen, så huskes reisen. **Hvert rom skal ta imot en ting og gi noe tilbake som er verdt å bære videre.** Gi gjerne flere fasetter samtidig. En ting som legges ned, blir borte i rommet hvis du ikke selv setter den fram igjen med `w.thing({id: thing.id, ...})` (den ligger fortsatt i lomma). Høyst 32 ting per rom, fjern gamle med `w.unthing(t)`.

## Ellers
`w.play(melody, {wave:'sine','triangle','bell','pluck','organ','marimba','bass', bpm, gain, pos})`, `w.say('kort beskjed')`, `w.save(obj)` og `w.saved` (huskes til neste besøk), `w.player` (`x,y,z,yaw,inside`), `w.held` (tingen i hånda, eller null), `w.random()` (fast frø), `w.on('key', d => d.key, d.down)`, `w.go('romid')`, `w.move(x, z, yaw)` (flytter den besøkende med en gang), `w.walk(x, z)` (lar den besøkende gå dit), `w.on('taken', d => d.id)` (noen tok en ting).
Med `await`: `w.input({title,placeholder,value,multiline})` → tekst eller null, `w.choose({title,options:[...]})` → indeks eller null, `w.file({accept})` → `{name,text,image}` eller null, `w.download({filename,data})`, `w.ask(prompt,{json:true})` → svar fra Claude (kan avvises), `w.call('Gmail','search_threads',{...})` (bare innebygde rom, må stå i `needs`), `w.can('ask')` → true/false.
Ferdige hjelpere: `clamp mix hash rng hsl(h,s,l) rgb(c) linear(c) toHsl(c) hex(r,g,b) norm(serie) resample(serie,n) fmt(tall) lathe(profil) relief(bilde) SCALES NAMES`.

## Krav
1. **Vakkert og eget.** Hvert rom har sitt eget lys, sine egne farger og én sterk idé. Unngå mørkt med neon, grå standardbokser og tilfeldige farger. Bygg former med omtanke: 40 gode deler slår 400 tilfeldige.
2. **Ekte.** Det som ser ut som en beregning, skal være en beregning. Eksempeldata merkes «eksempel».
3. **Forstått på fem sekunder.** Høyst én kort tekst på veggen. Rommet skal leve før noen gjør noe.
4. **Raskt på et svakt skjermkort.** Under 4 ms per bilde i `update`, under 700 objekter (bruk `instances`), under 150 000 trekanter, under 900 kB data per bilde.
5. **Tåler alt.** Tomme tekster, ett tall, 4096 tall, ti ting på rad, klikk i feil rekkefølge. Aldri NaN.
6. Ingen kjente figurer, logoer, sangtekster eller melodier som andre eier.

Prøv rommet: `node test/room.mjs ekko`. Se det: `node test/shot.mjs ekko` (lager `test/shots/ekko.png`).
