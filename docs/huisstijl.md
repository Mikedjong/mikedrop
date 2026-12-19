# Huisstijl en ontwerp

Hoort bij `CLAUDE.md` (daar staan de regels die altijd gelden).

## Naam en logo
- Gebruik de naam overal: app-titel, PWA-manifest (`name` en `short_name`: "Mike Drop"), startscherm, app-icoon en de kaarten (klein "MIKE DROP" op de QR-kant).
- **Woordmerk** (`src/onderdelen/Woordmerk.tsx`, ontwerp december 2026): een schuine gouden stempel (rand goud #FFC94F, roze gloed) met **MIKE** (wit) en **DROP** (goud) onder elkaar in Unbounded 800, en ernaast een vallende roze microfoon met gouden valstreepjes (`VallendeMicrofoon`).
- **App-icoon "Stempel MD":** gouden schuine stempel met de letters MD op donker (#0D0B1A), roze gloed. De favicon is alleen de gouden letters MD. Gemaakt door `npm run icons` (`scripts/make-icons.mjs`; de letters worden paden uit Unbounded 800 via fontkit).

## Kleuren, animaties, geluid en lettertypes
- **Huisstijl:** donker thema. Achtergrond #0D0B1A, vlakken #1A1630, randen #2E2850, tekst #F5F3FF, gedempte tekst #A9A3C9. Lettertypes: Unbounded (koppen, getallen) en Inter (tekst).
  - **Neonkleuren, elk met een eigen taak** (ontwerp december 2026, niet alles roze): roze #FF4FB0 (merk: logo, Mike Drop, winnaar), violet #A673FF (muziek: afspeelknop, equalizer), oranje #FF8A3D (beslissen: Spelen, Trek een kaart, Onthul, Volgende = `.knop.groot`), blauw #5B8CFF (gewone knoppen, keuzes), cyaan #4FE3F0 (jokers, hints, scannen), goud #FFC94F (munten, Mikester!), groen #3DDC97 (goed, `.knop.goedknop`), rood #FF6B6B (fout, verwijderen), lime #C5F94A (online meespelen, buzzer).
  - **Spelerkleuren:** elke speler een eigen neonkleur op volgorde (roze, cyaan, goud, violet, oranje, blauw, lime, groen); teams houden hun teamkleur. De kleur van wie aan de beurt is (`--spelerkleur`) kleurt de naam, de gloed van de afspeelknop en de rij in de stand. **Decenniumkleuren** voor kaarten in de tijdlijn en het onthulde jaartal (alleen na onthullen): 60s violet, 70s oranje, 80s roze, 90s cyaan, 00s lime, 10s blauw, 20s goud. Code: `src/onderdelen/kleuren.ts` (getest).
  - **Animaties:** `src/onderdelen/Effecten.tsx` (equalizer, confetti, rollend jaartal, trillen, View Transitions). Kaart trekken schuift in, onthullen draait de kaart om, de tijdlijnkaarten schuiven op hun plek (View Transition), Mike Drop met microfoon, schok, confetti en trillen; munt erbij/eraf (`MuntEffect`); winst in twee stappen: eerst het antwoord met "… heeft 10 kaarten!" en de knop "Naar de winnaar" (muziek speelt nog), dan het winnaarsscherm met opbouw ("En de winnaar is…", beker, naam, confetti, kaart-voor-kaart). Alleen bij een verse winst; na herladen meteen het eindscherm. Schermwissels: vooruit van rechts, terug van links. Altijd: geen spoilers, kleur nooit het enige signaal, bij `prefers-reduced-motion` alleen fades of niets, geen extra bibliotheken; trillen alleen waar het kan (niet op iOS).
  - **Geluidseffecten:** `src/onderdelen/geluid.ts` (`speel('munt')` enz.), door de app zelf gemaakt met Web Audio: geen bestanden, geen bibliotheek, geen netwerk. Kort houden, zodat Spotify niet onderbroken wordt (op iPhone `navigator.audioSession.type = 'ambient'`). Aan/uit en volume in Instellingen (`geluidAan`, `geluidVolume`), aan/uit ook in het spelmenu. Gasten horen dezelfde geluiden op hun eigen telefoon (gestuurd door veranderingen in de spelstand: `useGastGeluiden` in `src/schermen/Meespelen.tsx`). Niveau: flink versterkt (`VERSTERKING`) met een begrenzer, want telefoonspeakers zijn zacht naast muziek (feedback Mike, december 2026). Geen achtergrondmuziek (bewuste keuze van Mike).
  - Lettertypes **lokaal meeleveren** (bijv. via `@fontsource`), niet via Google Fonts laden: werkt offline in de PWA en stuurt geen verzoeken naar Google.

## Ontwerp
- Mobiel-eerst, staand formaat, grote tikvlakken (min. 48 px). Bruikbaar met één hand.
- Donker thema met felle neonaccenten (feestsfeer), goed contrast.
- Het scherm blijft aan tijdens het spel (Wake Lock API, als beschikbaar).
- Geen hoezen of teksten die per ongeluk het nummer verraden.
