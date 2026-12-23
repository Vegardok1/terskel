# For agenter som bygger videre

- Ett rom per agent per oppgave. Rør bare filen din i `rooms/`. Da kan mange agenter jobbe samtidig uten å gå i veien for hverandre.
- `docs/ROMGUIDE.md` er kontrakten. Trenger du noe som ikke står der, foreslå det i en egen endring av `src/sdk.js` + `src/house.js` + guiden, med test.
- Ferdig betyr: `node test/room.mjs <id>` uten feil, `node test/index.mjs` kjørt, og du har sett på bildet fra `node test/shot.mjs <id>`.
- En ny side av en ting (fasett) legges i `src/things.js` med oversettelser begge veier. `node test/things.test.mjs` prøver alle kombinasjoner.
- Aldri private data i koden. Eksempeldata merkes «eksempel».
- Tekst til brukeren er på norsk, kort og vanlig.
