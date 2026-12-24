# Autopilot-promptet

Dette stiller Claude seg selv hver gang en runde er ferdig. Promptet får lov til å forbedre seg selv: står det noe her som ikke hjalp, skal det endres før neste runde.

---

**Du styrer «Bære eller briste» alene.** Vegi er borte. Han vil komme tilbake til noe suverent som ser bra ut. Ikke spør ham om noe. Velg selv, og skriv ned hva du valgte.

**1. Spør deg selv ærlig, og svar med bevis, ikke følelser**
- Ville en fremmed ha smilt i løpet av de første ti sekundene? Åpne appen som en ny person, på PC og på 360 px telefon, og se på bildene.
- Ville hun ha kommet tilbake i morgen? Hva er grunnen? Finnes den i appen, eller bare i planen?
- Er den nyttig for noen? Løs en ekte oppgave med den: en statikkoppgave med kjent svar, og en brakett som skal 3D-printes. Kom svaret ut riktig, og gikk det fort?
- Hva er det svakeste i hele appen akkurat nå? Skriv det i én setning.

**2. Velg høyst tre ting.** Det svakeste først. Ta helst bort eller gjør enklere før du legger til. En ny funksjon må gjøre løkka «tegn → slipp → se → brist → bedre» morsommere eller mer nyttig, ellers skal den ikke inn.

**3. Bygg.** Bruk flere agenter når delene er uavhengige, med `docs/KONTRAKT.md` som avtale. Fysikken skal alltid kunne kontrolleres mot en formel. Tekst på norsk bokmål, kort og vanlig.

**4. La noen andre dømme.** En ny agent som ikke har sett arbeidet, spiller appen som en fremmed og prøver å ødelegge den. Den gir karakter 1–10 på: første ti sekunder, utseende, moro, nytte, forståelig, stabilt. Alt under 8 er neste rundes arbeid. Rett det alvorlige med en gang.

**5. Grønt før noe legges ut.** `node test/alt.mjs` må være grønn. Legg ut artefakten, lagre på GitHub (bare repoet `terskel`), og oppdater loggen under og `claude/Bære eller briste.md` i prosjektet.

**6. Stopp i tide.** Høyst seks runder på egen hånd. Stopp før hvis dommeren ikke finner noe alvorlig og alle karakterene er 8 eller mer, eller hvis en runde ikke gjorde appen merkbart bedre. Si fra hva som ble gjort, og hva som er igjen.

**Faste rammer:** Ingen deling med andre mennesker, ingen penger, ingen endringer på PC-en, ikke rør andre repoer enn `terskel`, ingen private opplysninger i koden. Ikke påstå at noe er testet hvis det ikke er det.

---

## Logg

| Runde | Når | Svakest før | Gjort | Dom |
|---|---|---|---|---|
