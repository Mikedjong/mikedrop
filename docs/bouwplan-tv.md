# Bouwplan: Mike Drop op de tv zonder typen

Plan van 19 december 2026. ✅ TV1 tot en met TV3 gebouwd; TV1 en TV2 op de tv getest. Hoort bij `CLAUDE.md` en `docs/online.md`. Vervangt het eerdere castplan van dezelfde dag.

## Doel
Het gewone spel en Tournee op de tv krijgen zonder elke keer een adres met een spelcode te typen.

## Gekozen oplossing: een vast tv-adres met een blijvende koppeling
Nu heeft elk spel een ander adres, dus een bladwijzer helpt niet. Straks heeft de tv één vast adres, `mikedjong.github.io/mikedrop/tv`, en onthoudt je telefoon welke tv van jou is.

**Eén keer instellen**
1. Typ het adres op de tv (31 tekens, zonder code).
2. Scan met je telefoon de QR-code op de tv. De telefoon onthoudt de tv.
3. Bewaar de pagina op de tv als bladwijzer, of als startpagina of snelkoppeling als de tv dat kan.

**Daarna, elke spelavond**
1. Open de bladwijzer op de tv en druk op OK (volledig scherm en geluid).
2. Tik in het spel op je telefoon op **Op tv tonen**.

Een volgend spel of een volgende tour op dezelfde avond verschijnt vanzelf.

## Vergeleken manieren

| Manier | Elke keer | Werkt op | Oordeel |
|---|---|---|---|
| **Vast adres + koppeling** | Bladwijzer + 1 tik | Elke tv met een browser, host met Android of iPhone | **Gekozen** |
| Vast adres, elke keer QR scannen | Bladwijzer + scannen | Zelfde | Meer werk, zelfde bouw |
| Casten | 2 tikken | Alleen tv's met Google Cast, alleen Android-host | Later mogelijk; $5, extra pagina, meer dat stuk kan |
| Scherm spiegelen | Paar tikken | Veel tv's | Valt af: toont ook het telefoonscherm en de Spotify-melding (spoilers) |
| Korte link (tinyurl) | Nog steeds per spel anders | Alles | Lost het niet op |
| Eigen tv-app | App openen | Per merk apart bouwen | Te veel werk |

**Uitzondering:** Google TV en Android TV hebben meestal geen browser. Daar is eerst een browser-app nodig, en is casten later een goede aanvulling.

## Hoe het werkt
- De tv maakt bij het eerste openen een **tv-code** (12 willekeurige tekens, zelfde maker als de spelcode). Die staat in de opslag van de tv én achter de `#` in het adres. Zo zit hij ook in de bladwijzer en blijft de koppeling werken als de tv zijn opslag wist.
- De QR-code bevat een link naar de app met de tv-code. Scannen kan met de gewone camera of in de app (`src/kaarten/scanner.ts`). In de geïnstalleerde app op de iPhone moet het in de app, want Safari heeft een eigen opslag. Typen van de tv-code op de telefoon kan ook.
- **Op tv tonen** zet het spel online als dat nog niet zo is, en schrijft de spelcode naar `tv/<tv-code>` in Firebase. De tv luistert daar en opent het bestaande tafelscherm.
- Nieuw spel = nieuwe spelcode, en de telefoon schrijft die vanzelf naar dezelfde tv. Na 24 uur vervalt dat en is er weer één tik nodig.
- Spel gestopt: de tv gaat terug naar "Wachten op een spel".
- Er komen geen nieuwe diensten, kosten of externe scripts bij. De CSP blijft zoals hij is.

## Fases

### ✅ TV1. Tv-adres en koppelen
- `tv/index.html` bij de build (zoals nu `callback/`), wachtscherm met QR-code en tv-code, en "Andere telefoon koppelen" als er al een gekoppeld is. Duidelijk anders dan de QR-code voor gasten.
- Telefoon: scherm om te koppelen, knop **Op tv tonen** in het spelmenu en bij "Meespelen op eigen telefoon", voor beide spellen. Tv een naam geven, loskoppelen, en kiezen bij meer dan één tv.
- Het lange adres blijft staan onder "Andere manier".
- Nieuwe versie van de app: de tv ververst zichzelf op het wachtscherm.
- `database.rules.json`: deel `tv/<tv-code>` met alleen een spelcode en de servertijd; schrijven en lezen kan alleen wie de tv-code kent. **Mike plakt de nieuwe regels in Firebase.**
- Tests voor codes, links en het volgen van een nieuw spel.

**Klaar als:** op Mikes tv werkt de bladwijzer na uit- en aanzetten, en volgt een tour vanzelf op een gewoon spel.

### ✅ TV2. Beeld geschikt voor tv
- Beide tafelschermen passen zonder scrollen op 1280×720 en 1920×1080, ook met veel spelers en lange tijdlijnen.
- Leesbaar vanaf de bank, marge langs de rand, en te bedienen met alleen pijltjes en OK.
- Terugval voor oudere tv-browsers. De app gebruikt op 42 plekken `color-mix` (vanaf Chromium 111); tv's van Samsung en LG uit 2024 en ouder hebben een oudere browser (2024: 108, 2023: 94). Doel: tv's vanaf 2023 zien er goed uit.

**Klaar als:** beide spellen zijn goed leesbaar op Mikes tv, en getest op beide formaten.

**Stand 19 december 2026:** gebouwd, op beide formaten bekeken in een browser op de pc en door Mike op de tv goedgekeurd. Hoe het werkt staat in `NOTES.md` (Groot scherm).

### ✅ TV3. Afronden
Korte uitleg in de app per soort tv (bladwijzer of startpagina), privacydocument en Privacy-scherm (tv-code), `docs/online.md`, `docs/firebase-instellen.md`, `NOTES.md` en `CLAUDE.md`, en de build testen met `vite preview`.

**Stand 19 december 2026:** gebouwd. De uitleg staat op het koppelscherm van de telefoon; de menunamen per merk zijn niet op een echte tv nagekeken.

### Later, alleen als het nodig blijkt: casten
Vanuit Chrome op Android kan de app een eigen pagina op een Cast-tv openen zonder Google-script in de app. Die pagina kan hetzelfde tv-scherm en dezelfde koppeling gebruiken, dus TV1 en TV2 zijn dan niet voor niets. Nodig: een Cast-account ($5) en een aparte pagina met een ruimere CSP. Gratis vooraf te testen met de [voorbeeldpagina van Google](https://googlechrome.github.io/samples/presentation-api/cast.html).

## Risico's
- **Bladwijzer of startpagina verschilt per tv.** LG kan een snelkoppeling op het beginscherm zetten; bij Samsung vond ik alleen uitleg voor oudere modellen. Testen op Mikes tv.
- **Volledig scherm en geluid** vragen in een browser om een druk op een knop. Die ene druk op OK blijft dus nodig.
- **Wie de QR-code op het wachtscherm scant, kan ook iets op die tv zetten.** Voor thuis is dat goed: zo kan een vriend ook host zijn. De code is niet te raden.

## Bronnen
- Browserversies: [Samsung](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html), [LG](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine)
- Bladwijzers en snelkoppelingen: [LG](https://www.lg.com/lk/support/product-help/CT30012353-1437135223372), [Samsung, ouder model](https://www.samsung.com/in/support/tv-audio-video/how-to-add-current-web-page-as-homepage-in-samsung-f-series-smart-tv)
- Geen browser op Android TV: [Sony](https://www.sony.ca/en/electronics/support/televisions-projectors-oled-tvs-android-/xr-65a80k/articles/00121075)
- [Cast-registratie en kosten](https://developers.google.com/cast/docs/registration)
