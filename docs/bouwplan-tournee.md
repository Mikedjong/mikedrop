# Bouwplan Tournee (feestbordspel)

Tournee is een nieuwe spelmodus naast het gewone spel. Je reist met je pion over een tourkaart, verdient munten met nummers en minigames, en koopt daarmee gouden platen. Wie na de laatste ronde de meeste gouden platen heeft, wint.

- Ontwerp: [Mike Drop – Tournee (feestbordspel)](https://claude.ai/artifact/YUbHstHsrwNZXnePLVv7MU), met de spelregels, de minigame, de telefoon, het grote scherm en de borden De Kroeg, Festivalterrein en Wereldtournee.
- "Tournee" is een werktitel. Alles is eigen ontwerp: geen namen, figuren, vakken of uiterlijk uit Mario Party of andere bestaande spellen.
- Stand: december 2026. **T1 tot en met T5 zijn gebouwd.** De rest nog niet.

## Uitgangspunten

1. **Het gewone spel blijft zoals het is.** Tournee is een aparte modus met een eigen spelmotor. Wat al werkt, hergebruiken we, maar we veranderen het niet voor Tournee.
2. **Eerst spelen met één telefoon (doorgeven), daarna pas online.** Zo kunnen we de regels testen voordat er ook nog een verbinding bij komt.
3. **Na elke stap is er iets speelbaars** dat Mike op de S25 kan testen.
4. **Zelfde regels als nu:** geen spoilers vóór het onthullen, alles lokaal opgeslagen (`mikester.`-prefix en IndexedDB `mikester`), geen nieuwe diensten, geen extra bibliotheken, Modern Web Guidance bij elk nieuw onderdeel, tests voor de spelmotor.

## Wat we hergebruiken

| Onderdeel | Waar | Voor Tournee |
|---|---|---|
| Kaartsets, trekken en ontdubbelen | `src/data/`, `src/spel/` | nummers voor muziekvakken, duels en minigames |
| Spotify afspelen | `src/spotify/speler.ts` | afspelen, pauzeren, willekeurig startpunt |
| Tijdlijn en plek kiezen | `src/schermen/Tijdlijn.tsx` | het muziekvak ("leg in je tijdlijn") |
| Hints en jokers | `src/spel/hints.ts` | het jokervak en de hint-joker uit de Platenzaak |
| Antwoorden keuren | `src/spel/vergelijk.ts` | Snelste vinger, karaoke, artiest en titel |
| Animaties, confetti, trillen | `src/onderdelen/Effecten.tsx` | munten, gouden plaat, winnaar |
| Geluidseffecten | `src/onderdelen/geluid.ts` | dobbelsteen, stappen, munten, kopen |
| Spel instellen in stappen | `src/schermen/Spelen.tsx` | "Tournee instellen" in 4 stappen |
| Spelmenu, bevestigen | `<dialog>`-onderdelen | Platenzaak, keuzes, spel verlaten |
| Online meespelen en tafelscherm | `src/online/`, `Tafelscherm.tsx` | gasten gooien en raden zelf; het bord op een groot scherm |

## Wat er nieuw bij komt

Alles van Tournee komt in een eigen map, `src/tournee/`:

- **`borden.ts`**: de drie borden als gegevens. Per vak: soort, positie (x, y) en het volgende vak of de volgende vakken. Een splitsing is een vak met twee volgende vakken. Plekken met een eigen regel (Bar, Danstent, Londen…) zijn een eigenschap van een vak. De posities nemen we over uit het ontwerp.
- **`motor.ts`**: de spelregels als pure functies (toestand + actie → nieuwe toestand), net als het gewone spel. Daarmee werken opslaan, herstellen na sluiten en "Ongedaan maken" vanzelf.
- **`minigames/`**: elke minigame is een los object (id, naam, uitleg, hoe er gespeeld wordt, hoe er munten verdeeld worden). Net als de hints, zodat er later makkelijk minigames bij kunnen.
- **`spullen.ts`**: de spullen uit de Platenzaak, ook als losse objecten.
- **Schermen**: `TourneeInstellen.tsx`, `Tournee.tsx` (het spel), `Bord.tsx` (de tourkaart als SVG), `Minigame.tsx`, `Platenzaak.tsx`.

**Toeval in de acties.** De dobbelsteen, de verrassingskaart en de nieuwe plek van de gouden plaat worden geloot vóórdat de actie de motor in gaat, en de uitkomst staat in de actie zelf, bijvoorbeeld `{ type: 'gooi', worp: 4 }`. Zo geeft het opnieuw afspelen van de acties altijd hetzelfde spel, en kan "Ongedaan maken" geen andere worp opleveren.

**Lopen in stapjes.** Na een worp loopt de pion vak voor vak. Bij een splitsing, bij de Platenzaak en bij de gouden plaat stopt het lopen even voor een keuze ("Hoofdroute of backstage?", "Wil je stoppen?"). De motor rekent uit tot waar de pion zonder keuze kan lopen. Het scherm laat de pion die vakjes één voor één lopen.

**De tourkaart op de telefoon.** Een groot bord past niet leesbaar op een telefoon. Je ziet een ingezoomd stuk rond de pion die aan de beurt is, en het beeld schuift mee. Onderaan staat een minikaart van het hele bord. Op een groot scherm zie je het hele bord.

## De stappen

Elke stap eindigt met tests, een build, een upload en uitleg hoe Mike het kan testen.

### T1 · Speelbare basis op De Kroeg (gebouwd)
- Tournee instellen: spelers (2–8), de tourkaart en het aantal rondes (10, 15 of 20). In deze stap is er alleen De Kroeg. Kaartsets kiezen komt in T2, want pas dan speelt er muziek.
- Het bord De Kroeg, met de pionnen en de stand (platen en munten).
- Gooien met de dobbelsteen en lopen, met de kortere route over de dansvloer als keuze.
- De eenvoudige vakken: Start (tourgeld), muntvak, pechvak, jokervak.
- De gouden plaat kopen en verhuizen.
- Na de laatste ronde: de winnaar (meeste platen, bij gelijkspel meeste munten).
- Opslaan, verder spelen na sluiten, ongedaan maken.
- Telefoon doorgeven: geen online spelen in deze stap.

**Klaar als:** je met 2 spelers een kort potje van 10 rondes kunt spelen tot de winnaar.

### T2 · Muziek op het bord (gebouwd)
- **Muziekvak:** het nummer speelt en je legt het in je eigen tijdlijn. Goed is 5 munten, met artiest en titel erbij 2 extra. Op De Kroeg raad je alleen "vóór of na" een jaartal.
- **Duelvak:** daag iemand uit. Wie het jaartal het dichtst raadt, krijgt 5 munten van de ander.
- **Mikester!-vak:** steel 5 munten van een speler naar keuze.
- **Verrassingsvak:** een stapel verrassingskaarten, zoals "Radiohit: iedereen 2 munten" of "Ruil van plek met de leider".
- De plekken van De Kroeg: Bar, Jukebox, Karaoke en Biljart.
- Gebouwd: kaartsets kiezen bij het instellen (stap 3), iedereen begint met één open kaart, jokers geven een hint op muziek- en karaokevakken, en bij het duel typen beide spelers hun jaartal (telefoon doorgeven). Een tour van vóór T2 heeft geen nummers: muziekvakken sla je dan over.

**Klaar als:** alle vakken van De Kroeg werken.

### T3 · Bewegen, animaties en geluid (gebouwd)
- Een dobbelsteen die rolt, een pion die vak voor vak loopt, een camera die meeschuift en de minikaart.
- Munten die naar de stand vliegen, een feestmoment bij de gouden plaat en een winnaarsscherm met confetti.
- Geluiden voor gooien, stappen, munten en kopen.
- Bij "minder beweging" alleen rustige overgangen.
- Gebouwd: camera die op een smal scherm inzoomt en met de pion meeschuift, minikaart onder het bord met de knop "Hele kaart", rollende dobbelsteen met rammelgeluid, pion die per vak springt, korte stand bovenaan (blijft in beeld) waar munten naartoe vliegen, feest met draaiende plaat bij het kopen van de gouden plaat (kassa en fanfare), en de winnaar met opbouw (tromgeroffel, confetti, eindstand een voor een).

**Klaar als:** een beurt er net zo levendig uitziet als de tafel in het gewone spel.

### T4 · Minigames (gebouwd)
- Na elke ronde speelt de hele groep een minigame. De winnaars krijgen munten.
- Eerst drie minigames:
  - **Wie zit het dichtst bij?** Iedereen raadt het jaartal.
  - **Snelste vinger:** de buzzer, en daarna artiest en titel.
  - **Tijdlijn-sprint:** drie fragmenten op volgorde van jaartal leggen.
- Zonder online spelen zeggen spelers hun antwoord hardop en tikt de host het in.
- Daarna: **Ouder of jonger?**, **Intro-race** en **2 tegen 2**. Zie de open vragen.
- Gebouwd: na de laatste speler van elke ronde (ook de laatste ronde) een minigame, aan of uit bij het instellen (stap 4). Een rad kiest de minigame (niet twee keer dezelfde achter elkaar, alleen als er genoeg nummers zijn). De host tikt de antwoorden in (jaartal per speler, of de volgorde uit een keuzelijst); bij Snelste vinger tikt hij "Iemand weet het! Onthul" en daarna wie het eerst goed had. Te weinig nummers: de minigame valt af. Code: `src/tournee/minigames.ts` (getest) en `src/tournee/Minigame.tsx`.

**Klaar als:** na elke ronde een minigame volgt en de munten kloppen.

### T5 · De Platenzaak en spullen (gebouwd)
- De Platenzaak: stoppen als je erlangs loopt, en spullen kopen. Je draagt maximaal 3 spullen.
- De spullen: dubbele dobbelsteen, hint-joker, valstrik, tourbus en platenroof.
- Spullen gebruiken aan het begin van je beurt.
- Gebouwd: winkel als je op of langs een Platenzaak komt (hint-joker 5, valstrik 6, dubbele dobbelsteen 8, tourbus 12, platenroof 30 munten), een rugzak onder de knop Gooien, de valstrik leggen door een vak op de tourkaart aan te tikken (of te bladeren), en hint-jokers ook bij duels en minigames (telefoon doorgeven, hint daarna verbergen). Een valstrik blijft de hele tour liggen; de tourbus geeft geen tourgeld.

**Klaar als:** alle spullen werken en "Ongedaan maken" ze netjes terugdraait.

### T6 · Festivalterrein, Wereldtournee en de finale
- **Festivalterrein:** het bord, de backstage-route voor 5 munten en de zes plekken (Hoofdpodium, Danstent, Foodtrucks, Camping, Platenzaak, Ingang).
- **Wereldtournee:** het bord, de vier steden, de twee vluchten, de valstrikken, een gouden plaat die elke 3 rondes verhuist en zwaardere muziekvragen (jaartal én artiest).
- Kiezen van de tourkaart bij het instellen (stap 2 van 4, zoals in het ontwerp).
- **Finale:** in de laatste 5 rondes tellen munt- en pechvakken dubbel.
- **Bonusplaten** aan het eind: Muziekkenner, Muntenkoning en Minigamekampioen.

**Klaar als:** alle drie de borden speelbaar zijn van begin tot eind.

### T7 · Online: telefoons als controller en het bord op een groot scherm
- Gasten gooien, kiezen hun route, kopen spullen en doen minigames op hun eigen telefoon. Alleen de host speelt muziek af.
- Het tafelscherm toont het hele bord met de stand en de QR-code om mee te doen.
- Nieuwe soorten verzoeken van gasten (zoals gooien, route, kopen, minigame-antwoord). Daarvoor verandert `database.rules.json`, en Mike moet de nieuwe regels in Firebase plakken. De regelstest (`npm run test:regels`) draai ik alleen met toestemming.
- Geen spoilers: titel, artiest, jaar en track-ID gaan pas na het onthullen naar gasten, ook bij minigames.

**Klaar als:** een potje met twee telefoons en een laptop als groot scherm werkt.

## Stand per stap, met de bestanden

- **Tournee** (feestbordspel, werktitel): bouwplan `docs/bouwplan-tournee.md`, ontwerp https://claude.ai/artifact/YUbHstHsrwNZXnePLVv7MU. Eigen map `src/tournee/`; het gewone spel blijft ongewijzigd. Toeval staat in de actie zelf (ongedaan maken en herstellen geven hetzelfde spel). Opgeslagen in IndexedDB-tabel `spel`, sleutel `tournee`. Vraagt een Spotify-login (muziekvakken, minigames).
  - ✅ T1 basis op De Kroeg: bord (`borden.ts`), motor (`motor.ts`, getest), tourkaart (`Bord.tsx`), dobbelsteen, lopen, gouden plaat, winnaar.
  - ✅ T2 muziek op het bord: instellen in 4 stappen (`TourneeInstellen.tsx`), muziekvak, duel, Mikester!-vak, verrassingen (`verrassingen.ts`), Bar, Karaoke, Jukebox, Biljart, jokers (`Panelen.tsx`).
  - ✅ T3 animaties en geluid: camera en minikaart (`Bord.tsx`, getest), korte stand met vliegende munten, plaatfeest, winnaar met opbouw; geluiden `dobbel`, `stap`, `kassa`.
  - ✅ T4 minigames na elke ronde (Wie zit het dichtst bij?, Snelste vinger, Tijdlijn-sprint), gekozen met een rad, aan/uit bij het instellen: `minigames.ts` (getest), `Minigame.tsx`.
  - ✅ T5 Platenzaak en spullen: stoppen als je erlangs loopt, rugzak met hooguit 3 spullen, gebruiken vóór het gooien (hint-jokers zodra er een nummer speelt, ook bij duel en minigame). Een valstrik blijft de hele tour liggen. `spullen.ts` (prijzen), `Platenzaak.tsx`, regels in `motor.ts` (getest in `spullen.test.ts`).
  - ✅ T6 Festivalterrein, Wereldtournee en finale: regels per bord (`borden.ts`, `motor.ts`, getest in `borden-regels.test.ts`), bonusplaten (`bonus.ts`, `Bonusplaten.tsx`), tourkaart met steden en vluchten (`Bord.tsx`). Uitwerking in `NOTES.md`.
  - ✅ T7 Tournee online: zie `docs/online.md`. Getest en goedgekeurd op 19 december 2026.

## Open vragen (met mijn voorstel)

1. **Teams in Tournee?** Voorstel: niet in de eerste versie. Iedereen speelt voor zichzelf.
2. **Intro-race (2, 5 en 10 seconden muziek).** Spotify reageert via internet met een vertraging van een fractie van een seconde tot een seconde. Precies 2 seconden laten horen lukt daardoor niet betrouwbaar. Voorstel: langere stukjes (5, 10 en 20 seconden), of deze minigame later bouwen en eerst testen.
3. **Hoeveel nummers zijn er nodig?** Een potje van 15 rondes met 4 spelers gebruikt ongeveer 40 tot 60 nummers (muziekvakken, duels en minigames). Voorstel: bij het instellen waarschuwen als de gekozen sets te weinig kaarten hebben.
4. **Je tijdlijn op het muziekvak.** Voorstel: iedere speler begint met één open kaart, net als in het gewone spel. Je tijdlijn groeit tijdens de tour, en "Muziekkenner" gaat naar wie de meeste kaarten in zijn tijdlijn heeft.
5. **Prijzen en bedragen** (gouden plaat 15/20/25 munten, spullen 5–30 munten, tourgeld 5). Voorstel: zo bouwen als in het ontwerp en na de eerste potjes bijstellen. Ze staan op één plek in `borden.ts` en `spullen.ts`.
6. **Naam van de modus.** "Tournee" is een werktitel. Hij kan nog veranderen tot T1 af is.

## Modern Web Guidance

Bij elke stap zoek ik eerst de passende gidsen en bouw ik daarnaar. Te verwachten onderwerpen: SVG en iconen voor het bord, overgangen en beweging (pion, camera, dobbelsteen) met `prefers-reduced-motion`, formulieren voor het instellen en het intikken van jaartallen, `<dialog>` voor de Platenzaak en keuzes, en live-meldingen voor schermlezers ("Lisa gooit 4").
