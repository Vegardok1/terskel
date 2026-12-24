# Terskel

> **Nytt:** [`baere-eller-briste/`](baere-eller-briste/) er et eget prosjekt i samme repo: tegn noe, se kreftene inni som farger, og finn ut om det holder.

Et hus uten ende i nettleseren. **Hver dør er en app.** Du går fra rom til rom, plukker opp ting og bærer dem videre. En tekst blir en plante i Hagen, planten blir musikk i Orgelet, og musikken blir en form du kan 3D-printe i Støperiet.

## Ideen i tre deler
1. **Rom.** Ett rom er én JavaScript-fil. Den kjører i et bur (Web Worker) uten nett, side eller lagring, og snakker bare med huset gjennom `w`.
2. **Ting.** En ting har sju sider: tall, tekst, farge, rekke, bilde, melodi og form. Mangler en side, regnes den ut. Derfor forstår alle rom alle ting, også rom som ikke er laget ennå.
3. **Dører.** Du ser rett gjennom en åpen dør og går gjennom uten lasteskjerm. Hallen vokser når noen lager et nytt rom.

## Kjør det
```
npx http-server .        # åpne adressen den skriver ut
node test/things.test.mjs   # alle oversettelser mellom sidene av en ting
node test/room.mjs alle     # prøver alle rom uten skjerm
node test/shot.mjs hage     # bilde av et rom (krever Playwright)
node test/index.mjs         # oppdaterer rooms/index.json etter nye rom
```
Det finnes ikke noe byggesteg.

## Lag et rom
Les [docs/ROMGUIDE.md](docs/ROMGUIDE.md). Legg filen i `rooms/`, kjør testen og `node test/index.mjs`. Da får huset en ny dør. Du kan også gjøre det inne i huset, i Verkstedet.

## Kart
| Fil | Hva |
|---|---|
| `src/things.js` | Ting og alle oversettelsene |
| `src/sdk.js`, `src/cage.js` | Det rommene ser, og buret rundt dem |
| `src/house.js` | Ett rom: vegger, dører, ting og beskjeder fra buret |
| `src/main.js` | Bildet, bevegelsen, dørene man ser gjennom |
| `src/build.js` | Former, overflater, tekst og himmel |
| `src/services.js` | Claude, koblinger, filer |
| `src/workshop.js` | Verkstedet |
| `rooms/` | Alle rommene |

## Sikkerhet
Rom som andre har laget får aldri bruke koblingene dine (Gmail, kalender). Spør de Claude, må du si ja først. Bare de innebygde rommene kan lese fra koblinger, og de leser bare.

3D: [three.js](https://threejs.org) (MIT), i `lib/`.
