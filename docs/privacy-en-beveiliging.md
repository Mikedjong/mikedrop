# Mike Drop – privacy en beveiliging

Stand: 19 december 2026 (na tv zonder typen, TV3). Getoetst aan de Modern Web Guidance-richtlijnen
`security`, `privacy`, `forms` en `dialog`, en aan de documentatie van Spotify en Firebase.

## Uitgangspunten

- **Zo min mogelijk gegevens.** De app bewaart alleen wat nodig is om te spelen: de kaartgegevens
  (track-ID, artiest, titel, jaar, album, ISRC, link naar de hoes) van playlists die je zelf plakt.
- **Geen eigen server, geen accounts, geen analytics of tracking.** Alles staat op het toestel, behalve
  een online spel bij "Meespelen op eigen telefoon" of op de tv (Firebase, max. 24 uur, zie hieronder) en
  per gekoppelde tv een regeltje met een spelcode en een tijdstip.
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
| Lopende Tournee: spelersnamen, gekozen tourkaart en sets, worpen, gespeelde nummers en stand (als lijst acties) | IndexedDB (`mikester`, tabel `spel`, sleutel `tournee`) | Alleen de app op dit toestel |
| Spelersnamen van het vorige spel (zodat je ze niet opnieuw hoeft te typen) | `localStorage` (`mikester.spelers`) | Alleen de app op dit toestel |
| Spelregels van het vorige spel (doelen, open ronde, stelen, jokers) | `localStorage` (`mikester.spelregels`) | Alleen de app op dit toestel |
| Speelwijze en teamindeling van het vorige spel (teamnamen, wie in welk team) | `localStorage` (`mikester.teams`) | Alleen de app op dit toestel |
| Instellingen (willekeurig startpunt, spoilertip, tempo in Tournee) | `localStorage` (`mikester.instellingen`) | Alleen de app |
| Gekozen Spotify-apparaat | `localStorage` | Alleen de app |
| Printcorrectie (verschuiving van de achterkant in mm) | `localStorage` (`mikester.print`) | Alleen de app |
| Camerabeeld bij het scannen | Alleen in het geheugen, zolang het scanscherm open is | Niemand: wordt nergens bewaard of verstuurd |
| Gemaakte PDF met kaarten | Map Downloads (of waar je hem deelt) | Wie het bestand krijgt |
| Geëxporteerde set (JSON) | Waar jij hem neerzet of naartoe stuurt | Wie het bestand krijgt |
| Online spel (fase 7): spelersnamen, tijdlijnen met al onthulde nummers, munten, jokers, beurt; namen van de gasten; acties van gasten (hun beurt, buzzer met getypt antwoord, Mikester!, joker) | Firebase Realtime Database (Google), regio Europa, max. 24 uur | Wie de spelcode heeft |
| Anonieme Firebase-gebruikers-ID (willekeurig, geen naam of e-mail) | `localStorage` (`mikester.firebase.sessie`) en Firebase Authentication | De app; in Firebase alleen de eigenaar van het project |
| Spelcode van je online spel, welke verzoeken je al behandelde, en de getypte antwoorden van deze beurt (open ronde) | `localStorage` (`mikester.online.host`, `mikester.online.oud`) | Alleen de app op dit toestel |
| Online Tournee: spelersnamen, stand (vak, munten, platen, spullen), tijdlijnen met al onthulde nummers, wat er gebeurde; zetten van gasten (ook een geraden jaartal of volgorde) | Firebase, zelfde database, max. 24 uur | Wie de spelcode heeft |
| Spelcode van je online tour, welke zetten je al behandelde, en de antwoorden van de lopende minigame | `localStorage` (`mikester.online.tournee`) | Alleen de app op dit toestel |
| Spelcode van het spel waar je als gast aan meedoet | `localStorage` (`mikester.mee`) | Alleen de app op dit toestel |
| Tv-code van een tv (12 willekeurige tekens) | Op de tv: `localStorage` (`mikester.tv.eigen`) en achter de `#` in het adres (bladwijzer) | Wie de QR-code of het adres op de tv ziet |
| Gekoppelde tv’s (tv-code en de naam die je gaf) en welke tv nu meeloopt | `localStorage` van de host (`mikester.tv.lijst`, `mikester.tv.actief`) | Alleen de app op dit toestel |
| Wat er op de tv moet: een spelcode en de servertijd (`tv/<tv-code>`) | Firebase, zelfde database; de regel blijft staan tot je hem in de console verwijdert, het spel zelf verloopt na 24 uur | Wie de tv-code kent |

## Naar welke diensten gaat iets

| Dienst | Wat er heen gaat | Wanneer |
|---|---|---|
| Spotify (accounts + Web API) | Login, afspeelopdrachten, de ene geplakte playlist | Bij inloggen, importeren, spelen |
| MusicBrainz | Artiest, titel en ISRC van een kaart (en je IP-adres) | Alleen als je op "Jaar opzoeken" tikt |
| GitHub Pages | Het ophalen van de app zelf (je IP-adres) | Bij openen/bijwerken van de app |
| Firebase (Google): Authentication + Realtime Database | Anonieme login; de spelstand zonder spoilers, namen, acties van gasten met hun getypte antwoorden, bij een tv de spelcode (en je IP-adres) | Alleen als de host "Spel online zetten" of "Op tv tonen" kiest, bij gasten die meedoen en op het tv-scherm |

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
  Spotify, MusicBrainz en (als het is ingesteld) de Firebase-login en precies de eigen database,
  `object-src 'none'`, `base-uri 'none'`.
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

**Meespelen op eigen telefoon (fase 7)**
- Geen Firebase-bibliotheek: de app praat via de REST-API (fetch) en Server-Sent Events (EventSource)
  met Firebase. Dat houdt de app klein, en er komt geen code van Google in de app (de Firebase-
  bibliotheek kan bij een slechte verbinding scripts van Google laden; dat zou de CSP breken).
- Anonieme login: elk toestel krijgt een willekeurige ID. Geen naam, e-mail of wachtwoord.
- Spelcode van 12 tekens uit 31 (ongeveer 59 bits), met `crypto.getRandomValues`: niet te raden.
  De code staat achter de `#` in de link, zodat hij niet naar GitHub Pages gaat.
- Beveiligingsregels (`database.rules.json`, getest met `npm run test:regels`):
  - lezen alleen met de spelcode (de lijst met spellen is niet op te vragen);
  - alleen de host maakt het spel aan, wijzigt de spelstand en verwijdert het spel;
  - een gast schrijft alleen zijn eigen aanmelding (naam max. 30 tekens) en zijn eigen verzoek
    (alleen bekende soorten en waarden; een getypt antwoord max. 100 tekens); onbekende velden worden
    geweigerd;
  - de tijd van een buzzer zet de server, zodat niemand kan voordringen;
  - spellen ouder dan 24 uur zijn niet meer te lezen of te wijzigen, en mogen door iedereen met de
    code verwijderd worden.
- Spoilers: de host stuurt een openbare versie van de spelstand (`src/online/protocol.ts`). Vóór het
  onthullen staan daar geen titel, artiest, jaar, kaartcode of track-ID in, ook niet verborgen. Alleen
  een met een joker gekozen hint gaat mee, zoals op het scherm van de host. Getest met unittests en in
  de browser.
- Het tafelscherm (`#/tafel/<code>`, een tablet of tv die meekijkt) leest alleen de openbare
  spelstand en schrijft niets: geen aanmelding, geen naam. Er komt geen dienst en geen gegeven bij;
  de openbare spelstand bevat alleen extra het aantal kaarten in de stapel en op de aflegstapel.
- Wat gasten schrijven, controleert de app van de host voordat het iets doet (`verzoekGeldig` in
  src/online/protocol.ts): alleen de speler aan de beurt mag trekken, leggen, onthullen, zijn
  antwoord geven en de muziek bedienen, en alleen op het juiste moment. Geldige acties voert de host
  meteen uit; met "Ongedaan maken" draait de host alles terug.
- Getypte antwoorden (open ronde) gaan via het online spel naar de host en zijn, net als de rest van
  het spel, te lezen voor wie de spelcode heeft. Ze bevatten geen kaartgegevens. De host bewaart ze
  alleen voor de huidige beurt en vergelijkt ze op zijn eigen telefoon met de kaart (src/spel/vergelijk.ts).
- **Tournee online (T7):** zelfde database en regels, met een eigen openbare stand
  (`src/online/tourneeProtocol.ts`, getest): vóór het onthullen geen titel, artiest, jaar of kaartsleutel,
  ook niet bij duels en minigames; bij een duel en minigame staat erin wié er geantwoord heeft, niet wat.
  Wel kan iemand die de spelcode heeft en het netwerkverkeer uitpluist, het verstuurde jaartal van een
  ander lezen (verzoeken zijn voor iedereen in het spel leesbaar, net als de getypte antwoorden). Voor een
  potje onder vrienden is dat geaccepteerd. De host voert alleen zetten uit van wie mag (`tourMag`); of de
  zet zelf kan, controleert de spelmotor.
- Opruimen: "Online stoppen" en het starten van een nieuw spel verwijderen het online spel. Lukt dat
  niet (geen internet), dan probeert de app het bij het volgende online spel opnieuw. De regels
  weigeren spellen ouder dan 24 uur sowieso.
- De ID-token van Firebase staat in de URL van de verbinding (`?auth=`), zoals Firebase dat voor REST
  voorschrijft. Het verkeer is versleuteld (https), de token verloopt na een uur en geeft alleen
  toegang tot spellen waarvan je de code hebt.
- De API-sleutel van Firebase is geen geheim; Firebase beperkt hem automatisch tot de Firebase-diensten.

**Tv zonder typen (`…/tv`, docs/bouwplan-tv.md)**
- De tv-code is net zo lang en willekeurig als de spelcode. Hij staat achter de `#`, dus gaat niet naar
  GitHub Pages.
- Regels voor `tv/<tv-code>`: lezen en schrijven kan alleen wie de code kent (de lijst met tv’s is niet op te
  vragen); er past alleen een spelcode en de servertijd in.
- Wie de QR-code op het wachtscherm scant, kan ook een spel op die tv zetten. Thuis is dat de bedoeling (een
  vriend kan host zijn); de QR-code staat alleen in beeld zolang er niet gekoppeld is of na een druk op
  “Andere telefoon koppelen”.
- Zolang een tv meeloopt (24 uur na de laatste tik op “Op tv tonen”) zet de app een nieuw spel of een nieuwe
  tour vanzelf online. “Niet meer op tv” en “Online stoppen” stoppen dat.
- De tv leest alleen de openbare spelstand, dus zonder spoilers. De tv-regel bevat niets van Spotify.
- Koppelen met de camera werkt zoals bij de kaarten: het beeld blijft op de telefoon.
- **Wat de tv-code waard is:** wie hem kent (van de QR-code, het adres of de bladwijzer op de tv), kan lezen
  welk spel er op de tv staat, en dus meekijken en als gast meedoen. Hij kan er ook een ander spel op
  zetten. Spoilers, Spotify of persoonsgegevens krijgt hij er niet mee. Een bladwijzer kan door de tv met
  het account van de fabrikant worden gesynchroniseerd.
- **Intrekken:** "Loskoppelen" haalt de tv van je telefoon, maar de tv houdt zijn code. Een nieuwe code:
  wis op de tv de bladwijzer én de sitegegevens van de browser en koppel opnieuw. Verwijder daarna eventueel
  het oude regeltje onder `tv` in de Firebase-console.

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
   op GitHub Pages niet instellen. Het risico is klein: browsers geven een ingesloten (iframe) Mike Drop
   een eigen, lege opslag, dus zonder jouw tokens. Wil je dit later wel, dan kan de app naar een host
   die headers toestaat (bijv. Cloudflare Pages).
3. **`script-src 'self'`** in plaats van hashes: de app is een statische site zonder inline scripts,
   en "self" is alleen jouw eigen GitHub Pages-adres.
4. **Verbindingen-allowlist (nieuwe browserfunctie)** is nog experimenteel en maar in één browser
   beschikbaar; de CSP `connect-src` doet hetzelfde in alle browsers.

## Wat jij zelf kunt doen

- **Spotify-toegang intrekken:** op spotify.com → Account → Apps beheren → Mike Drop → Toegang verwijderen.
  (Spotify heeft geen manier om een token vanuit de app in te trekken.)
- **Alles van een toestel wissen:** in Mike Drop → Privacy → "Alle gegevens van dit toestel wissen".
  Op een tv: verwijder ook de bladwijzer, anders komt de tv-code via het adres terug.
- **Gedeelde sets:** een geëxporteerd bestand bevat de kaartgegevens en het ID van de bronplaylist.
  Iemand met dat ID kan je playlist alleen zien als hij openbaar is.
- **GitHub:** zet Dependabot-meldingen aan (repository → Settings → Code security → Dependabot alerts),
  dan krijg je een mail bij een lek in een gebruikte bibliotheek.

## Wat jij zelf kunt doen in Firebase

- **Oude anonieme gebruikers opruimen:** Firebase-console → Authentication → Gebruikers. Ze bevatten
  geen persoonsgegevens; verwijderen mag, maar hoeft niet.
- **Alles stoppen:** verwijder in de Firebase-console de Realtime Database of het hele project. De rest
  van Mike Drop blijft gewoon werken.
