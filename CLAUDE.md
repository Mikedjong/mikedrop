# Mike Drop – projectinstructies voor Claude Code

## Naam
- Het spel en de app heten **Mike Drop** (bedacht en gemaakt door Mike). Tot december 2026 heette het Mike Drop; hernoemd omdat dat te veel op Hitster leek.
- Gebruik de naam overal: app-titel, PWA-manifest (`name` en `short_name`: "Mike Drop"), startscherm, app-icoon en de kaarten (klein "MIKE DROP" op de QR-kant).
- Repository: `mikedrop`. GitHub Pages-adres: `https://<gebruikersnaam>.github.io/mikedrop/`. De lokale map heet nog `Mike Drop`.
- **Bewust niet hernoemd** (anders raken gegevens, back-ups of geprinte kaarten kwijt): de opslag (`mikester.`-prefix in localStorage, IndexedDB-database `mikester`), het back-upformaat `mikester-kaartset`, de inlogcode `mikester-login:`, de Trusted Types-policy `mikester-sw` en de QR-code `MK:`. Ook de steelactie heet nog **"Mikester!"**, en de bonus **"MIKE DROP!"** heet net als het spel.
- **Woordmerk** (`src/onderdelen/Woordmerk.tsx`, ontwerp december 2026): een schuine gouden stempel (rand goud #FFC94F, roze gloed) met **MIKE** (wit) en **DROP** (goud) onder elkaar in Unbounded 800, en ernaast een vallende roze microfoon met gouden valstreepjes (`VallendeMicrofoon`).
- **App-icoon "Stempel MD":** gouden schuine stempel met de letters MD op donker (#0D0B1A), roze gloed. De favicon is alleen de gouden letters MD. Gemaakt door `npm run icons` (`scripts/make-icons.mjs`; de letters worden paden uit Unbounded 800 via fontkit).- **Huisstijl:** donker thema. Achtergrond #0D0B1A, vlakken #1A1630, randen #2E2850, tekst #F5F3FF, gedempte tekst #A9A3C9. Lettertypes: Unbounded (koppen, getallen) en Inter (tekst).
  - **Neonkleuren, elk met een eigen taak** (ontwerp december 2026, niet alles roze): roze #FF4FB0 (merk: logo, Mike Drop, winnaar), violet #A673FF (muziek: afspeelknop, equalizer), oranje #FF8A3D (beslissen: Spelen, Trek een kaart, Onthul, Volgende = `.knop.groot`), blauw #5B8CFF (gewone knoppen, keuzes), cyaan #4FE3F0 (jokers, hints, scannen), goud #FFC94F (munten, Mikester!), groen #3DDC97 (goed, `.knop.goedknop`), rood #FF6B6B (fout, verwijderen), lime #C5F94A (online meespelen, buzzer).
  - **Spelerkleuren:** elke speler een eigen neonkleur op volgorde (roze, cyaan, goud, violet, oranje, blauw, lime, groen); teams houden hun teamkleur. De kleur van wie aan de beurt is (`--spelerkleur`) kleurt de naam, de gloed van de afspeelknop en de rij in de stand. **Decenniumkleuren** voor kaarten in de tijdlijn en het onthulde jaartal (alleen na onthullen): 60s violet, 70s oranje, 80s roze, 90s cyaan, 00s lime, 10s blauw, 20s goud. Code: `src/onderdelen/kleuren.ts` (getest).
  - **Animaties:** `src/onderdelen/Effecten.tsx` (equalizer, confetti, rollend jaartal, trillen, View Transitions). Kaart trekken schuift in, onthullen draait de kaart om, de tijdlijnkaarten schuiven op hun plek (View Transition), Mike Drop met microfoon, schok, confetti en trillen; munt erbij/eraf (`MuntEffect`); winst in twee stappen: eerst het antwoord met "… heeft 10 kaarten!" en de knop "Naar de winnaar" (muziek speelt nog), dan het winnaarsscherm met opbouw ("En de winnaar is…", beker, naam, confetti, kaart-voor-kaart). Alleen bij een verse winst; na herladen meteen het eindscherm. Schermwissels: vooruit van rechts, terug van links. Altijd: geen spoilers, kleur nooit het enige signaal, bij `prefers-reduced-motion` alleen fades of niets, geen extra bibliotheken; trillen alleen waar het kan (niet op iOS).
  - **Geluidseffecten:** `src/onderdelen/geluid.ts` (`speel('munt')` enz.), door de app zelf gemaakt met Web Audio: geen bestanden, geen bibliotheek, geen netwerk. Kort houden, zodat Spotify niet onderbroken wordt (op iPhone `navigator.audioSession.type = 'ambient'`). Aan/uit en volume in Instellingen (`geluidAan`, `geluidVolume`), aan/uit ook in het spelmenu. Gasten horen dezelfde geluiden op hun eigen telefoon (gestuurd door veranderingen in de spelstand: `useGastGeluiden` in `src/schermen/Meespelen.tsx`). Niveau: flink versterkt (`VERSTERKING`) met een begrenzer, want telefoonspeakers zijn zacht naast muziek (feedback Mike, december 2026). Geen achtergrondmuziek (bewuste keuze van Mike).
  - Lettertypes **lokaal meeleveren** (bijv. via `@fontsource`), niet via Google Fonts laden: werkt offline in de PWA en stuurt geen verzoeken naar Google.
- Naam, logo en ontwerp van Hitster komen nergens in de app of op de kaarten. Mike Drop heeft een eigen ontwerp.

## Wat we bouwen
Een eigen muziek-tijdlijnspel, geïnspireerd op Hitster, als web-app (PWA), alleen voor privégebruik met vrienden.
Spelers horen een nummer en moeten het op de juiste plek in hun tijdlijn leggen (op jaartal).
Reden voor het project: in bestaande spellen kennen we veel nummers niet en ontbreken genres.
Met deze app maken we sets van onze eigen Spotify-playlists.

- Eigenaar: één persoon met Spotify Premium. Alleen zijn telefoon speelt muziek af.
- Hoofdtoestel: Samsung Galaxy S25 (Chrome, Android). Moet later ook werken op iPhone (Safari).
- Taal van de interface: Nederlands.
- Geen backend, geen database op een server, geen gebruikersaccounts. Alles draait in de browser.

## Techniek
- Vite + React + TypeScript, als PWA (manifest, service worker, installeerbaar via "Toevoegen aan startscherm").
  - **Updates:** de service worker neemt een nieuwe versie meteen over (`skipWaiting` + `clientsClaim` in `vite.config.ts`; oudere versies krijgen het bericht `SKIP_WAITING`). De app kijkt elk half uur en bij terugkomen of er een update is en toont dan bovenaan "Er is een nieuwe versie" met **Vernieuwen** (`src/onderdelen/NieuweVersie.tsx`, `src/serviceWorker.ts`). Daarvóór wachtte een update tot alle vensters van de app dicht waren (laptop-tabblad bleef oud, december 2026).
- Opslag lokaal in IndexedDB (bijvoorbeeld via `idb` of Dexie).
- Hosting: GitHub Pages, deployment via GitHub Actions. Houd rekening met het base-pad (`/mikedrop/`).
  - De route `/callback` moet ook op GitHub Pages werken (GitHub Pages kent geen SPA-routing): maak bij de build een echte `callback/index.html` of gebruik een `404.html`-terugval.
- **Al in fase 1 deployen**, zodat alles vanaf het begin op de S25 getest kan worden (de telefoon kan `127.0.0.1` op de pc niet bereiken).
- QR scannen: gebruik een bewezen bibliotheek (bijvoorbeeld `html5-qrcode` of `@zxing/browser`). De camera werkt alleen via https of op 127.0.0.1.
- QR genereren + PDF: bijvoorbeeld `qrcode` + `jspdf` (of `pdf-lib`). Laad de PDF-code pas als die nodig is (lazy loading).
- Tests: Vitest, in elk geval voor de spelmotor en het opschonen van titels.
- Geen onnodige afhankelijkheden. Houd de bundel klein.

## Spotify-integratie
- Inloggen via Authorization Code Flow **met PKCE**. Nooit een client secret gebruiken of opslaan.
- Client ID komt uit `.env` (`VITE_SPOTIFY_CLIENT_ID`). Een Client ID mag openbaar zijn.
- Redirect URI's (met slash aan het eind, zodat GitHub Pages niet hoeft door te sturen): `http://127.0.0.1:5173/callback/` (lokaal, Spotify accepteert geen `localhost`) en `https://<gebruikersnaam>.github.io/mikedrop/callback/`. In Vite het base-pad `/mikedrop/` alleen bij de build gebruiken, zodat lokaal `/callback/` werkt.
- Scopes: alleen wat nodig is: `user-read-playback-state`, `user-modify-playback-state`, `playlist-read-private`, `playlist-read-collaborative`.
- Tokens opslaan in localStorage, de refresh token automatisch gebruiken. Duidelijke "Uitloggen"-knop.
- **iPhone:** in een geïnstalleerde PWA op iOS kan het inloggen in Safari terechtkomen (aparte opslag). Opgelost in fase 6: komt de terugkeer in een venster zonder PKCE-sleutel, dan toont de app een inlogcode om te kopiëren; in de app tik je "Inloggen afronden" (`InlogEldersFout`, `rondLoginAf` in `src/spotify/auth.ts`). De installatie-uitleg staat op `#/installeren`.
- **Afspelen:** de Web Playback SDK werkt niet in mobiele browsers. Gebruik daarom de Web API:
  - `GET /v1/me/player/devices` om de Spotify-app op de telefoon te vinden.
  - **Apparaatkeuze:** standaard de telefoon, maar ook een ander Spotify Connect-apparaat (bijv. een speaker) kunnen kiezen.
  - `PUT /v1/me/player/play` met `uris: ["spotify:track:<id>"]` en `device_id`.
  - Pauzeren/hervatten via de bijbehorende endpoints; "+10 s" via seek.
  - Als er geen actief apparaat is: toon de melding "Open eerst de Spotify-app en speel kort iets af" met een knop die Spotify opent (`spotify:`-link).
- **Let op:** Spotify heeft in februari 2026 de toegang beperkt. Nieuwe apps zitten op het **Personal**-niveau (vroeger "ontwikkelmodus"): eigenaar moet Premium hebben, eigenaar + max. 5 extra gebruikers (via User Management), minder endpoints en velden. **Controleer de actuele documentatie op developer.spotify.com** (o.a. de changelog onder `/personal/documentation/web-api/references/changes/`) voordat je endpoints of velden gebruikt. Stand december 2026:
  - Playlist-inhoud via `GET /v1/playlists/{id}/items` (`/tracks` is verwijderd). De inhoud komt alleen voor **eigen** playlists; van andere playlists alleen metadata. Toon dan: "Kopieer de playlist eerst naar je eigen account (in Spotify: ⋯ → Toevoegen aan andere playlist → Nieuwe playlist)."
  - `external_ids` (ISRC) is weer beschikbaar (teruggedraaid in maart 2026). `album.release_date` en albumafbeeldingen staan niet op de lijst met verwijderde velden; bevestig dit met een echte test in fase 1.
  - Verwijderd: o.a. `popularity`, `available_markets`, `linked_from`, `label`, en de batch-endpoints (`GET /tracks`, `GET /albums` enz.). Losse endpoints (`GET /tracks/{id}`) bestaan nog.
  - Speler-endpoints (`devices`, `play`, `pause`, `seek`) werken nog.
- Verwerk fouten netjes: 401 (token vernieuwen), 403 (geen toegang/Premium/niet toegestane gebruiker), 404 (geen apparaat), 429 met `"reason": "QUOTA_EXCEEDED"` (quotum op: **niet** opnieuw proberen, duidelijke melding), 429 zonder reden (even wachten en opnieuw proberen, met de Retry-After-header).
- Lukt afspelen van een kaart niet (nummer niet meer beschikbaar), dan melden en een nieuwe kaart trekken.

## Spoilers buiten de app
De app verbergt alles vóór het onthullen, maar de telefoon zelf kan het nummer verraden (Spotify-melding, vergrendelscherm, bluetooth-speakers of auto's met display). Toon bij de eerste keer spelen een tip: trek de meldingenbalk niet omlaag, houd Mike Drop open (dan gaat het scherm niet op slot) en leg je scherm weg van de anderen.
- Getest op de S25 (One UI): de mediaspeler van Spotify in het snelle paneel is niet te verbergen. Spotify-meldingen **uitzetten** werkt niet: dan mag Spotify niet op de achtergrond spelen en geeft de API een 403. Wel uit te zetten: muziek in de Now bar op het vergrendelscherm en de "live-melding" in de statusbalk.

## Datamodel
```ts
type Kaart = {
  id: string;            // kort en uniek binnen de set, bijv. "042"
  trackId: string;       // Spotify track-ID
  artiest: string;       // zoals op Spotify
  titel: string;         // zoals op Spotify
  schoneArtiest: string; // opgeschoond, bewerkbaar (voor hints en ontdubbelen)
  schoneTitel: string;   // zonder "- Remastered 2011", "(feat. ...)", "- Radio Edit", "(Live)" enz., bewerkbaar
  album?: string;
  hoesUrl?: string;      // alleen voor de (latere) hoes-hint; nooit tonen vóór onthullen
  isrc?: string;         // als Spotify die nog levert
  jaar: number;          // origineel releasejaar, handmatig te corrigeren
  jaarGecontroleerd: boolean;
  verdacht: boolean;     // jaartal mogelijk niet het origineel (zie Kaartsets)
  jaarVoorstel?: { jaar: number; bron: 'musicbrainz'; opgezocht: string } | null; // jaar 0 = niet gevonden
  extra?: Record<string, string>; // later: land, solo/band, genre … voor handmatige hints
};

type KaartSet = {
  schemaVersie: number;  // voor het later omzetten van oude JSON-back-ups
  id: string;            // kort, bijv. "nlvolk"
  naam: string;          // bijv. "Volkszangers"
  categorie: string;     // hoofdcategorie, bijv. "Nederlandstalig", "Feest", "Internationaal"
  kleur?: string;        // kleur van de kaart-achterkant voor deze categorie
  bronPlaylist?: string;
  volgendKaartNr: number; // kaartnummers nooit hergebruiken (geprinte kaarten)
  kaarten: Kaart[];
  aangemaakt: string;
  gewijzigd: string;
};
```
- Code: `src/data/model.ts`. Kaartcode/QR: `src/kaarten/kaartcode.ts`; PDF-opmaak (getest): `src/kaarten/pdfOpmaak.ts`; PDF tekenen (lazy): `src/kaarten/pdf.ts`. Navigatie via `#/…` (`src/router.ts`), zodat de terugknop van Android werkt.
- MusicBrainz "Jaar opzoeken": eerst via ISRC, dan via artiest + titel (tot 300 resultaten, want de originele opname staat vaak niet bovenaan). Hetzelfde jaar als Spotify = automatisch gecontroleerd.
- Bij het importeren van een set met een bestaand set-ID: vragen of hij de bestaande set vervangt of een nieuw ID krijgt.

## Schermen

### 1. Start
- Inlogstatus Spotify + inlogknop.
- Knoppen: "Spelen", "Kaartsets", "Instellingen".

### 2. Kaartsets (de kaartenmaker)
- Nieuwe set: Spotify-playlistlink plakken → tracks ophalen (met paginering) → set aanmaken.
- Lokale bestanden, podcastafleveringen en niet-beschikbare nummers overslaan (en melden hoeveel).
- **Privacy:** haal **nooit** het overzicht van al mijn playlists op (geen `GET /v1/me/playlists`). De app leest alleen de ene playlist waarvan ik de link plak, en slaat daarvan alleen de kaartgegevens op. Mijn andere playlists komen nergens in de app.
- Lijst van kaarten met artiest, titel en jaar. Jaar, schone titel en schone artiest zijn direct te bewerken.
- Markeer verdachte jaartallen (bijvoorbeeld als de album- of tracknaam "Remaster", "Deluxe", "Greatest Hits", "Best of", "Anniversary" of "Live" bevat). Filter "alleen niet-gecontroleerde jaartallen".
- **"Jaar opzoeken"** (optioneel, alleen op mijn verzoek): zoek via MusicBrainz het vroegste releasejaar op basis van artiest + titel (of ISRC). Toon het als voorstel; ik bevestig zelf. Houd je aan hun limiet (max. 1 verzoek per seconde). Er gaan alleen artiest en titel naar MusicBrainz.
- Kaarten verwijderen, set hernoemen, set verwijderen.
- Export/import van een set als JSON (back-up en delen met vrienden).
- Knop "PDF maken" (zie hieronder).

### 3. PDF-export (fysieke kaarten)
- A4, kaarten van 5×5 cm met snijlijnen: 4 × 5 = 20 kaarten per vel.
- Voorkant: QR-code met **alleen** `MK:<setId>:<kaartId>` (geen Spotify-link, zodat scannen met een gewone camera niets verklapt). Klein setnaampje eronder.
- Achterkant: jaartal groot en vet, artiest en titel eronder. Afwisselende achtergrondkleuren voor variatie.
- Achterkanten gespiegeld uitlijnen zodat dubbelzijdig printen (lange zijde) klopt.
- Printcorrectie: instelbare verschuiving van de achterkant (in mm) plus een testpagina om die te bepalen. Toon de instructie "Print op werkelijke grootte (100%), dubbelzijdig, lange zijde".

### 4. Spelen
Twee modi:

**A. Met kaarten (QR)**
- Alleen afspelen en onthullen. De app houdt in deze modus **geen** spelers, stand, munten of jokers bij; dat gaat met de fysieke kaarten.
- Camera opent meteen. Na het scannen: kaart opzoeken in IndexedDB → nummer start.
- Onbekende code of onbekende set: duidelijke foutmelding.

**B. Zonder kaarten (digitaal)**
- Kies een of meer sets. De app trekt een willekeurige kaart die in dit spel nog niet gespeeld is.
- Sets kiezen per categorie: tik een hele categorie aan (bijv. alles onder "Nederlandstalig") of losse sets daarbinnen. Toon per set het aantal kaarten en het bereik van de jaartallen (bijv. "64 kaarten · 1968–2024").
- Komt een nummer in meerdere gekozen sets voor, dan maar één keer gebruiken. Ontdubbel op trackId **én** op schone artiest + schone titel (hetzelfde nummer heeft vaak meerdere track-ID's).
- Snelle keuze "Alles mixen".
- Tijdlijnen van de spelers worden in de app bijgehouden (zie Spelregels).

**Speelscherm (beide modi):**
- Alleen een grote play/pauze-knop, de knoppen "+10 s" en "Opnieuw", en een grote knop "Onthul". Bijzaken (meespelen, spelers aanpassen, apparaat, instellingen, stoppen) zitten in het spelmenu.
- **Tafelweergave (modus B, december 2026, standaard aan, knop "Tafel" naast Menu, instelling `tafel`):** de stapel in het midden, de aflegstapel ernaast en de spelers eromheen (de anderen boven, wie aan de beurt is onderaan). De kaart schuift uit de stapel (`@starting-style`), draait om bij het onthullen (`rotate: y`, bij minder beweging overvloeien) en vliegt daarna naar de speler die hem krijgt of naar de aflegstapel (View Transition op de tafel zelf, `metOvergangIn`; terugval: gewone overgang), met de geluiden `landen` en `afleggen`. Aantallen veranderen pas bij het landen. Na herladen ligt de kaart er al. Ook gasten hebben de knop "Tafel" op hun scherm (`#/mee/<code>`, zelfde instelling). Code: `src/onderdelen/Tafel.tsx`; de tafelstand (zonder spoilers, getest): `src/spel/tafel.ts`.
- **Tafelscherm `#/tafel/<code>`** (`src/schermen/Tafelscherm.tsx`): een tablet, laptop of tv die meekijkt met een online spel (geen speler, stuurt niets, speelt geen muziek wel de geluidseffecten). Toont de tafel groot met ieders tijdlijn, de QR-code om mee te doen, hints en de winnaar. Te openen via het adres in het host-paneel of "Alleen meekijken als tafelscherm" bij Meedoen. Gebruikt dezelfde geluiden als gasten (`src/onderdelen/useSpelGeluiden.ts`).
- De muziek stopt bij het winnaarsscherm, bij "Spel verlaten" en als je het speelscherm verlaat.
- **Vóór het onthullen nooit titel, artiest, jaar of albumhoes tonen.** Enige uitzondering: een hint die met een joker is gekozen.
- Onthullen toont jaar (groot), artiest en titel, met een korte animatie.
- Optie in de instellingen: nummer op een willekeurig punt starten (bijv. 30–60 s) zodat het intro niet te makkelijk is.
- Na het onthullen: knop "Volgende".
- In modus B: knop **"Ongedaan maken"** voor de laatste actie (bijv. per ongeluk goed/fout getikt).

## Spelregels (modus zonder kaarten)

### Spelmotor
- Bouw de spelregels als losse, pure functies (toestand + actie → nieuwe toestand), los van de schermen, met Vitest-tests.
- Bewaar de acties als een lijst, zodat "Ongedaan maken" en herstellen na het per ongeluk sluiten van de app eenvoudig zijn.

### Individueel of in teams
Bij het starten van een spel kies je **Individueel** of **Teams**. Alle regels hieronder gelden voor beide. In teamspel geldt overal "team" waar "speler" staat.
- **Individueel:** 2–8 spelers, ieder met een eigen tijdlijn, munten en jokers.
- **Teams:** 2–4 teams met elk een naam en kleur (uit de accentkleuren, met een eigen icoontje, zodat ze ook zonder kleur te onderscheiden zijn).
  - Spelers toevoegen en per team indelen (slepen of aantikken). Knop "Willekeurig verdelen" voor eerlijke teams.
  - Elk team heeft **één gedeelde** tijdlijn, munten en jokers.
  - Teams zijn om de beurt. Het team overlegt en geeft samen één antwoord.
  - Binnen een team rouleert wie de "aanvoerder" van de beurt is (wie de kaart neerlegt en het antwoord geeft). De app toont dat: "Team Keet · Lisa legt".
  - Open ronde en Mikester! (stelen) worden per team gedaan: de munt gaat van/naar het team.
  - Winnen: als eerste team 10 kaarten of 8 munten (zelfde instellingen als individueel).
- Een spel kan halverwege niet van modus wisselen. Spelers toevoegen of verwijderen mag wel (bij teams: aan een team toewijzen).

### Verloop
- 2–8 spelers (of 2–4 teams), namen invoeren aan het begin.
- Elke speler begint met één open kaart in zijn tijdlijn.
- Om de beurt: nummer luisteren → de speler kiest in de app een plek in zijn tijdlijn (tussen twee jaartallen).
- Onthullen: klopt de plek, dan komt de kaart in de tijdlijn. Fout: de kaart is weg.
- **Kaarten zijn het hoofddoel.** Munten zijn een tweede route voor spelers die goed zijn in titels en artiesten. Munten verdien en verlies je daarom alleen met titel/artiest, nooit met jaartallen.
- **Munt verdienen (eigen beurt):** de speler aan de beurt noemt artiest **en** titel. Goed = 1 munt. Fout of geen idee = geen straf.
- **Open ronde (instelbaar, standaard aan):** heeft de speler aan de beurt het niet goed, dan mogen de anderen het proberen. Wie het eerst roept, mag één keer raden. Goed = 1 munt. Fout = 1 munt kwijt (als je er een hebt). Daarna mag de volgende roepen. In de app: na het onthullen een knop "Open ronde" → kies de speler → goed/fout.
- **Mike Drop (instelbaar, standaard aan):** wie in zijn eigen beurt het jaartal **precies** goed heeft **én** artiest **én** titel, krijgt een grote "MIKE DROP!"-animatie en een **joker** (geen extra munt; de normale munt voor titel + artiest krijgt hij wel).
- **Jokers:**
  - Per speler bijhouden en tonen (los van munten en kaarten). Jokers tellen niet mee voor de winst.
  - Instelling bij het starten: aantal startjokers per speler (standaard 0).
  - Alleen te gebruiken in je eigen beurt, vóór het onthullen: knop "Joker" op het speelscherm → kies een hint → de hint verschijnt → joker is op.
  - Meerdere jokers in één beurt mag (instelbaar).
  - **Hintsysteem uitbreidbaar:** elke hint is een los object (id, naam, beschrijving, functie die de hint toont, aan/uit in de instellingen).
  - **Hints bij de start:**
    - **Puntjes titel** (galgje-stijl): elke letter wordt een streepje/puntje, woorden apart, bijv. "Bohemian Rhapsody" → `_ _ _ _ _ _ _ _   _ _ _ _ _ _ _`. Leestekens, cijfers en apostroffen wel tonen zoals ze zijn. Gebruikt de schone titel.
    - **Puntjes artiest**: hetzelfde voor de (schone) artiestnaam.
    - Instelling per puntjes-hint: wel/niet de eerste letter van elk woord tonen (moeilijk/makkelijk).
    - **Eerste letter van de artiest.**
    - **Eerste letter van de titel.**
  - **Later toe te voegen hints:** albumhoes sterk vervaagd; "vóór of na 2000"; het nummer op een ander moment laten verder spelen; hints uit handmatige velden (land, solo/band, genre).
- **Stelen – "Mikester!" (instelbaar, standaard aan):** pas als de speler aan de beurt zijn kaart heeft **neergelegd** ("Leg de kaart hier"; daarna ligt die plek vast) en vóór het onthullen, mag een andere speler een munt inzetten en zelf een plek in díe tijdlijn aanwijzen. Ligt de speler fout en de steler goed, dan gaat de kaart naar de tijdlijn van de steler. Ligt de steler fout, dan is zijn munt weg. In de app: knop "Mikester!" op het speelscherm → kies de steler → kies de plek. Kan niemand stelen (niemand anders heeft een munt), dan onthult de speler meteen zonder apart te leggen. Spellen van vóór december 2026 houden de oude regel (`eerstLeggen` in de spelstand).
- Munten tellen **niet** als kaart. Ze zijn een eigen manier om te winnen (zie Winnaar).
- Toon per speler duidelijk: aantal kaarten in de tijdlijn en aantal munten.
- Gelijk jaartal telt als goed.
- **Winnaar – twee manieren om te winnen:**
  - als eerste **10 kaarten** in je tijdlijn, **of**
  - als eerste **8 munten**.
  - Beide aantallen instelbaar bij het starten van een spel. Toon bij de winnaar op welke manier er gewonnen is ("Gewonnen met kaarten" / "Gewonnen met munten").
  - Bereikt een speler in dezelfde beurt beide doelen, dan wint hij gewoon.
  - **Bereiken meerdere spelers in dezelfde beurt een doel, dan wint de speler aan de beurt.** Is die er niet bij, dan wint wie het doel als eerste bereikte.
- Stand en tijdlijnen blijven bewaard als de app per ongeluk sluit (IndexedDB).

## Meespelen op eigen telefoon (fase 7, pas bouwen als fase 1–6 werken)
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

## Ontwerp
- Mobiel-eerst, staand formaat, grote tikvlakken (min. 48 px). Bruikbaar met één hand.
- Donker thema met felle neonaccenten (feestsfeer), goed contrast.
- Het scherm blijft aan tijdens het spel (Wake Lock API, als beschikbaar).
- Geen hoezen of teksten die per ongeluk het nummer verraden.

## Veiligheid en privacy
- Geen client secret, geen eigen server, geen analytics of tracking.
- Geen gevoelige gegevens in de repository. `.env` in `.gitignore`, met een `.env.example`.
- Content Security Policy waar mogelijk (alleen Spotify, MusicBrainz en later Firebase toestaan). Geen externe scripts van onbekende CDN's.
- Volledige uitwerking, keuzes en open punten: `docs/privacy-en-beveiliging.md`. Houd dat bestand bij als er iets verandert (nieuwe dienst, nieuw opgeslagen gegeven).
- CSP (meta-tag, alleen in de build) dwingt Trusted Types af: nooit `innerHTML`, `dangerouslySetInnerHTML`, `eval` of HTML uit strings bouwen. De enige policy is `mikester-sw` (service worker registreren, `src/serviceWorker.ts`). Een nieuwe dienst = `connect-src` in `vite.config.ts` uitbreiden én het privacydocument en het Privacy-scherm bijwerken.
- Alleen opslaan met de prefix `mikester.` (localStorage) of in de IndexedDB-database `mikester`, zodat "Alle gegevens wissen" (Privacy-scherm) alles vindt.
- Uitloggen wist alle Spotify-gegevens van het toestel. Spotify-tokens staan bewust in localStorage (geen server); de risico's worden beperkt door de strenge CSP.
- Na elke wijziging aan de CSP de gebouwde versie testen met `vite preview` (launch-config `mikester-preview`, `http://127.0.0.1:4173/mikedrop/`): de CSP geldt niet in `npm run dev`.

## Modern Web Guidance
- Alle web-UI, CSS en client-side JavaScript bouwen volgens de skill **modern-web-guidance**: vóór het bouwen van een onderdeel zoeken en de gids ophalen, en de code daaraan toetsen.
- Al toegepast: `dialog` (bevestigen via `src/onderdelen/Bevestig.tsx`, nooit `window.confirm`), `progress` (native `<progress>`), `ime-safe-enter-submit` (`src/onderdelen/toetsen.ts`), `forms` (echte radio's/checkboxen, labels, `name`, `autocomplete`, `enterkeyhint`), `form-factor-adaptation` (tikvlakken ≥ 44 px, focusrand), `security`, `privacy`, `motion` en `animate-element-entry-exit` (onthul-animatie met `@starting-style`, `prefers-reduced-motion`), `responsive-table` (stand als echte `<table>`), `icons` (teamicoontjes als inline SVG met `currentColor`, `aria-hidden`, altijd met naam erbij: `src/onderdelen/Team.tsx`), `privacy` bij de camera (eerst uitleg, dan pas toestemming vragen; feature detection voor de QR-lezer: `src/schermen/Scannen.tsx`, `src/kaarten/scanner.ts`), `copy-button` (inlogcode kopiëren met `role="status"`-melding die met `opacity` verschijnt: `src/schermen/InlogOverzetten.tsx`), `same-document-transitions` en `directional-navigation-transitions` (schermwissels via `metOvergang` in `src/router.ts`), `group-element-transitions` (tijdlijnkaarten met `view-transition-class`), `dynamic-sibling-animations` (winnaarstijdlijn met `sibling-index()` en terugval `--sibling-index`), `forms` multi-page (spel instellen in 4 stappen `#/spelen/1..4`, `aria-current="step"`, focus naar de stapkop), `stack-drill-down` (Terug = `history.back()` alleen als er een eerdere stap in de geschiedenis staat), `content-first-noise-reduction` + `light-dismiss-a-dialog` + `animate-to-from-top-layer` (spelmenu als `<dialog closedby="any">` met de bijzaken: meespelen, spelers aanpassen, apparaat, instellingen, spel verlaten), `slider` (volumeschuif in Instellingen met eigen spoor en knop, vulling via `--slider-progress`).
- Scherm aan tijdens het spel: `src/onderdelen/useSchermAan.ts` (Wake Lock, opnieuw aanvragen bij `visibilitychange`).
- Browserdoel: Baseline Widely available, plus Chrome op Android en Safari op iOS (recent).

## Werkwijze
Bouw in deze volgorde en laat na elke fase zien hoe ik het kan testen:
0. Voorbereiding (handmatig, met uitleg): logo in de projectmap, GitHub-repository `mikester`, later hernoemd naar `mikedrop` (openbaar, Pages-bron "GitHub Actions"), Spotify-app in het Developer Dashboard (redirect-URI's, Client ID). De eigenaar van de Spotify-app hoeft niet in User Management te staan.
1. Projectopzet, PWA-basis, huisstijl en iconen, Spotify-login met PKCE, één vast nummer afspelen op de telefoon. Eerst de actuele Spotify-API controleren. **Meteen deployen naar GitHub Pages via GitHub Actions.**
2. Kaartsets: playlist importeren, jaartallen bewerken (incl. "Jaar opzoeken"), opslaan in IndexedDB, JSON export/import.
3. Speelscherm + modus zonder kaarten (willekeurig trekken, onthullen, sets kiezen).
4. Spelregels, in drie stappen:
   - 4a. Spelmotor met tests, spelers, tijdlijnen, kaarten, winnaar, ongedaan maken, bewaren.
   - 4b. Munten, open ronde, Mikester! (stelen), Mike Drop, jokers en hints.
   - 4c. Teams.
5. QR-scanner + PDF-export (met printcorrectie en testpagina).
6. Afronden: testen op iPhone, uitleg om de app op het startscherm te zetten.
7. Meespelen op eigen telefoon (zie de sectie hierboven).
8. **Tournee** (feestbordspel, nieuwe spelmodus, werktitel): bouwplan in `docs/bouwplan-tournee.md`, stappen T1–T7. **T1 is gebouwd (december 2026):** instellen in 3 stappen (`#/tournee/instellen/1..3`: spelers, tourkaart, rondes), speelscherm `#/tournee` met de tourkaart als SVG (`src/tournee/Bord.tsx`), dobbelsteen, lopen, kortere route over de dansvloer, muntvak, pechvak, jokervak, tourgeld langs Start, gouden plaat kopen en verhuizen, winnaar, ongedaan maken. Bord: `src/tournee/borden.ts`; motor: `src/tournee/motor.ts` (beide getest). Opgeslagen in IndexedDB-tabel `spel`, sleutel `tournee`. **T2 is gebouwd (december 2026):** kaartsets kiezen (instellen in 4 stappen), iedereen begint met één open kaart, muziekvak ("vóór of na" op De Kroeg), duel, Mikester!-vak, verrassingskaarten (`src/tournee/verrassingen.ts`), de plekken Bar, Karaoke, Jukebox en Biljart, jokers met hints. Muziek via Spotify zoals in het gewone spel. Panelen: `src/tournee/Panelen.tsx`. De Platenzaak doet nog niets (T5). **T3 is gebouwd (december 2026):** camera en minikaart (`cameraZoom`, `cameraMidden` in `src/tournee/Bord.tsx`, getest), dobbelsteen en pion met geluid (`dobbel`, `stap`, `kassa` in `geluid.ts`), korte stand bovenaan met vliegende munten (`Spelersbalk`), feest bij de gouden plaat (`PlaatFeest`, beide in `Panelen.tsx`) en de winnaar met opbouw. Nog geen Spotify nodig, maar de tegel staat op Spelen (dat wel een login vraagt). Eigen map `src/tournee/`; het gewone spel blijft ongewijzigd. Toeval (worp, verrassing, nieuwe plek gouden plaat) staat in de actie zelf, zodat ongedaan maken en herstellen hetzelfde spel geven. Ontwerp: https://claude.ai/artifact/YUbHstHsrwNZXnePLVv7MU.

**Open punten:**
- **Meespelen nog testen met echte telefoons** (fase 7). Firebase-project "Mike Drop" (`mike-drop-912e6`, europe-west1) is ingesteld en de regelstest tegen de echte database slaagde (25/25, 16 december 2026). Op 16 december 2026 getest met twee Androids: verbinding goed, maar gasten konden alleen kijken. Daarna gebouwd: gasten spelen zelf hun beurt, open ronde met getypt antwoord. **Nieuwe `database.rules.json` moet Mike in Firebase plakken** (Regels → Publiceren). Nog doen: dit opnieuw testen op echte telefoons, ook iPhone als gast.
- **iPhone-test van fase 6 nog niet gedaan** (geen iPhone bij de hand, 15 december 2026). Nog controleren: installeren via Safari, inloggen (gaat het direct, of via "Bijna ingelogd" → Inloggen afronden?), afspelen met de Spotify-app, scannen, set importeren, PDF delen/afdrukken. Vraag hier na afloop van een fase naar.

Algemeen:
- Leg kort uit wat je doet. Ik ben geen ervaren programmeur, dus geef bij handmatige stappen (Spotify-dashboard, GitHub, Firebase) precieze instructies.
- Vraag het als iets onduidelijk is, in plaats van te gokken bij grote keuzes.
- Draai `npm run build` en de tests voordat je een fase afrondt.
