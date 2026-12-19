# NOTES – Mike Drop

Korte stand van het project (december 2026). De harde regels en een wegwijzer staan in `CLAUDE.md`, de volledige spec in `docs/`, het plan voor het bordspel in `docs/bouwplan-tournee.md`.

## Wat af is
- **Fase 0–7 (gewone spel):** Spotify-login (PKCE), kaartsets uit playlists, jaar opzoeken (MusicBrainz), spelen zonder kaarten (spelmotor, munten, jokers, Mikester!, Mike Drop, teams), QR-scanner en PDF, iPhone-inlogroute, online meespelen via Firebase (gasten spelen zelf hun beurt), tafelweergave en tafelscherm.
- **Tournee (feestbordspel):** T1 basis op De Kroeg, T2 muziek op het bord, T3 animaties en geluid, T4 minigames, T5 Platenzaak en spullen (T5 getest en goedgekeurd door Mike op 19 december 2026).
- **Tournee T6:** Festivalterrein, Wereldtournee, finale en bonusplaten gebouwd op 19 december 2026. Door Mike goedgekeurd.
- **Tournee T7 (online):** gebouwd en door Mike goedgekeurd op 19 december 2026; de nieuwe Firebase-regels staan in Firebase.
- **Tv zonder typen (`docs/bouwplan-tv.md`):** TV1 (vast adres `/tv`, koppelen, “Op tv tonen”) gebouwd, live en goedgekeurd op 19 december 2026: koppelen, tonen en vanzelf volgen werkten op de tv in de bar. De oudere Samsung UE55M5520 (2017) kan de app niet draaien (browser te oud) en wordt niet gebruikt.
- **TV2 (beeld geschikt voor tv):** gebouwd, live en op de tv goedgekeurd door Mike op 19 december 2026. Vooraf gecontroleerd in de ingebouwde browser op 1280×720 en 1920×1080; het gedrag van oudere browsers (Chromium 94) is niet nagebootst.
- **TV3 (afronden):** gebouwd op 19 december 2026: uitleg “Bewaren op de tv” per soort tv op het koppelscherm, Privacy-scherm en documenten bijgewerkt. De menunamen per tv-merk zijn niet op een echte tv nagekeken.
- **Tempo en animaties (`docs/bouwplan-tempo-en-animaties.md`):** A1 gebouwd op 19 december 2026 (rustig tempo, grote dobbelsteen over het bord, aftellen, vak licht op, naam bij een nieuwe beurt, instelling Rustig / Normaal / Vlot, tikken om over te slaan). Alle tijden staan in `src/tournee/tempo.ts`; de tv en gasten lopen gelijk via `rolt` en `tempo` in de openbare stand. Nog niet door Mike getest (ook niet op tv en tweede telefoon). A1b gebouwd op 19 december 2026: elke minigame opent met aankomst, uitleg en 3-2-1 (`opening.ts`, `OpeningScherm.tsx`); het nummer wordt pas bij "Start!" getrokken. Nog niet getest met echte Spotify, tv en tweede telefoon. Daarna A2. Casten alleen als het nodig blijkt (`docs/bouwplan-tv.md`).
- Live: `https://mikedjong.github.io/mikedrop/` (GitHub Actions bij elke push naar `main`).

## Belangrijkste bestanden
| Bestand | Wat het doet |
|---|---|
| `src/router.ts` | Navigatie via `#/…`, schermwissels met View Transitions |
| `src/data/` | Datamodel, IndexedDB (`opslag.ts`), playlist importeren, titels opschonen, MusicBrainz, JSON export/import |
| `src/spotify/` | Login (PKCE), API met foutafhandeling, afspelen op een apparaat (`speler.ts`) |
| `src/spel/motor.ts` | Spelregels van het gewone spel (pure functies, getest) |
| `src/spel/stapel.ts` | Kaarten trekken en ontdubbelen |
| `src/spel/hints.ts`, `vergelijk.ts`, `tafel.ts` | Jokerhints, antwoorden keuren, tafelstand zonder spoilers |
| `src/schermen/Spel.tsx` | Speelscherm van het gewone spel, ook acties van gasten uitvoeren |
| `src/online/` | Firebase via REST + EventSource; `protocol.ts` bepaalt wat gasten zien en mogen |
| `src/schermen/Meespelen.tsx`, `Tafelscherm.tsx` | Scherm van gasten en van het grote scherm |
| `src/onderdelen/` | Effecten (confetti, munten), geluiden (`geluid.ts`, Web Audio), kleuren, dialoog, woordmerk |
| `src/tournee/motor.ts` | Spelregels van Tournee (pure functies, getest) |
| `src/tournee/borden.ts` | Borden als gegevens (vakken, routes, prijzen) |
| `src/tournee/bonus.ts`, `Bonusplaten.tsx` | Bonusplaten aan het eind: telling (getest) en scherm |
| `src/tournee/spullen.ts` | Spullen uit de Platenzaak: naam, uitleg, prijs, maximum |
| `src/tournee/minigames.ts` | Minigames als losse objecten, uitslag en munten (getest) |
| `src/tournee/Tournee.tsx` | Speelscherm van Tournee: lopen, muziek, minigames aansturen |
| `src/tournee/Platenzaak.tsx` | Winkel, rugzak, en een vak kiezen voor de valstrik |
| `src/tournee/Minigame.tsx`, `Panelen.tsx`, `Bord.tsx` | Minigamepaneel; losse panelen; tourkaart als SVG met camera en minikaart |
| `src/tournee/TourneeInstellen.tsx` | Tour instellen in 4 stappen |
| `src/online/tourneeProtocol.ts`, `useTourneeHost.ts`, `useKamer.ts` | Tournee online: openbare stand, zetten van gasten, gedeelde kamer (getest) |
| `src/schermen/TourneeMee.tsx`, `TourneeTafel.tsx`, `src/tournee/OnlineDelen.tsx` | Telefoon van een gast en groot scherm in Tournee |
| `src/online/tv.ts`, `src/schermen/TvScherm.tsx`, `Koppelen.tsx`, `TvKaart.tsx` | Tv zonder typen: codes en opslag (getest), tv-scherm, koppelen, “Op tv tonen” |
| `src/onderdelen/TvVlak.tsx`, `tvMaat.ts` | Groot scherm zonder scrollen: ontwerpvlak van 1280×720 dat meeschaalt; `PasIn` verkleint een blok dat niet past |
| `src/onderdelen/pijltjes.ts` | Tv-pagina bedienen met pijltjes en OK |
| `database.rules.json` | Firebase-regels (testen: `npm run test:regels`, alleen met toestemming) |

## Hoe de spelstatus werkt
- Beide spellen bewaren **alleen een lijst acties**. De toestand is `speelAf(acties)`: de acties één voor één door `pasToe(toestand, actie)`.
- Ongedaan maken = de laatste actie weghalen en opnieuw afspelen. Herstellen na sluiten = de lijst uit IndexedDB lezen (tabel `spel`, sleutel `tournee` voor Tournee).
- **Toeval zit in de actie zelf** (worp, getrokken kaart, verrassing, nieuwe plek van de plaat, gekozen minigame). Opnieuw afspelen geeft dus altijd hetzelfde spel.
- Een ongeldige actie geeft dezelfde toestand terug; het scherm voegt hem dan niet toe.
- Tournee: de fase (`t.fase.soort`) bepaalt wat er kan: `gooien`, `route`, `plaat`, `winkel`, `muziek`, `duel`, …, `geland`, `minigame`, `bonus`, `einde`.

## Minigames: starten en afronden
1. Op `geland` van de laatste speler van een ronde geeft `volgende` de fase `minigame` (met `id: null`), als `t.minigames` aan staat. Anders meteen de volgende ronde.
2. `{ type: 'minigame', id }`: het scherm loot de minigame (niet dezelfde als `vorigeMinigame`, en alleen als er genoeg nummers zijn) en laat het rad draaien.
3. `{ type: 'mgKaarten', kaarten, startMs }`: de nummers (1, of 3 bij de sprint). Nog een keer = vervangen als een nummer niet afspeelt.
4. `{ type: 'mgOnthul', antwoorden }`: jaartal of volgorde per speler (de host tikt ze in), leeg bij Snelste vinger. De munten worden meteen uitgedeeld.
5. Snelste vinger: daarna `{ type: 'mgWinnaar', speler | null }`.
6. `{ type: 'overslaan' }` als er geen nummers zijn: de minigame valt af.
7. `volgende` (pas als de munten bekend zijn) → volgende ronde, of na de laatste ronde het einde.

## Spullen (T5)
- Kopen: fase `winkel` als je op of langs een Platenzaak komt, met `winkelKoop` (zo vaak je wilt) en `winkelUit` (verder lopen). Met minder dan 5 munten of een volle rugzak loop je door met een melding.
- Gebruiken: `{ type: 'gebruik', spul }` in de fase `gooien`; bij de valstrik met `vak`, bij de platenroof met `van`. Meer spullen in één beurt mag; de dubbele dobbelsteen één keer per beurt (`gooi` krijgt dan ook `stenen`).
- Een hint-joker telt als gewone joker (`aantalJokers`) en gaat als eerste op. Bij duel en minigame staat in de actie `speler` (en `nr` = welk fragment).
- De tourbus gaat rechtstreeks: geen tourgeld en geen vakken onderweg.
- Nieuwe tours hebben `winkel: true` in de startactie. Oudere tours niet, anders zou opnieuw afspelen een ander spel geven.

## Borden, finale en bonusplaten (T6)
- Alles wat per bord verschilt, staat als gegevens in `borden.ts` (`tol`, `korting`, `karaoke`, `plaatElke`, `optredenElke`, `muziekvraag`). Regels getest in `borden-regels.test.ts`.
- **Betaalde routes** (`tol`): betalen bij de splitsing. Te weinig munten = de route valt weg en je loopt gewoon door, met een melding. `totPlaat` (`Bord.tsx`) telt alleen routes die je kunt betalen.
- **Festivalterrein:** Danstent (langs lopen) kiest de minigame na de ronde (`gekozenMinigame`); Foodtrucks geeft 1 spul gratis, behalve platenroof; Camping slaat je volgende beurt over (`slaapt`); Hoofdpodium geeft iedereen 3 munten na elke 5 rondes.
- **Wereldtournee:** Theater is een minigame midden in de ronde (`extra: true`), daarna is de volgende speler aan de beurt. Op een muziekvak zijn kaart en 5 munten alleen voor plek én artiest goed; die worden pas bij de actie `titel` uitgedeeld. De gouden plaat verhuist na elke 3 rondes: het scherm loot de plek (`plaatNaar` in `volgende`).
- **Finale** (`isFinale`): in de laatste 5 rondes tellen munt- en pechvakken dubbel. Bij 10 rondes is dat de halve tour.
- **Bonusplaten:** fase `bonus` na de laatste ronde; de platen zijn dan al bijgeteld. Gelijk bovenaan = allemaal een plaat.
- `nieuws` in de toestand: wat er tussen twee beurten gebeurde (slapen, optreden, plaat verhuisd, finale begint).
- Finale en bonusplaten gelden alleen met `finale: true` in de startactie (nieuwe tours).

## Gemaakte keuzes
- Geen backend, geen Firebase-bibliotheek (REST), geen extra bibliotheken, strenge CSP met Trusted Types.
- Opslag alleen met prefix `mikester.` en IndexedDB `mikester` (bewust niet hernoemd na Mike Drop). QR-code blijft `MK:`.
- Nooit spoilers vóór het onthullen, ook niet naar gasten (echt niet versturen).
- Tournee is een aparte modus; het gewone spel blijft ongewijzigd. Spelen kan op één telefoon (doorgeven) of online met eigen telefoons (T7).
- Minigames: na elke ronde, ook de laatste; standaard aan. Gelijk bij "dichtst bij" deelt de plaats. Ingetikte antwoorden staan niet in de acties, alleen op het scherm (blijven staan na Ongedaan maken).
- Valstrik: blijft de hele tour liggen (hij kost 6 en levert 5 per keer op), één per vak, zichtbaar voor iedereen; je eigen valstrik kost niets.
- Alle UI volgens Modern Web Guidance; bij "minder beweging" geen animaties.

## Groot scherm (TV2)
- Vanaf 900 breed, 500 hoog en liggend geldt het ontwerpvlak; telefoons houden het gewone, scrollende scherm. Maten voor het grote scherm staan in `styles.css` onder `.tv-vlak.aan`.
- Tv’s van 2023 draaien Chromium 94. Daarom: schalen met `transform`, terugval in `@supports not (…)` voor `color-mix` en voor losse `translate`/`rotate`, en `build.target` in `vite.config.ts`. **Nieuwe stijl op de tv-schermen met `color-mix` of `translate` heeft ook een terugval nodig.** `:has`, `@container` en `dvh` werken daar niet.

## Bekende bugs en open punten
- iPhone als **host** niet getest (installeren via Safari, Spotify-login, scannen, PDF). iPhone als gast werkt.
- Tournee online: snelste vinger wordt door de host beoordeeld (geen getypt antwoord). De tegel staat op Spelen en vraagt van de host een Spotify-login.
- Tours van vóór T2 hebben geen nummers, tours van vóór T4 geen minigames, tours van vóór T5 een dichte Platenzaak, tours van vóór T6 geen finale en bonusplaten.
- Willekeurig startpunt: op sommige apparaten hoor je heel kort het begin, als Spotify het volume niet op afstand laat regelen.
- Open vragen uit het bouwplan: Intro-race (Spotify reageert niet precies genoeg op 2 seconden), teams in Tournee, prijzen bijstellen na de eerste potjes.
