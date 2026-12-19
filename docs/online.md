# Online: meespelen en tafelscherm

Hoort bij `CLAUDE.md` (daar staan de regels die altijd gelden).

## Meespelen op eigen telefoon (fase 7, gebouwd)
- Mike (host) start een spel en krijgt een **spelcode + QR-code** op zijn scherm. Vrienden scannen die en openen Mike Drop in hun browser. Geen Spotify, geen account en geen installatie nodig voor gasten.
- Bij teamspel kiest een gast na zijn naam ook zijn team (of de host deelt hem in). Op zijn telefoon ziet hij dan de gegevens van zijn team, en de buzzer en Mikester! gelden voor zijn team.
- Gasten vullen hun naam in en zien op hun eigen telefoon:
  - hun eigen tijdlijn, kaarten, munten en jokers;
  - de stand van iedereen en wie er aan de beurt is;
  - na het onthullen: jaar, artiest en titel.
- **Alleen wie aan de beurt is legt de kaart.** Speelt die op een eigen telefoon, dan legt en onthult de host niet voor hem; alleen als die telefoon het niet doet, kan de host de beurt overnemen via het spelmenu ("Beurt hier spelen").
- **Zelf je beurt spelen (december 2026):** een gast die aan de beurt is (bij teams: elk lid van het team aan de beurt) trekt de kaart, bedient de muziek (pauze, +10 s, opnieuw), kiest zijn plek, onthult, geeft aan of hij artiest en titel wist (of Mike Drop) en tikt Volgende. De host voert geldige acties meteen uit (`verzoekGeldig` in `src/online/protocol.ts`, getest) en kan alles ongedaan maken. Ook "Naar de winnaar" kan vanaf een gast; gasten zien eerst de onthulling en pas daarna de winnaar (`winnaarTonen` in de spelstand).
- **Buzzer voor de open ronde:** tijdens het luisteren tikt een gast "Ik weet het!" en typt artiest en titel. Na het onthullen, als de speler aan de beurt "Nee" zei, keurt het spel de antwoorden zelf in volgorde van versturen (`src/spel/vergelijk.ts`, vergevingsgezind voor tikfouten, getest): fout = munt kwijt, de eerste die goed is krijgt een munt. De getypte antwoorden blijven bij de host en ziet alleen de host (na het onthullen), om te kunnen corrigeren.
- Knop "Mikester!" (stelen) en "Joker" ook op de telefoon van de gast. Die gaan meteen door (de app controleert of het mag).
- **Alleen de host speelt muziek af.** Gasten kunnen alleen hun eigen acties doen; die lopen via de host.
- **Nooit spoilers naar gasten sturen:** titel, artiest, jaar en track-ID gaan pas naar de gasten **na** het onthullen (niet alleen verbergen in de UI, echt niet versturen).
- Realtime-koppeling: gebruik **Firebase Realtime Database** (gratis Spark-abonnement) met anonieme login, tenzij je een duidelijk betere optie ziet. Leg mij precies uit hoe ik het Firebase-project aanmaak.
  - Beveiligingsregels: alleen wie de spelcode heeft, kan meedoen (spelcode lang genoeg om niet te raden); alleen de host kan de spelstatus wijzigen; gasten kunnen alleen hun eigen buzzer/acties schrijven.
  - Er worden alleen spelnamen en scores opgeslagen, niets van Spotify.
  - Opruimen na 24 uur: het Spark-abonnement heeft geen Cloud Functions. Daarom verwijdert de host-app zijn spel bij het afsluiten en oude spellen bij het starten, en weigeren de beveiligingsregels spellen ouder dan 24 uur.
- Werkt de verbinding niet, dan moet het spel gewoon doorgaan op de telefoon van de host (zoals in fase 4).
- **Gebouwd in fase 7:** geen Firebase-bibliotheek, maar de REST-API met fetch + EventSource (`src/online/`): klein en past binnen de CSP. Openbare spelstand zonder spoilers: `publiekeStaat` in `src/online/protocol.ts` (getest). Host-paneel: `src/schermen/OnlineHost.tsx`; acties van gasten uitvoeren en de open ronde keuren: `src/schermen/Spel.tsx`; gastscherm `#/mee/<code>`: `src/schermen/Meespelen.tsx`. Regels: `database.rules.json` (testen tegen de echte database: `npm run test:regels`). Uitleg voor het Firebase-project: `docs/firebase-instellen.md`. Config via `VITE_FIREBASE_API_KEY` en `VITE_FIREBASE_DATABASE_URL` (`.env` en `deploy.yml`); leeg = functie uit.

## Tafelscherm
- **Tafelscherm `#/tafel/<code>`** (`src/schermen/Tafelscherm.tsx`): een tablet, laptop of tv die meekijkt met een online spel (geen speler, stuurt niets, speelt geen muziek wel de geluidseffecten). Toont de tafel groot met ieders tijdlijn, de QR-code om mee te doen, hints en de winnaar. Te openen via het adres in het host-paneel of "Alleen meekijken als tafelscherm" bij Meedoen. Gebruikt dezelfde geluiden als gasten (`src/onderdelen/useSpelGeluiden.ts`).

## Tv zonder typen (`…/tv`, gebouwd: TV1 tot en met TV3 uit `docs/bouwplan-tv.md`)
- Vast adres `…/mikedrop/tv` (`tv/index.html` bij de build). De tv maakt een **tv-code** (in zijn opslag en achter de `#`, dus ook in de bladwijzer) en toont die als QR-code naar `#/koppel/<tv-code>`.
- De telefoon koppelt (`src/schermen/Koppelen.tsx`: camera, in-app scannen of code typen; naam, loskoppelen; ook via Instellingen → Tv).
- **Op tv tonen** (`src/schermen/TvKaart.tsx`, in het spelmenu en bij Tournee boven Meespelen) zet het spel online en schrijft `tv/<tv-code>` = spelcode + servertijd. De tv (`src/schermen/TvScherm.tsx`) luistert en toont het bestaande tafelscherm. Bij koppelen wordt alleen de tijd geschreven, zodat de tv “gekoppeld” kan tonen.
- 24 uur na de laatste tik gaat een nieuw spel of een nieuwe tour vanzelf online en naar die tv. “Niet meer op tv” of “Online stoppen” zet dat uit.
- Spel weg: de tv gaat terug naar “Wachten op een spel”. Nieuwe app-versie: de tv ververst zichzelf op het wachtscherm.
- Beeld: beide tafelschermen passen zonder scrollen op het grote scherm en zijn met pijltjes en OK te bedienen (`src/onderdelen/TvVlak.tsx`, `pijltjes.ts`; zie "Groot scherm" in `NOTES.md`). Doel: tv's vanaf 2023.
- Uitleg in de app: op het koppelscherm (`#/koppel`) staat per soort tv hoe je de pagina bewaart. Android TV en Google TV hebben eerst een browser-app nodig.
- Logica en opslag: `src/online/tv.ts` (getest). **De Firebase-regels zijn aangepast**: plak de nieuwe `database.rules.json`.

## Tournee online (T7, gebouwd)
- Zelfde spelcode, QR-code en database als het gewone spel; de host zet de tour online onderaan het speelscherm (`OnlinePaneel`). Een nieuwe of gestopte tour verwijdert het online spel.
- Gasten kiezen hun naam uit de tour (nieuwe namen kunnen niet: de spelers liggen vast bij de start).
- Op hun telefoon (`src/schermen/TourneeMee.tsx`): in hun beurt gooien, spullen gebruiken en kopen, route kiezen, gouden plaat kopen, muziekvakken, plekken; bij een duel raadt ieder op de eigen telefoon; bij minigames antwoordt iedereen tegelijk. Kaart, stand en eigen tijdlijn staan erbij.
- Spelers zonder telefoon spelen op de telefoon van de host; de host kan altijd alles zelf tikken.
- Minigames: hebben alle spelers hun antwoord ingestuurd, dan onthult de host-app vanzelf. Bij Snelste vinger drukt de snelste op "Ik weet het!" en kiest de host wie het goed had.
- Tafelscherm (`src/schermen/TourneeTafel.tsx`): hele tourkaart, wie aan de beurt is, onthulde nummers, minigame-uitslag, stand en QR-code.
- Techniek: `src/online/tourneeProtocol.ts` (openbare stand zonder spoilers, `tourMag`, getest), `useTourneeHost.ts`, gedeelde kamer in `useKamer.ts`; uitvoeren van zetten in `src/tournee/Tournee.tsx` (`voerUit`). Zet = verzoek met `soort: 'tour'`, `actie`, en zo nodig `keuze`, `doel`, `getal`.
- **De Firebase-regels zijn voor T7 aangepast**: plak de nieuwe `database.rules.json` (zie `docs/firebase-instellen.md`, stap 4), anders komen zetten van gasten niet aan.
