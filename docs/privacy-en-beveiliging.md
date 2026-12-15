# Mikester – privacy en beveiliging

Stand: 15 december 2026 (na fase 6). Getoetst aan de Modern Web Guidance-richtlijnen
`security`, `privacy`, `forms` en `dialog`, en aan de Spotify-documentatie.

## Uitgangspunten

- **Zo min mogelijk gegevens.** De app bewaart alleen wat nodig is om te spelen: de kaartgegevens
  (track-ID, artiest, titel, jaar, album, ISRC, link naar de hoes) van playlists die je zelf plakt.
- **Geen eigen server, geen accounts, geen analytics of tracking.** Alles staat op het toestel.
- **Geen gegevens van anderen.** Gasten (fase 7) vullen alleen een naam in.
- **Duidelijk en omkeerbaar.** In de app staat wat er waar bewaard wordt, met een knop om alles te wissen.

## Welke gegevens, waar, en wie ze ziet

| Gegeven | Waar | Wie kan erbij |
|---|---|---|
| Spotify-tokens (inloggen) | `localStorage` op het toestel | Alleen de app op dit toestel |
| Inlogsleutel (PKCE) tijdens het inloggen, max. 10 minuten | `localStorage` (`mikester.spotify.pkce`) | Alleen de app op dit toestel |
| Inlogcode bij inloggen op de iPhone (alleen als de terugkeer in een apart venster belandt) | Klembord van de telefoon, door jou gekopieerd | Jij; zonder de inlogsleutel van de app is de code waardeloos en hij verloopt na ca. 10 minuten |
| Kaartsets | IndexedDB op het toestel | Alleen de app op dit toestel |
| Lopend spel: gekozen sets, spelersnamen, tijdlijnen en gespeelde kaarten (als lijst acties) | IndexedDB (`mikester`, tabel `spel`) | Alleen de app op dit toestel |
| Spelersnamen van het vorige spel (zodat je ze niet opnieuw hoeft te typen) | `localStorage` (`mikester.spelers`) | Alleen de app op dit toestel |
| Spelregels van het vorige spel (doelen, open ronde, stelen, jokers) | `localStorage` (`mikester.spelregels`) | Alleen de app op dit toestel |
| Speelwijze en teamindeling van het vorige spel (teamnamen, wie in welk team) | `localStorage` (`mikester.teams`) | Alleen de app op dit toestel |
| Instellingen (willekeurig startpunt, spoilertip) | `localStorage` (`mikester.instellingen`) | Alleen de app |
| Gekozen Spotify-apparaat | `localStorage` | Alleen de app |
| Printcorrectie (verschuiving van de achterkant in mm) | `localStorage` (`mikester.print`) | Alleen de app |
| Camerabeeld bij het scannen | Alleen in het geheugen, zolang het scanscherm open is | Niemand: wordt nergens bewaard of verstuurd |
| Gemaakte PDF met kaarten | Map Downloads (of waar je hem deelt) | Wie het bestand krijgt |
| Geëxporteerde set (JSON) | Waar jij hem neerzet of naartoe stuurt | Wie het bestand krijgt |
| Spelnaam, spelersnamen, scores (fase 7) | Firebase (Google), max. 24 uur | Wie de spelcode heeft |

## Naar welke diensten gaat iets

| Dienst | Wat er heen gaat | Wanneer |
|---|---|---|
| Spotify (accounts + Web API) | Login, afspeelopdrachten, de ene geplakte playlist | Bij inloggen, importeren, spelen |
| MusicBrainz | Artiest, titel en ISRC van een kaart (en je IP-adres) | Alleen als je op "Jaar opzoeken" tikt |
| GitHub Pages | Het ophalen van de app zelf (je IP-adres) | Bij openen/bijwerken van de app |
| Firebase (fase 7) | Spelcode, namen, scores, buzzer | Alleen bij "Meespelen op eigen telefoon" |

Niet: Google Fonts (lettertypes zitten in de app), analytics, advertenties, CDN's.
De Content Security Policy blokkeert verbindingen naar alle andere adressen.

## Wat er al gedaan is

**Inloggen (Spotify)**
- Authorization Code Flow met PKCE, geen client secret. De Client ID is openbaar en dat mag.
- `state` wordt gecontroleerd (beschermt tegen het onderschuiven van een vreemde login).
- Alleen de vier scopes die nodig zijn. Nooit `GET /me/playlists` of profielgegevens.
- Uitloggen wist de tokens van het toestel.

**In de browser**
- Content Security Policy (meta-tag): scripts alleen van de eigen site, verbindingen alleen naar
  Spotify en MusicBrainz, `object-src 'none'`, `base-uri 'none'`.
- Trusted Types afgedwongen: code kan geen tekst als HTML of script in de pagina zetten.
- Geen `innerHTML`, `eval` of vergelijkbare gevaarlijke functies in de code (gecontroleerd).
- `Referrer-Policy: no-referrer`: andere sites zien niet waar een verzoek vandaan komt.
- Geïmporteerde JSON wordt gecontroleerd: onbekende velden vallen weg, hoezen alleen van `i.scdn.co`,
  teksten worden ingekort. React toont alle tekst als tekst, nooit als HTML.
- De service worker bewaart alleen de app zelf, geen Spotify-antwoorden. De PDF-maker (groot) wordt
  pas geladen als je op "PDF maken" tikt en niet vooraf opgeslagen.

**Camera en kaarten (fase 5)**
- De camera gaat pas aan na een tik op "Camera aanzetten", met uitleg vooraf. Alleen als je eerder
  toestemming gaf, of als de camera in dit scherm al werkte, start hij meteen.
- Het camerabeeld wordt op het toestel gelezen (ingebouwde QR-lezer van de browser, anders de
  bibliotheek jsQR in de app zelf). Er gaat geen beeld naar buiten en niets wordt bewaard.
- De camera gaat uit zodra een kaart gescand is, bij het verlaten van het scherm en als de app naar
  de achtergrond gaat.
- De QR-code op een kaart bevat alleen `MK:<set>:<kaart>`: wie hem met een gewone camera scant,
  ziet geen nummer of Spotify-link.
- De PDF wordt in de app gemaakt (pdf-lib), met de lettertypes van de app. Er gaat niets naar een
  dienst. De CSP is voor fase 5 niet uitgebreid.

**iPhone en installeren (fase 6)**
- Op de iPhone kan de terugkeer na het inloggen in een apart Safari-venster belanden, met een eigen opslag.
  De app toont daar de inlogcode (`mikester-login:<state>:<code>`) om te kopiëren. De app op het
  beginscherm wisselt hem pas in als de `state` klopt met de login die hij zelf startte, en alleen
  met zijn eigen PKCE-sleutel. Een gestolen code is zonder die sleutel niet te gebruiken.
- De app vraagt de browser om blijvende opslag (`navigator.storage.persist()`), zodat kaartsets niet
  automatisch worden opgeruimd. Het Privacy-scherm toont of dat gelukt is.
- Geen browsersnuffelen: of de app geïnstalleerd is, bepaalt hij met `display-mode: standalone`.

**Code en hosting**
- Geen geheimen in de repository; `.env` staat in `.gitignore`.
- Bibliotheken die in de app terechtkomen: 0 bekende kwetsbaarheden (`npm audit --omit=dev`).
  De 4 "moderate" meldingen zitten in bouwgereedschap (workbox → glob/minimatch) en komen niet in de app.
- GitHub Actions heeft alleen de rechten die nodig zijn om te publiceren.

## Bewuste afwegingen (en waarom)

1. **Tokens in `localStorage`.** De richtlijn raadt dit af, omdat een kwaadaardig script ze zou kunnen
   lezen. Zonder eigen server is er geen veiliger plek die ook na het sluiten bewaard blijft
   (een `HttpOnly`-cookie vereist een server). Daarom beperken we het risico: geen scripts van anderen,
   een strenge CSP met Trusted Types, en de tokens geven alleen toegang tot afspelen en het lezen van
   playlists, niet tot je account of betaalgegevens.
2. **Headers die GitHub Pages niet toestaat.** `frame-ancestors`, `Permissions-Policy`,
   `X-Content-Type-Options` en rapportage (`report-to`) werken alleen als HTTP-header, en die kun je
   op GitHub Pages niet instellen. Het risico is klein: browsers geven een ingesloten (iframe) Mikester
   een eigen, lege opslag, dus zonder jouw tokens. Wil je dit later wel, dan kan de app naar een host
   die headers toestaat (bijv. Cloudflare Pages).
3. **`script-src 'self'`** in plaats van hashes: de app is een statische site zonder inline scripts,
   en "self" is alleen jouw eigen GitHub Pages-adres.
4. **Verbindingen-allowlist (nieuwe browserfunctie)** is nog experimenteel en maar in één browser
   beschikbaar; de CSP `connect-src` doet hetzelfde in alle browsers.

## Wat jij zelf kunt doen

- **Spotify-toegang intrekken:** op spotify.com → Account → Apps beheren → Mikester → Toegang verwijderen.
  (Spotify heeft geen manier om een token vanuit de app in te trekken.)
- **Alles van een toestel wissen:** in Mikester → Privacy → "Alle gegevens van dit toestel wissen".
- **Gedeelde sets:** een geëxporteerd bestand bevat de kaartgegevens en het ID van de bronplaylist.
  Iemand met dat ID kan je playlist alleen zien als hij openbaar is.
- **GitHub:** zet Dependabot-meldingen aan (repository → Settings → Code security → Dependabot alerts),
  dan krijg je een mail bij een lek in een gebruikte bibliotheek.

## Nog te doen in latere fasen

- **Fase 7 (Firebase):**
  - Anonieme login; beveiligingsregels: alleen wie de spelcode kent kan meedoen, alleen de host
    wijzigt de spelstatus, gasten schrijven alleen hun eigen buzzer/acties.
  - Spelcode lang en willekeurig genoeg (niet te raden); geen persoonlijke gegevens behalve een
    zelfgekozen naam.
  - Titel, artiest, jaar en track-ID pas versturen ná het onthullen.
  - Opruimen na 24 uur door de host-app + regels die oude spellen weigeren (Spark heeft geen
    Cloud Functions).
  - CSP `connect-src` uitbreiden met alleen de Firebase-adressen die nodig zijn.
  - Firebase-config (apiKey e.d.) is openbaar van aard; de beveiliging zit in de regels.
