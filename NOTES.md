# NOTES – Mike Drop

Korte stand van het project (december 2026). De volledige spec staat in `CLAUDE.md`, het plan voor het bordspel in `docs/bouwplan-tournee.md`.

## Wat af is
- **Fase 0–7 (gewone spel):** Spotify-login (PKCE), kaartsets uit playlists, jaar opzoeken (MusicBrainz), spelen zonder kaarten (spelmotor, munten, jokers, Mikester!, Mike Drop, teams), QR-scanner en PDF, iPhone-inlogroute, online meespelen via Firebase (gasten spelen zelf hun beurt), tafelweergave en tafelscherm.
- **Tournee (feestbordspel):** T1 basis op De Kroeg, T2 muziek op het bord, T3 animaties en geluid, T4 minigames, T5 Platenzaak en spullen.
- **Nog niet:** T6 Festivalterrein, Wereldtournee en finale, T7 Tournee online.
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
| `src/tournee/spullen.ts` | Spullen uit de Platenzaak: naam, uitleg, prijs, maximum |
| `src/tournee/minigames.ts` | Minigames als losse objecten, uitslag en munten (getest) |
| `src/tournee/Tournee.tsx` | Speelscherm van Tournee: lopen, muziek, minigames aansturen |
| `src/tournee/Platenzaak.tsx` | Winkel, rugzak, en een vak kiezen voor de valstrik |
| `src/tournee/Minigame.tsx`, `Panelen.tsx`, `Bord.tsx` | Minigamepaneel; losse panelen; tourkaart als SVG met camera en minikaart |
| `src/tournee/TourneeInstellen.tsx` | Tour instellen in 4 stappen |
| `database.rules.json` | Firebase-regels (testen: `npm run test:regels`, alleen met toestemming) |

## Hoe de spelstatus werkt
- Beide spellen bewaren **alleen een lijst acties**. De toestand is `speelAf(acties)`: de acties één voor één door `pasToe(toestand, actie)`.
- Ongedaan maken = de laatste actie weghalen en opnieuw afspelen. Herstellen na sluiten = de lijst uit IndexedDB lezen (tabel `spel`, sleutel `tournee` voor Tournee).
- **Toeval zit in de actie zelf** (worp, getrokken kaart, verrassing, nieuwe plek van de plaat, gekozen minigame). Opnieuw afspelen geeft dus altijd hetzelfde spel.
- Een ongeldige actie geeft dezelfde toestand terug; het scherm voegt hem dan niet toe.
- Tournee: de fase (`t.fase.soort`) bepaalt wat er kan: `gooien`, `route`, `plaat`, `winkel`, `muziek`, `duel`, …, `geland`, `minigame`, `einde`.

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

## Gemaakte keuzes
- Geen backend, geen Firebase-bibliotheek (REST), geen extra bibliotheken, strenge CSP met Trusted Types.
- Opslag alleen met prefix `mikester.` en IndexedDB `mikester` (bewust niet hernoemd na Mike Drop). QR-code blijft `MK:`.
- Nooit spoilers vóór het onthullen, ook niet naar gasten (echt niet versturen).
- Tournee is een aparte modus; het gewone spel blijft ongewijzigd. Eerst één telefoon (doorgeven), online pas in T7.
- Minigames: na elke ronde, ook de laatste; standaard aan. Gelijk bij "dichtst bij" deelt de plaats. Ingetikte antwoorden staan niet in de acties, alleen op het scherm (blijven staan na Ongedaan maken).
- Valstrik: blijft de hele tour liggen (hij kost 6 en levert 5 per keer op), één per vak, zichtbaar voor iedereen; je eigen valstrik kost niets.
- Alle UI volgens Modern Web Guidance; bij "minder beweging" geen animaties.

## Bekende bugs en open punten
- iPhone als **host** niet getest (installeren via Safari, Spotify-login, scannen, PDF). iPhone als gast werkt.
- Tournee nog niet online (T7); de tegel staat op Spelen en vraagt daardoor een Spotify-login.
- Tours van vóór T2 hebben geen nummers, tours van vóór T4 geen minigames, tours van vóór T5 een dichte Platenzaak.
- Willekeurig startpunt: op sommige apparaten hoor je heel kort het begin, als Spotify het volume niet op afstand laat regelen.
- Open vragen uit het bouwplan: Intro-race (Spotify reageert niet precies genoeg op 2 seconden), teams in Tournee, prijzen bijstellen na de eerste potjes.
