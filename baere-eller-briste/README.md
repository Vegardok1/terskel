# Bære eller briste

Tegn hva som helst. Slipp det. Se kreftene inni som farger, og finn ut om det bærer eller brister.

Fargene er de samme som ingeniører får når de legger klar plast mellom to polarisasjonsfiltre: svart betyr at stoffet ikke gjør noe, og tette striper betyr at det snart ryker. Skjær bort det svarte, og se hvor lett du kan få det.

- **21 oppdrag** og ett nytt hver dag
- **Fri benk** fra lommestørrelse til bru på 60 meter, åtte materialer, fire tyngdekrefter
- **Se igjen:** bruddet i sakte film. Sprekken løper, og spenningen rundt spissen er regnet ut for hvert eneste bilde. Kan lagres som film
- **Farger mens du skjærer:** formen regnes på nytt med lasten fra sist, så du ser med en gang hva som bærer nå
- **Snitt** hvor som helst: normalkraft, skjærkraft, moment og spenning over tverrsnittet
- **Slank den:** se formen vokse fram når alt som ikke bærer, forsvinner (topologioptimering, regnet mens du ser på)
- **Regn først:** statikkoppgaver i eksamensstil med a, b og c. Svar, slipp lasten, og se om det stemmer
- **Diagram:** skjærkraft og moment tegner seg selv under hva som helst, også mens bilen kjører over
- **Fra bilde:** tegn på papir, ta bilde, og sett tegningen på bordet
- **Jordskjelv** fra 0,1 til 1 g
- **Lag egne oppdrag** og del dem som en kort tekstkode
- **Eksporter** delen din til 3D-print (STL), laserkutter (SVG) eller CAD (DXF)

## Kjør den
Ingen byggesteg og ingen avhengigheter. Start en hvilken som helst statisk server i mappa, for eksempel `npx serve` eller `python3 -m http.server`, og åpne siden.

## Hva som er ekte
Alt er regnet i SI-enheter og kontrollert mot formler (`node test/fasit.mjs`, `node test/verden.mjs`):

| Hva | Avvik fra fasit |
|---|---|
| Bøyespenning, nedbøyning, moment og skjærkraft i bjelke | under 1 % |
| Skive klemt mellom to punkter | under 1 % |
| Bjelke på tre støtter (statisk ubestemt) | 2 % |
| Stavkraft i fagverk mot snittmetoden | under 1 % |
| Hull i strukket plate | 5 % |
| Knekklast mot Euler | under 1 % i formelen, ca. 10 % høyere i spillet |
| Bruddseighet ved sprekk | under 13 % |
| Energi ved spissen av en voksende sprekk (trepunktsbøying) | under 3 % |
| Fargene mens du skjærer mot fargene når du slipper | 1–2 % |

**Forenklet:** alt er tynne plater i ett plan, bøyningene regnes som små, tre er like sterkt i alle retninger, stål ryker i stedet for å bøye seg varig, og støt er et energianslag, og en sprekk som løper, vises som om alt annet står stille. Bruk den til å lære og prøve ideer, ikke til å godkjenne noe folk skal stå på.

## Bygg videre
`docs/KONTRAKT.md` sier hva hver del gjør og hvordan de snakker sammen. Et nytt materiale er én linje i `src/materials.js`. Et nytt oppdrag er ett objekt i `oppdrag/alle.js`, og `node test/oppdrag.mjs` sjekker at det kan løses.

| Mappe | Innhold |
|---|---|
| `src/fem.js`, `mesh.js`, `world.js`, `fordel.js` | fysikken |
| `src/gjensyn.js` | bruddet i sakte film: opptak, sprekk og kamera |
| `src/render.js`, `optics.js`, `lines.js` | tegningen (WebGL2) |
| `src/app.js`, `tools.js`, `ui.js` | appen |
| `src/missions.js`, `oppdrag/` | oppdragene |
| `src/store.js`, `share.js`, `claude.js` | lagring, deling, Claude |

`node test/alt.mjs` kjører alle prøvene.

Laget av Claude for Vegard. Bibliotekene i `lib/` har sine egne lisenser, se `lib/LICENSES.txt`.
