# Spotify

Hoort bij `CLAUDE.md` (daar staan de regels die altijd gelden).

## Spotify-integratie
- Inloggen via Authorization Code Flow **met PKCE**. Nooit een client secret gebruiken of opslaan.
- Client ID komt uit `.env` (`VITE_SPOTIFY_CLIENT_ID`). Een Client ID mag openbaar zijn.
- Redirect URI's (met slash aan het eind, zodat GitHub Pages niet hoeft door te sturen): `http://127.0.0.1:5173/callback/` (lokaal, Spotify accepteert geen `localhost`) en `https://<gebruikersnaam>.github.io/mikedrop/callback/`. In Vite het base-pad `/mikedrop/` alleen bij de build gebruiken, zodat lokaal `/callback/` werkt.
- Scopes: alleen wat nodig is: `user-read-playback-state`, `user-modify-playback-state`, `playlist-read-private`, `playlist-read-collaborative`.
- Tokens opslaan in localStorage, de refresh token automatisch gebruiken. Duidelijke "Uitloggen"-knop.
- Uitloggen wist alle Spotify-gegevens van het toestel. Spotify-tokens staan bewust in localStorage (geen server); de risico's worden beperkt door de strenge CSP.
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

## Callback op GitHub Pages
- De route `/callback` moet ook op GitHub Pages werken (GitHub Pages kent geen SPA-routing): maak bij de build een echte `callback/index.html` of gebruik een `404.html`-terugval.

## Spoilers buiten de app
De app verbergt alles vóór het onthullen, maar de telefoon zelf kan het nummer verraden (Spotify-melding, vergrendelscherm, bluetooth-speakers of auto's met display). Toon bij de eerste keer spelen een tip: trek de meldingenbalk niet omlaag, houd Mike Drop open (dan gaat het scherm niet op slot) en leg je scherm weg van de anderen.
- Getest op de S25 (One UI): de mediaspeler van Spotify in het snelle paneel is niet te verbergen. Spotify-meldingen **uitzetten** werkt niet: dan mag Spotify niet op de achtergrond spelen en geeft de API een 403. Wel uit te zetten: muziek in de Now bar op het vergrendelscherm en de "live-melding" in de statusbalk.
