# Mike Drop – projectinstructies voor Claude Code

## Wat we bouwen
Een eigen muziek-tijdlijnspel, geïnspireerd op Hitster, als web-app (PWA), alleen voor privégebruik met vrienden. Spelers horen een nummer en moeten het op de juiste plek in hun tijdlijn leggen (op jaartal). Reden voor het project: in bestaande spellen kennen we veel nummers niet en ontbreken genres. Met deze app maken we sets van onze eigen Spotify-playlists.
- Eigenaar: één persoon met Spotify Premium. Alleen zijn telefoon speelt muziek af.
- Hoofdtoestel: Samsung Galaxy S25 (Chrome, Android). Moet later ook werken op iPhone (Safari).
- Taal van de interface: Nederlands.
- Geen backend, geen database op een server, geen gebruikersaccounts. Alles draait in de browser.

## Waar staat wat
Lees het document dat bij je taak hoort vóórdat je iets bouwt of wijzigt:
- `NOTES.md`: actuele stand, belangrijkste bestanden, hoe de spelstatus werkt (lezen bij de start van elke sessie).
- `docs/huisstijl.md`: logo, app-icoon, kleuren, lettertypes, animaties, geluid, ontwerpregels.
- `docs/spotify.md`: inloggen, tokens, afspelen, API-beperkingen, foutafhandeling, spoilers buiten de app.
- `docs/datamodel-en-kaartsets.md`: types, playlist importeren, jaar opzoeken, QR-kaarten, PDF.
- `docs/spelregels.md`: schermen, speelscherm, tafelweergave en alle regels van het gewone spel.
- `docs/online.md`: meespelen op eigen telefoon, Firebase, tafelscherm, tv.
- `docs/bouwplan-tv.md`: het spel op de tv zonder typen (vast adres `/tv`, koppelen, groot scherm).
- `docs/modern-web.md`: werkwijze met de skill modern-web-guidance, toegepaste gidsen, browserdoel.
- `docs/bouwplan-tempo-en-animaties.md`: rustiger tempo, meer animatie en minder tekst (A1 en A1b gebouwd, de rest nog niet).
- `docs/bouwplan-tournee.md`: het feestbordspel Tournee. `docs/firebase-instellen.md`: Firebase-project aanmaken.
- `docs/privacy-en-beveiliging.md`: privacy en beveiliging, volledig uitgewerkt.

## Techniek
- Vite + React + TypeScript, als PWA (manifest, service worker, installeerbaar via "Toevoegen aan startscherm").
  - **Updates:** de service worker neemt een nieuwe versie meteen over (`skipWaiting` + `clientsClaim` in `vite.config.ts`; oudere versies krijgen het bericht `SKIP_WAITING`). De app kijkt elk half uur en bij terugkomen of er een update is en toont dan bovenaan "Er is een nieuwe versie" met **Vernieuwen** (`src/onderdelen/NieuweVersie.tsx`, `src/serviceWorker.ts`). Daarvóór wachtte een update tot alle vensters van de app dicht waren (laptop-tabblad bleef oud, december 2026).
- Opslag lokaal in IndexedDB (bijvoorbeeld via `idb` of Dexie).
- Hosting: GitHub Pages, deployment via GitHub Actions. Houd rekening met het base-pad (`/mikedrop/`).
- **Al in fase 1 deployen**, zodat alles vanaf het begin op de S25 getest kan worden (de telefoon kan `127.0.0.1` op de pc niet bereiken).
- Tests: Vitest, in elk geval voor de spelmotor en het opschonen van titels.
- Geen onnodige afhankelijkheden. Houd de bundel klein.

## Harde regels
**Namen**
- Het spel en de app heten **Mike Drop** (bedacht en gemaakt door Mike). Tot december 2026 heette het Mikester; hernoemd omdat dat te veel op Hitster leek.
- Repository: `mikedrop`. GitHub Pages-adres: `https://<gebruikersnaam>.github.io/mikedrop/`. De lokale map heet nog `Mikester`.
- **Bewust niet hernoemd** (anders raken gegevens, back-ups of geprinte kaarten kwijt): de opslag (`mikester.`-prefix in localStorage, IndexedDB-database `mikester`), het back-upformaat `mikester-kaartset`, de inlogcode `mikester-login:`, de Trusted Types-policy `mikester-sw` en de QR-code `MK:`. Ook de steelactie heet nog **"Mikester!"**, en de bonus **"MIKE DROP!"** heet net als het spel.
- Naam, logo en ontwerp van Hitster komen nergens in de app of op de kaarten. Mike Drop heeft een eigen ontwerp.

**Geen spoilers**
- **Vóór het onthullen nooit titel, artiest, jaar of albumhoes tonen.** Enige uitzondering: een hint die met een joker is gekozen.
- **Nooit spoilers naar gasten sturen:** titel, artiest, jaar en track-ID gaan pas naar de gasten **na** het onthullen (niet alleen verbergen in de UI, echt niet versturen).

**Veiligheid, privacy en opslag**
- Geen client secret, geen eigen server, geen analytics of tracking.
- Geen gevoelige gegevens in de repository. `.env` in `.gitignore`, met een `.env.example`.
- Content Security Policy waar mogelijk (alleen Spotify, MusicBrainz en Firebase toestaan). Geen externe scripts van onbekende CDN's.
- Volledige uitwerking, keuzes en open punten: `docs/privacy-en-beveiliging.md`. Houd dat bestand bij als er iets verandert (nieuwe dienst, nieuw opgeslagen gegeven).
- CSP (meta-tag, alleen in de build) dwingt Trusted Types af: nooit `innerHTML`, `dangerouslySetInnerHTML`, `eval` of HTML uit strings bouwen. De enige policy is `mikester-sw` (service worker registreren, `src/serviceWorker.ts`). Een nieuwe dienst = `connect-src` in `vite.config.ts` uitbreiden én het privacydocument en het Privacy-scherm bijwerken.
- Alleen opslaan met de prefix `mikester.` (localStorage) of in de IndexedDB-database `mikester`, zodat "Alle gegevens wissen" (Privacy-scherm) alles vindt.
- Na elke wijziging aan de CSP de gebouwde versie testen met `vite preview` (launch-config `mikester-preview`, `http://127.0.0.1:4173/mikedrop/`): de CSP geldt niet in `npm run dev`.
- **Privacy:** haal **nooit** het overzicht van al mijn playlists op (geen `GET /v1/me/playlists`). De app leest alleen de ene playlist waarvan ik de link plak, en slaat daarvan alleen de kaartgegevens op. Mijn andere playlists komen nergens in de app.

**Web-UI**
- Alle web-UI, CSS en client-side JavaScript via de skill **modern-web-guidance** (zie `docs/modern-web.md`).
- De tafel- en tv-schermen moeten ook op oude tv-browsers werken (Chromium 94, tv's van 2023): nieuwe `color-mix` of `translate` heeft een terugval nodig; geen `:has`, `@container` of `dvh` (zie `NOTES.md`, Groot scherm).

## Werkwijze
Bouw in deze volgorde en laat na elke fase zien hoe ik het kan testen. ✅ = gebouwd.
0. ✅ Voorbereiding: GitHub-repository `mikester`, later hernoemd naar `mikedrop` (openbaar, Pages-bron "GitHub Actions"), Spotify-app in het Developer Dashboard (redirect-URI's, Client ID).
1. ✅ Projectopzet, PWA, huisstijl, Spotify-login met PKCE, afspelen, deployen via GitHub Actions.
2. ✅ Kaartsets: playlist importeren, jaartallen bewerken (incl. "Jaar opzoeken"), IndexedDB, JSON export/import.
3. ✅ Speelscherm + modus zonder kaarten.
4. ✅ Spelregels: 4a spelmotor, 4b munten/open ronde/Mikester!/Mike Drop/jokers, 4c teams.
5. ✅ QR-scanner + PDF-export (printcorrectie, testpagina).
6. ✅ iPhone-inlogroute en uitleg "op het startscherm zetten". iPhone als host nog niet getest (zie open punt).
7. ✅ Meespelen op eigen telefoon, tafelweergave en tafelscherm.
8. ✅ **Tournee** (feestbordspel, werktitel): T1 tot en met T7, inclusief online spelen.
9. ✅ **Tv zonder typen:** TV1 (vast adres en koppelen), TV2 (groot scherm zonder scrollen), TV3 (uitleg en documentatie).

**Getest (18 december 2026):** online spelen met drie telefoons en het tafelscherm op een tv, met een iPhone als gast: alles werkte. De Firebase-regels staan goed. Tournee T5 tot en met T7 zijn op 19 december 2026 getest en goedgekeurd; de Firebase-regels voor Tournee online staan in Firebase. Tv TV1 en TV2 zijn op 19 december 2026 op de tv goedgekeurd.

**Open punt (klein):** de iPhone als host is nog niet getest (installeren via Safari, Spotify-login, afspelen, scannen, set importeren, PDF). Alleen nodig als iemand met een iPhone zelf spellen wil starten.

Algemeen:
- Leg kort uit wat je doet. Ik ben geen ervaren programmeur, dus geef bij handmatige stappen (Spotify-dashboard, GitHub, Firebase) precieze instructies.
- Vraag het als iets onduidelijk is, in plaats van te gokken bij grote keuzes.
- Draai `npm run build` en de tests voordat je een fase afrondt.
- Lees bij de start van elke sessie ook NOTES.md voor de actuele stand.
