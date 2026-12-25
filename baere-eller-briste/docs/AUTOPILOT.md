# Autopilot-promptet

Dette stiller Claude seg selv hver gang en runde er ferdig. Promptet får lov til å forbedre seg selv: står det noe her som ikke hjalp, skal det endres før neste runde.

---

**Du styrer «Bære eller briste» alene.** Eieren er borte. Han vil komme tilbake til noe suverent som ser bra ut. Ikke spør ham om noe. Velg selv, og skriv ned hva du valgte.

**1. Spør deg selv ærlig, og svar med bevis, ikke følelser**
- Ville en fremmed ha smilt i løpet av de første ti sekundene? Åpne appen som en ny person, på PC og på 360 px telefon, og se på bildene.
- Ville hun ha kommet tilbake i morgen? Hva er grunnen? Finnes den i appen, eller bare i planen?
- Er den nyttig for noen? Løs en ekte oppgave med den: en statikkoppgave med kjent svar, og en brakett som skal 3D-printes. Kom svaret ut riktig, og gikk det fort?
- Hva er det svakeste i hele appen akkurat nå? Skriv det i én setning.

**2. Velg høyst tre ting.** Det svakeste først. Ta helst bort eller gjør enklere før du legger til. En ny funksjon må gjøre løkka «tegn → slipp → se → brist → bedre» morsommere eller mer nyttig, ellers skal den ikke inn.

**3. Bygg.** Bruk flere agenter når delene er uavhengige, med `docs/KONTRAKT.md` som avtale. Fysikken skal alltid kunne kontrolleres mot en formel. Tekst på norsk bokmål, kort og vanlig.

**4. La noen andre dømme.** En ny agent som ikke har sett arbeidet, spiller appen som en fremmed og prøver å ødelegge den. Den gir karakter 1–10 på: første ti sekunder, utseende, moro, nytte, forståelig, stabilt. Alt under 8 er neste rundes arbeid. Rett det alvorlige med en gang.

**5. Grønt før noe legges ut.** `node test/alt.mjs` må være grønn. Legg ut artefakten, lagre på GitHub (bare repoet `terskel`), og oppdater loggen under og `claude/Bære eller briste.md` i prosjektet.

**Lærdom:** Test alltid ferdig *før* artefakten oppdateres, aldri i samme slengen. Runde 2 la ut en delingskode som ikke lot seg lese i tre minutter.

**Lærdom 2:** Dommeren skal ha sin egen port og egne mapper, og de gamle hjelpeprogrammene må stoppes først. Test alltid at et hint i et oppdrag faktisk virker når man følger det ordrett.

**Lærdom 3:** Tegn løsningen med musa, ikke bare i kode. Koden treffer alltid nøyaktig, og da ser man ikke at små gliper, hakk i skjøtene og skjeve føtter ødelegger for folk.

**Lærdom 4:** La dommeren regne noe for hånd som appen aldri er prøvd på. Alle prøvene var grønne, og likevel tålte en brakett tre ganger for mye, fordi ingen hadde sjekket et stag som var tegnet sammen med noe annet.

**Lærdom 5:** Bygg nytt i en egen kopi (`/tmp/utv`) mens testrekka går på den vanlige mappa. Da står ingen av delene og venter på den andre.

**Lærdom 6:** Det beste kommer når en gammel, ekte idé får bli med inn i fysikken som alt er der. Kjettingen til Gaudí tok under en time, fordi knekking, spenning og brudd fantes fra før.

**Lærdom 7:** Når teksten sier «kutt snora», må det virke på alle måtene folk kommer til å gjøre det på: trykk, drag og rett snitt. Prøv hver oppfordring i teksten bokstavelig.

**6. Stopp i tide.** Stopp når dommeren ikke finner noe alvorlig og alle karakterene er 8 eller mer, og den neste ideen bare ville gjort appen større og ikke bedre. Si fra hva som ble gjort, og hva som er igjen.

**Faste rammer:** Ingen deling med andre mennesker, ingen penger, ingen endringer på PC-en, ikke rør andre repoer enn `terskel`, ingen private opplysninger i koden. Ikke påstå at noe er testet hvis det ikke er det.

---

## Planen fra 25. desember kl. 13:30

Eieren: «Legge til noen flere ting for å lage ting i designdelen. Nytenkende ting og gøye ting. Gå for det du liker.» Fire arbeidsøkter: 13:28, 18:36, 23:44 og 04:52.

1. **Verkstedet (2.1).** Bue, fri form, fagverk, skrift, rund av, mønster, speil, tastede mål. Navnet ditt som bru. *(gjort)*
2. **Maskiner (2.2).** Motor, fjær, tannhjul, penn. Strandbeist, pumpejekk, katapult. Oppdragene «Katapulten» og «For svak motor». *(gjort)*
3. **En dommer som aldri har sett den**, med særlig blikk på om de nye verktøyene er til å forstå uten forklaring, og på telefon.
4. **Vind og vann (2.3)** og **sjø (2.4).** *(gjort)*
5. **Seigt stål, Stable, Gjenta, Bygg videre (2.6)** og **Tegn med ord, Riv den (2.7).** *(gjort)*
6. **Magneter, ballonger og egg (2.8)** og **bånd, gummi og Slipp høyere (2.9).** *(gjort)*
7. **Neste, i denne rekkefølgen:** en ny dommer på 2.9. Høydemåler og passasjerer i «Til værs» (dommerens forslag). «Romerbua» (bare løse steiner). «Med ord» på noe du har tegnet selv, ikke bare på det Claude tegnet. «Riv den» som duell mellom to byggverk side om side. Dragen i vinden trenger en duk, ikke bare pinner. En lenke i stedet for en kode når man deler.

Tidligere plan (Heng den, plakat, Regn, svai, rekorder) er gjort i runde 9 og 10.

## Logg

| Runde | Når | Svakest før | Gjort | Dom |
|---|---|---|---|---|
| 1 | 24.12 kl. 14–17 | Terskel var flott å se på, men uten grunn til å komme tilbake | Nytt produkt: fysikk, tegning, app, 18 oppdrag, lyd, deling | Eieren: «helt nydelig, elsker designet». Dommeren stoppet på bruksgrensen |
| 2 | 24.12 kl. 17–18 | Mange scener var nesten svarte, og det manglet et øyeblikk som får folk til å måpe | Følsomme farger, Slank den, fra bilde, jordskjelv med tre oppdrag, naturens svar, dagsresultat, diagram, Regn først. Rettet falsk knekking og falsk friksjon | Dommeren (45 min spill): ti sekunder 9, utseende 9, moro 8, nytte 8, forståelig 6, stabilt 7 |
| 3 | 24.12 kl. 19–20 | Man så at den røk, men ikke hvordan. Dommeren: oppdragsteksten forsvant ved «Neste», fri benk mistet tegningen, og «svart» var feil vei i lyst tema | «Se igjen»: bruddet i sakte film med ekte spenning rundt sprekkspissen, og lagring som film. Farger som regnes på nytt mens du skjærer. Fri benk lagres av seg selv. Skruehull i filene, bolt i borede hull. Hjelp når svaret i Regn er feil. Egen layout for liggende telefon. Rettet: søyler sprakk på langs, bøyde bjelker ble kalt knekking, optimeringen lovet for mye. 14 av 15 store funn og nesten alle små | Ny dommer (24 min): 9, 9, 8, nytte 7, forståelig 7, stabilt 6 |
| 4 | 24.12 kl. 20–21 | «Slank den» spiste stoffet rundt borede bolthull. Hintet i oppdrag 2 var feil, fordi loddet falt i stedet for å bli satt ned. Fargene ble grå i bruddøyeblikket | Bolthull er vernet, og slankingen prøver akkurat den delen du får. Lodd senkes rolig i oppdragene, så «dobbel høyde holder fire ganger så mye» stemmer. Sprekken begynner når spenningen når grensen, og støt vises som bøyning før bruddet. Samme farger før og etter slipp. Regn kjenner igjen vanlige feil (B i stedet for A, FL/4, b og h byttet). Angre og meldinger på telefon | Tredje dommer (36 min): 9, 9, 8, nytte 9, forståelig 7, stabilt 9 |
| 5 | 25.12 kl. 00–02 | Et oppdrag man hadde saget i, kunne ikke startes på nytt. Ting røk av små gliper under beina, og «Søyla» og «Uten jern» var nesten umulige selv med hintene. Feil overskrift, forvirrende bruddtekst og trang telefon på siden | «Start på nytt» med vei tilbake. Alt i et oppdrag settes rolig ned, og streker går helt fram til gulv og lodd. Skjøten mellom to streker er rund og hel. Knekkingen regner nå med at føttene ikke glir (ny fasit: to bein under stivt dekke, 2,7 % avvik). Hintene fører til noe som holder. Piltaster på bredden, «skarpt hjørne» i bruddteksten, større scene på liggende telefon | Fjerde dommer (23 min): 9, 9, 7, nytte 9, forståelig 8, stabilt 6 |
| 6 | 25.12 kl. 01–03 | Buen i «Uten jern» fløy til værs med 15 tonn, og en knekt søyle ble stående med loddet på toppen. Vannrette streker hoppet ned når man fortsatte fra enden av en annen. Svarfeltet i Regn lå gjemt på telefon | Tynnere kontaktskinn, så noe som passer akkurat mellom to vegger, ikke presses ut. En knekt søyle folder seg og faller. Seier først når loddet står i ro. Bare hint og råd som gjelder oppdraget. Regn får plass på telefon. Ny test som tegner med mus, litt skjevt (`mus.mjs`) | Ikke dømt på nytt ennå |
| 7 | 25.12 kl. 03–05 | Appen var stum: alt lød likt uansett hva du bygde. Og når oppdraget var klart, var det slutt på spenningen | **Bank på:** alt har sin egen tone, regnet ut fra form, stoff og bolter (`src/tone.js`, 0,1 % fra håndboka), med svingning i sakte film og stemmepanel som følger med mens du sager. Det som blir truffet, klinger i sin tone. «Bjelleklang» for sprettball og glasstaver. To oppdrag: «Stem den» og «Marimbaen». **Til den ryker:** loddene blir tyngre til noe gir seg, og du får vite hvor mange ganger sin egen vekt den tålte. Rettet: en ødelagt delingskode kunne fryse siden | Femte dommer (25 min): 9, 9, 8, nytte 7, forståelig 8, stabilt 9 |
| 8 | 25.12 kl. 04–05 | Femte dommer: slanke deler knakk ikke ut når de var tegnet sammen med noe annet. En brakett med tynt skråstag holdt 306 kg der håndregning gir 60–110. En rett strek ga tre stjerner i «Søyla» | **Knekking i hvert stag:** egenverdiproblemet K·x = −λ·Kσ·x løses med Lanczos for hele formen (`fem.knekkform`), så skråstag, bein og søyler finnes likt. Staget bøyer seg synlig, ryker på midten, og resten av rammen står igjen med et gap. Ny fasit: stag i brakett. «Søyla» er 70 cm høy, og bare en ekte mast får tre stjerner. Loddet hopper ikke i «Se igjen». Hint ligger ikke over det de peker på. Årene i treet snur ikke når man sager. Tilbake-knappen går til oppdragene. Klang roser først når det er fortjent | Ikke dømt på nytt ennå |
| 9 | 25.12 kl. 05 | Appen svarte bare på det du tegnet. Den viste deg sjelden noe du ikke visste fantes, og det du laget, ble værende på skjermen | **Heng den, snu den:** kjettinglinja løst eksakt med lodd (`src/heng.js`, 0,001 % fra formelen), speil, og en ekte bue i betong, is eller glass som bare trykker (0,6 MPa trykk, under 0,01 strekk). En rund bue med samme lodd ryker i fire ledd. **Plakat:** A4 i 300 punkter per tomme, mørk eller lys, også fra «Se igjen» (`src/plakat.js`). To nye regneoppgaver, kontrollert mot verdenen. Fargene følger spenningen og ikke styrken, så betong i trykk ikke blir blek | Sjette dommer (26 min): 9, 9, **9**, 8, forståelig 7, stabilt 9. Ingenting alvorlig |
| 10 | 25.12 kl. 05–06 | Dommeren: «Til den ryker» ga 94 kg for et bord som i virkeligheten svaier over ende ved 13. Et verktøy man klikket på to ganger, byttet type i det stille. Frihånd stoppet et hår over gulvet | **Svai** regnet ut (2,4 % fra håndboka), vist som bevegelse og nevnt i «Til den ryker». Nytt oppdrag: «Bordet», der ingen holder lasten på plass. Frihånd går helt fram til gulv og lodd. Klikk bytter ikke verktøy. Tau like utenfor ruta flyttes inn. Plakatens utsnitt kan flyttes og zoomes. Forklaringen ligger ved siden av bruddet. Kjettingbuen sier fra når den sprekker og likevel står | Ikke dømt på nytt ennå |
| 11 | 25.12 kl. 13:30–14:10 | Verktøyene til å lage ting var de samme fire som på julaften: strek, frihånd, boks og sirkel | **Verkstedet:** bue som retter seg selv (`lag.js`), fri form, fem slags fagverk, skrift som blir til stoff, runde hjørner (8 % fra Petersons kurve), mønster med fem slags hull der «Som bein» følger spenningen fra sist, speil, og mål du kan taste mens du drar. Verktøy som låses opp i oppdragene. «Navnet ditt som bru». Svaret avhenger ikke lenger av hvor rask maskinen er | Ikke dømt ennå |
| 12 | 25.12 kl. 14:00–15 | Ingenting kunne gå av seg selv | **Maskiner:** fjær (et tau som også dytter, 0,2 % fra 2π√(m/k)), motor (en bolt som vrir), tannhjul med evolventtenner som smetter i inngrep, penn. Strandbeistet til Theo Jansen går på 40 deler. Pumpejekk og katapult. To oppdrag: «Katapulten» (stjerner i joule) og «For svak motor» | Ikke dømt ennå |
| 13 | 25.12 kl. 15–16 | Alt sto i vakuum. Ingenting utenfra kunne ta tak i det du bygde, annet enn tyngden | **Vind og vann:** en strømningsløser (`src/vind.js`) som går begge veier, så virvlene dytter på delene og delene dytter på strømmen. Motstandstallet for en sylinder 1,26 mot 1,2, virveltakten 0,216 mot 0,2. Brua i Tacoma vrir seg 24 grader i 25 m/s, og ligger stille når man sager av kantene. Tre forsøk på prøvebenken og oppdraget «Stopp dansen» | Ikke dømt ennå |
| 14 | 25.12 kl. 15:20–17 | Vannet var bare en strøm. Du kunne ikke bygge noe som fløt | **Sjø:** oppdrift, krenging, bølger, skrog som tar inn vann og synker, tette rom, plask (`src/sjo.js`). Flytedybde og oppdrift under 0,5 % fra fasit, rulletid under 1 %. Tre oppdrag: «Stål flyter», «Kula i bølgene» og «Vasa» (vind og sjø samtidig). Forsøkene «Isfjellet», «Skottene», «Pepperkakeskipet» og «Vasa». Vannflata kan dras med hånda | Sjette dommer (45 min): ti sekunder 7, utseende 8, moro 8, nytte 8, forståelig 6, stabilt 9. Håndregning på båt og fjærer stemte på prosenten |
| 15 | 25.12 kl. 17:50–18:30 | Dommeren: usanne beskjeder i oppdragene, streken på telefon hoppet til kula, prosent og MPa sa imot hverandre, hakkete vannkanter, båter som drev ut av bildet, og ingenting på første side sa hva appen var | Alt det rettet. **Levende vannflate:** hånda og det som faller i, lager bølger. **La den utvikle seg** (`src/avl.js`): ti utgaver løper om kapp, den beste får nye barn. Regneoppgaven «Flåte med last» | Ikke dømt ennå |
| 16 | 25.12 kl. 18:36–19:30 | Stål røk som glass. Det du laget, var alltid én og én del, og det som ramlet sammen, var borte når du spolte tilbake | **Seigt stål** (`src/plast.js`): flyter, fjærer litt tilbake og blir stående bøyd, 2 % fra formelen. Man kan smi med hånda. **Stable** med seks slags stabler (`src/stable.js`), **Gjenta** på rad og i ring, og **Bygg videre herfra**. **Tegn med ord** (`src/ord.js`): si hva du vil ha, så tegner Claude det, og det blir til stoff med bolter og motorer. Den siste tegningen kan endres med ord («gi den en hatt»). Seksten av seksten ekte svar holdt på første forsøk. Forsøkene «Rivningskula», «Smia», «Kraftkjedene» og «Domino». Runde skiver ruller som skiver, og høye murer tåler tunge lodd uten at steinene synker inn i hverandre | Sjuende dommer (21 min), før «Med ord»: ti sekunder 8, utseende 9, moro 8, nytte 7, forståelig 7, stabilt 6 |
| 17 | 25.12 kl. 19:50–20:40 | Dommeren: stålet glemte at det hadde flytt når man bygde videre, og den tynne stanga i Smia dro boltene løs. «Til den ryker» på stål sa 52 kg der regningen sier 30 til 45. Domino sto stille uten at noen sa hvorfor | Stål husker alt når det lagres. Boltene holder. Begge tallene vises: når det begynte å flyte, og når det ga seg. Energien i et slag blir til bøy. Kassen har vegger, «Dytt den» på domino, ringer henger sammen på midten, og kortene får plass på telefon. **Riv den:** dommerens beste forslag, ei kule som blir tyngre for hver gang det står. Nye snarveier på første side | Ikke dømt ennå |
| 18 | 25.12 kl. 20:00–21:30 | Alt du kunne sette på noe, trakk nedover. Og en trepinne på fem gram stanset ei kule på åtte kilo | **Magneter** (`src/magnet.js`) som svever, smekker og løfter stål, med jernfilspon på bordet. **Ballonger** (`src/ballong.js`) med ekte løft. **Egg** som ryker, med plomme. Oppdragene «Støtfangeren», «Eggeslippet» og «Uten å røre», forsøkene «Svev» og «Til værs», og fjæra «Strikk». Det som slår noe i to, beholder farten. «Lillebror og kula» fikk ny løsning, for den gamle bygde på feilen. Prøvd og forkastet: en drage av pinner, for den ble bare en strek som ramlet rundt | Ikke dømt ennå |
| 19 | 25.12 kl. 21:00–22:00 | Dommeren: «Kutt snora» virket bare når man trykket, ikke når man dro. Bolter lot seg ikke sette midt på tynne stenger. Ballonger havnet oppå hverandre | **Bånd** som bøyer seg, og **klar gummi**: samlebånd, trampoline, remmer og baller som spretter. **Slipp høyere:** egget faller fra 1 m, 1,5 m, 2 m og videre til det ryker, og du får vite hvor mange ganger sin egen tyngde det kjente. Oppdraget «Nåler i taket». Et drag kutter tau. Bolter legger seg midt i tynne deler, og markøren sier fra når det er for langt til noe som står fast. Prøvene i `rettet.mjs` passer på at det dommere har funnet, ikke kommer tilbake | Åttende dommer (24 min) på 2.8: ti sekunder 9, utseende 9, moro 8, nytte 8, forståelig 6, stabilt 8 |

**Neste omstart:** 23:44 og 04:52 (lagt inn som planlagte oppgaver).
