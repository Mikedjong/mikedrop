# Bouwplan: rustiger tempo, meer animatie, minder tekst

Plan van 19 december 2026. **A1 en A1b zijn gebouwd** (19 december 2026), nog niet door Mike getest; A2 tot en met A5 nog niet. Hoort bij `CLAUDE.md`, `docs/huisstijl.md` en `docs/bouwplan-tournee.md`.

## Aanleiding
Mike vindt de animaties in het kaartspel en vooral in Tournee te matig. Tournee gaat te snel, en er staan te veel lappen tekst die uitleggen wat er gebeurt.

**Besloten door Mike:** Tournee krijgt het rustige tempo (hoofdstuk 1), en elke minigame begint met aankomst, uitleg en aftellen 3-2-1 (hoofdstuk 5, stap A1b). De rest van dit document is een voorstel. Per stap kan er nog iets af of bij.

## Wat er nu misgaat
Gemeten in een proeftour op De Kroeg met 3 spelers, op telefoonformaat (375 × 812).

- **De worp staat nooit stil.** De dobbelsteen rolt 0,6 s en daarna loopt de pion meteen weg. Een worp van 5 duurt 2,2 s, van tikken tot uitslag.
- **Het bord verdwijnt.** Het beurtpaneel staat boven het bord en groeit mee met de inhoud. Het bord begint op 418 px als je moet gooien, op 764 px bij een muziekvraag (onderaan nog een randje) en op 969 px bij de Platenzaak (uit beeld).
- **De tv toont geen dobbelsteen**, alleen een zin.
- **Dubbele tekst.** Een verrassingskaart staat als zin én als kaart in beeld. Na een goed antwoord staat er twee keer dat het goed was, met de munten erbij.
- **Lange tip in het kaartspel.** De Spotify-tip vult aan het begin bijna een half scherm.

## 1. Tempo van Tournee (besloten)

| Moment | Nu | Rustig |
|---|---|---|
| Nieuwe beurt | direct | naam groot in beeld, 1 s |
| Dobbelsteen rolt | 0,6 s | 1,1 s |
| Uitkomst blijft staan | 0 s | 0,8 s |
| Stap van de pion | 0,28 s | 0,45 s, met aftellen (4-3-2-1) |
| Landen op een vak | 0,1 s | 0,5 s, het vak licht op |
| **Worp van 4, van tikken tot vraag** | **1,8 s** | **ruim 4 s** |

- De muziek start pas als de vraag in beeld komt, niet tijdens het lopen.
- **Voorstel:** een instelling **Rustig / Normaal / Vlot**, met Rustig als standaard.
- **Voorstel:** met een tik op het bord sla je de lopende animatie over.

## 2. Animaties in Tournee (voorstel)
1. **Bord als hoofdscherm.** Het bord blijft altijd in beeld. Vragen en keuzes schuiven als kaart van onderen omhoog, over de onderkant van het bord. De stand blijft bovenaan. Dit maakt het grootste verschil.
2. **Grote dobbelsteen** die over het bord stuitert en stil blijft liggen. Ook op de tv en op de telefoons van gasten.
3. **Elk vak een eigen moment:**

| Vak | Animatie |
|---|---|
| Muntvak | munten springen uit het vak naar de speler |
| Pechvak | scherm schudt kort, munten vallen weg |
| Muziekvak | zie hoofdstuk 5 (A1b) |
| Jokervak | kaart draait uit het vak omhoog |
| Verrassing | kaart komt groot in beeld en draait om |
| Duel, Karaoke, Theater | zie hoofdstuk 5 (A1b) |
| Mikester! | een hand grist de munten weg bij de ander |
| Valstrik | klem klapt dicht om de pion |
| Platenzaak | deur gaat open, het schap schuift in beeld |
| Start | munten regenen als je langsloopt |

4. **Gouden plaat verhuist:** de camera vliegt mee naar de nieuwe plek, zodat iedereen ziet waar hij ligt.
5. **Minigames:** een echt draaiend rad in plaats van wisselende namen, en een podium voor de top 3 bij de uitslag.
6. **Finale:** aankondiging over het hele scherm en ander licht op het bord in de laatste 5 rondes.

## 3. Animaties in het kaartspel (voorstel)
1. **Spanning vóór het onthullen:** de kaart trilt kort met tromgeroffel en draait dan langzamer om.
2. **Goed of fout voel je:** bij goed klikt de kaart met vonken in je tijdlijn. Bij fout breekt hij of valt hij van tafel.
3. **Mikester!:** de kaart wordt zichtbaar weggegrist naar de steler.
4. **Reeks:** bij 3 goed op rij krijgt je naam vlammen.
5. **Bijna gewonnen:** één kaart of munt voor het doel gaat je plek gloeien.

## 4. Minder tekst (voorstel)
**Regel:** een icoon, een getal en hooguit vijf woorden. Wat je al ziet (worp, munten, pion), staat niet ook nog in een zin.

| Waar | Nu | Straks |
|---|---|---|
| Gooien | De gouden plaat ligt 24 vakken verder · je hebt 0 van de 15 munten. | balkje: plaat **24** · munt **0/15** |
| Muntvak, pechvak | Mike gooide 4. Pechvak: 3 munten kwijt. | groot **+3** of rood **−3** |
| Muziekvak (De Kroeg) | Mike gooide 3. Muziekvak! Is dit nummer van vóór of na 1967? Vergelijk met … uit je tijdlijn. | **Vóór of na 1967?** met de kaart uit je tijdlijn ernaast |
| Muziekvak goed | Goed! De kaart komt in je tijdlijn: 5 munten. Artiest en titel goed: 2 munten extra. | **Goed! +7**, kaart en munten vliegen |
| Duel | Duel! Kies je tegenstander. Wie het dichtst bij het jaartal zit, krijgt 5 munten van de ander. | **VS · Kies je tegenstander** met **5** op een munt |
| Biljart | Biljart! Daag iemand uit voor een duel na je beurt: wie het dichtst … | **Biljart · Wie daag je uit?** |
| Mikester!-vak | Mikester! Steel 5 munten van iemand anders. | **Steel 5** met de spelers en hun munten |
| Verrassing | zin én kaart | alleen de kaart |
| Route | Welke kant op? Nog 3 stappen. | pijlen op het bord, **nog 3** |
| Geen geld voor de plaat | Langs de gouden plaat, maar te weinig munten (15 nodig). | plaat schudt nee, **8/15** |
| Platenzaak | vijf regels met uitleg, prijs en "nog … nodig" | schap met vijf iconen en prijs; uitleg na aantikken |

- **Uitleg alleen de eerste keer** dat iemand in een tour op een soort vak komt. Daarna staat er een klein **?** waar je op kunt tikken.
- **Minigames in drie plaatjes:** zie hoofdstuk 5 (A1b).
- **Spotify-tip** als vier korte regels met een icoon. Alle vier blijven nodig:
  - Meldingenbalk dicht laten.
  - Mike Drop open houden.
  - Telefoon, smartwatch en speakerscherm uit het zicht.
  - Spotify-meldingen aan laten.
- **Schermlezers** houden de volledige zinnen, via de verborgen statusregel. Kleur of beweging is nooit het enige signaal.

## 5. Opening van elke minigame (besloten)
Nu begint de muziek op hetzelfde moment dat de pion op Karaoke, een muziekvak of een duel landt. Niemand weet dan nog wat de bedoeling is. Bij de minigames na een ronde staat er wel uitleg, maar na de startknop begint de muziek ook meteen.

**Straks opent elk onderdeel met muziek op dezelfde manier:**

1. **Aankomst.** Het vak groeit uit tot een scherm met een eigen animatie en de naam groot in beeld.
2. **Wat is het?** Drie plaatjes met een paar woorden, en wat je kunt winnen.
3. **Aftellen.** 3, 2, 1 groot in beeld, met een tik en een korte trilling per tel.
4. **Start!** Nu pas begint de muziek en verschijnen de knoppen.

### Per onderdeel

| Onderdeel | Aankomst | Wat is het? | Winst |
|---|---|---|---|
| Karaoke | gordijn open, spotlight, microfoon zakt in beeld | zing mee → noem artiest en titel → munten | 5 (Wereldtournee 8) |
| Muziekvak De Kroeg | vak wordt een draaiende plaat | luister → vóór of na jouw kaart? → munten | 5, +2 met artiest en titel |
| Muziekvak Festivalterrein | idem | luister → kies de plek in je tijdlijn → munten | 5, +2 met artiest en titel |
| Muziekvak Wereldtournee | idem | luister → kies de plek én noem de artiest → munten | 5, +2 met de titel erbij |
| Duel (ook via Biljart) | twee namen botsen met "VS", na het kiezen van de tegenstander | luister → raad allebei het jaar → dichtstbij wint | 5 van de ander |
| Wie zit het dichtst bij? | jaartallen rollen en stoppen op een vraagteken | luister → raad het jaar → dichtstbij wint | 10, 5 en 2 voor plek 1, 2 en 3 |
| Snelste vinger | grote buzzer valt in beeld | luister → roep of druk → als eerste goed wint | 8 |
| Tijdlijn-sprint | drie platen A, B en C rollen binnen | luister naar A, B, C → oudste eerst → alles goed wint | 8 |
| Theater (Wereldtournee) | doek gaat open | na de keuze: de opening van de gekozen minigame | van die minigame |

De bedragen komen uit de code (`motor.ts`, `minigames.ts`, `borden.ts`), niet als losse tekst in het plaatje.

### Tijden

| Moment | Rustig | Normaal | Vlot |
|---|---|---|---|
| Aankomst | 1,5 s | 1,2 s | 0,8 s |
| Uitleg, eerste keer in de tour | 4 s | 3 s | 2 s |
| Uitleg, daarna | 2 s | 1,5 s | 0,8 s |
| Aftellen (3 tellen) | 2,4 s | 2,1 s | 1,5 s |
| "Start!" | 0,6 s | 0,5 s | 0,4 s |
| **Samen, eerste keer** | **8,5 s** | **6,8 s** | **4,7 s** |
| **Samen, daarna** | **6,5 s** | **5,3 s** | **3,5 s** |

- **Muziekvak korter (voorstel).** Daar land je het vaakst op. Vanaf de tweede keer in een tour alleen een korte aankomst van 1 s en dan 3-2-1: samen 4 s in Rustig.
- **Wie start het aftellen? (voorstel)** Bij Karaoke en het muziekvak gaat het vanzelf. Bij een duel en de minigames met de hele groep blijft de uitleg staan tot iemand op **Start** tikt, zodat iedereen klaar zit.
- **Tikken** op de aankomst of de uitleg gaat meteen door naar het volgende moment. Het aftellen zelf kun je niet overslaan.

### Regels
- **Het nummer wordt pas bij "Start!" getrokken.** Tijdens de opening staat er dus niets over het nummer in de pagina of op de telefoons van gasten.
- **Eerst kijken of er genoeg nummers zijn**, dan pas de opening. Anders telt het af voor niets.
- **Spotify reageert met vertraging.** "Start!" blijft staan tot de muziek echt speelt. Tijdens de uitleg zoekt de app het toestel alvast op en maakt het zo nodig wakker, zonder geluid. Is Spotify niet bereikbaar, dan komt de melding vóór het aftellen.
- **Nummer speelt niet af:** de app kiest een ander nummer terwijl "Start!" blijft staan. Niet opnieuw aftellen.
- **Eerlijk bij Snelste vinger:** de buzzer gaat pas open als de muziek echt speelt. Nu kan hij al open zijn terwijl Spotify nog laadt.
- **Tijdlijn-sprint** telt één keer af, vóór fragment A. Wisselen tussen A, B en C gaat zonder aftellen.
- **Geluid:** drie tikken en een hogere toon bij "Start!", klaar voordat de muziek begint.
- **Minder beweging:** geen vliegende beelden, maar de uitleg en 3-2-1 blijven wel, als stilstaande cijfers.
- **Schermlezers** horen de naam, de uitleg en "Start", niet elke animatie.

### Karaoke, muziekvak en duel uitgewerkt
Deze drie beginnen als de pion landt, dus midden in een beurt. De volgorde is steeds: vak licht op → aankomst → wat is het? → 3-2-1 → Start! → muziek.

#### Karaoke
Alleen op De Kroeg (5 munten) en de Wereldtournee in Tokio (8 munten).

| Moment | Wat je ziet en hoort |
|---|---|
| Aankomst | het doek gaat open, een spotlight zoekt en vindt de microfoon; groot **KARAOKE** met de naam van de zanger |
| Wat is het? | **Zing mee** (microfoon) → **Noem artiest en titel** (tekstballon) → **+5** of **+8** (munten) |
| Aftellen | gaat vanzelf; de spotlight versmalt bij elke tel |
| Start! | de muziek begint, de microfoon beweegt mee |
| Daarna | afspeelknoppen, joker en **Onthul** |
| Uitslag | de kaart draait om, **Artiest én titel goed?** Ja of Nee; bij Ja vliegen de munten |

#### Muziekvak
Het vak wordt een plaat die groeit en gaat draaien, de naald zakt erop. De drie plaatjes volgen de vraag die nu gesteld wordt, niet alleen het bord.

| Vraag | Bord | Wat is het? | Winst in beeld |
|---|---|---|---|
| Vóór of na | De Kroeg | **Luister** → **Vóór of na 1967?** met je eigen kaart erbij → **Munten** | **+5** goed · **+2** artiest en titel |
| Plek in je tijdlijn | Festivalterrein (en De Kroeg bij een lege tijdlijn) | **Luister** → **Leg hem op de goede plek** → **Munten** | **+5** goed · **+2** artiest en titel |
| Plek en artiest | Wereldtournee | **Luister** → **Zeg de artiest hardop**, leg dan de kaart → **Munten** | **+5** allebei goed · **+2** met de titel erbij |

- De kaart om mee te vergelijken komt uit je eigen tijdlijn. Die mag al tijdens de uitleg in beeld, dan kun je je voorbereiden.
- Is er in de Jukebox een decennium gekozen, dan staat er een label bij: **jaren 80**. Dat heeft de speler zelf gekozen. Zijn er uit dat decennium geen nummers meer, dan komt het uit een ander jaar. Dat kijkt de app vóór de opening na, en dan komt er geen label.
- Vanaf de tweede keer in een tour: alleen de plaat (1 s) en 3-2-1 (voorstel, zie hierboven). Bij **Vóór of na** blijft het jaartal onder het aftellen staan, want dat is elke keer anders.
- Na Start: afspeelknoppen, joker en daarna de knoppen Vóór/Na of je tijdlijn. Antwoorden kan pas na Start.

#### Duel
Via een duelvak (eerst de tegenstander kiezen) of via Biljart (uitdagen tijdens het lopen, het duel volgt na de beurt via de knop **Duel: … tegen …**). De opening begint in beide gevallen pas als de twee namen bekend zijn.

| Moment | Wat je ziet en hoort |
|---|---|
| Aankomst | twee naamkaarten in de spelerkleuren schuiven van links en rechts in beeld en botsen met **VS**; een klap en een trilling |
| Wat is het? | **Luister** → **Raad allebei het jaar** → **Dichtstbij wint 5** van de ander |
| Wachten | grote knop **Start**; de host of een van de twee duellisten tikt hem (voorstel) |
| Aftellen | 3-2-1 tussen de twee namen in |
| Start! | de muziek begint |
| Daarna | ieder vult geheim een jaartal in; bij een naam komt een vinkje als het binnen is |
| Uitslag | het jaartal rolt, beide gokken verschijnen ernaast, de winnaar springt naar voren en de munten vliegen over |

- Spelen jullie op één telefoon, dan luisteren beide spelers en vullen ze om de beurt in. Onder de plaatjes staat dan **Om de beurt invullen**. Het jaartal van de eerste verdwijnt voordat de telefoon doorgaat.
- Heeft de verliezer geen munten, dan zegt de uitslag dat er niets te halen viel. Even dichtbij: niemand krijgt iets.

#### Wie ziet wat
| Moment | Telefoon van de host | Tv | Telefoon van wie meedoet | Andere gasten |
|---|---|---|---|---|
| Opening | volledig | volledig, groot | volledig | volledig |
| Na Start | afspeelknoppen en antwoorden voor wie geen telefoon heeft | plaat die draait, wie bezig is | eigen antwoordknoppen | wie bezig is |
| Uitslag | volledig | volledig, groot | volledig | volledig |

Bij Karaoke en het muziekvak doet alleen de speler aan de beurt mee, bij een duel de twee duellisten.

#### Randgevallen
- **Geen nummers meer:** geen opening, alleen de melding dat dit vak nu niets doet.
- **Joker:** pas na Start, want dan is er een nummer.
- **Nummer vervangen** (speelt niet af): de opening komt niet opnieuw.
- **Pagina ververst of gast komt later binnen:** meteen het huidige moment, geen opening van voren af.

### Hoe het gebouwd wordt
- **Eén onderdeel voor alles:** `src/tournee/Opening.tsx`, met de momenten `aankomst`, `uitleg`, `tel` en `start`. Per minigame alleen gegevens: naam, kleur, beeld en drie plaatjes. Een nieuwe minigame krijgt de opening dan vanzelf.
- **Tijden** erbij in `src/tournee/tempo.ts`.
- **Aansluiten op twee plekken in `Tournee.tsx`:** `naAankomst` (karaoke, muziekvak, duel) en `bijStart` (minigames na een ronde en het Theater). Die starten straks de opening in plaats van meteen `trekNummer` of `trekMinigame`.
- **Geen nieuwe acties in de spelmotor.** De opening is alleen weergave. Lopende tours blijven werken.
- **Ongedaan maken of de app sluiten tijdens de opening:** de opening stopt. Daarna staat de knop "Speel het nummer" er, en die begint bij het aftellen.
- **Online:** de host stuurt het huidige moment mee in de openbare stand (`TourStaat`). De tv en de telefoons laten dezelfde opening zien. Zolang die loopt, kunnen gasten alleen op **Start** tikken. De Firebase-regels hoeven niet te veranderen.
- **Tests:** welke uitleg bij welk onderdeel hoort, eerste keer of daarna, gasten geblokkeerd tijdens de opening, en niets over het nummer in de openbare stand vóór "Start!".

## 6. Volgorde van bouwen
Elke stap eindigt met tests, een build, een upload en uitleg hoe Mike het kan testen.

### A1 · Tempo en dobbelsteen
- Rustig tempo, naam bij een nieuwe beurt, grote dobbelsteen met rust, aftellen, vak licht op.
- Dobbelsteen ook op de tv en de telefoons van gasten.
- Instelling Rustig / Normaal / Vlot, en tikken om over te slaan.

**Klaar als:** iedereen aan tafel de worp kan lezen voordat de pion loopt, ook op de tv.

### A1b · Opening van elke minigame (✅ gebouwd)
Logica in `src/tournee/opening.ts`, scherm in `src/tournee/OpeningScherm.tsx`, tijden in `src/tournee/tempo.ts`. Gasten en tv krijgen `opening` in de openbare stand; Start op een telefoon is de actie `openingStart`. De buzzer kan niet te vroeg: de opening blijft staan tot de muziek speelt.

- Aankomst, uitleg in drie plaatjes, 3-2-1 en "Start!", volgens hoofdstuk 5.
- Voor Karaoke, muziekvak, duel, Theater en de drie minigames na een ronde.
- Ook op de tv en de telefoons van gasten.

**Klaar als:** de muziek nergens in Tournee begint zonder dat iedereen heeft gezien wat er komt en 3-2-1 heeft zien aftellen.

### A2 · Korte teksten in Tournee
- Alle teksten uit de tabel, het **?** met uitleg en de Platenzaak als schap. De plaatjes bij de minigames komen al in A1b.

**Klaar als:** geen melding tijdens een beurt langer is dan één korte regel.

### A3 · Bord als hoofdscherm
- Bord altijd in beeld, vragen als kaart van onderen.

**Klaar als:** je op de S25 een hele beurt speelt zonder te scrollen, met de pion in beeld tijdens het lopen.

### A4 · Elk vak een eigen moment
- De animaties voor de andere vakken, de camera naar de gouden plaat, het rad, het podium en de finale.

**Klaar als:** je zonder te lezen ziet wat er op een vak gebeurt.

### A5 · Kaartspel
- Spanning bij het onthullen, goed en fout, Mikester!, reeks, bijna gewonnen en de korte Spotify-tip.

**Klaar als:** het kaartspel net zo levendig is als Tournee, op de telefoon en op het tafelscherm.

## 7. Technische aandachtspunten
- **Tempo op één plek.** `STAPTIJD` staat nu twee keer: in `Tournee.tsx` (host) en in `OnlineDelen.tsx` (gasten en tv). Maak er één bestand met alle tijden van, bijvoorbeeld `src/tournee/tempo.ts`.
- **De host bepaalt het tempo.** Online moet het gekozen tempo mee in de openbare stand (`TourStaat`), anders lopen de tv en de telefoons niet gelijk. De Firebase-regels hoeven daarvoor niet te veranderen.
- **Dobbelsteen op de tv:** `worp` en `stenen` staan al in de openbare stand. De host verstuurt de worp nu pas ná het rollen; de tv rolt dus iets later, of er komt een signaal bij dat het rollen begint.
- **Spelregels blijven gelijk.** Tempo en animaties horen niet in de acties van de motor. Lopende tours, Ongedaan maken en herstellen blijven werken.
- **Wachten op een animatie:** gasten kunnen niets doen zolang `bezig` aan staat. Dat duurt straks langer, dus laat op hun telefoon zien dat de pion loopt.
- **Geen spoilers:** ook met extra spanning bij het onthullen staat het antwoord pas in de pagina als de kaart omdraait, en gaat het pas na het onthullen naar gasten.
- **Minder beweging:** bij `prefers-reduced-motion` alleen fades of niets, zoals nu.
- **Oude tv's (Chromium 94):** geen `:has`, `@container` of `dvh`, en een terugval voor `color-mix` en losse `translate`.
- **Bouwen met de skill modern-web-guidance**, zonder extra bibliotheken. Nieuwe geluiden met Web Audio in `src/onderdelen/geluid.ts`.

## Open vragen
1. Wil je de instelling Rustig / Normaal / Vlot, of alleen het rustige tempo? Voorstel: wel de instelling.
2. Moet Tournee automatisch doorgaan naar de volgende speler, of blijf je zelf op Volgende tikken? Voorstel: zelf tikken, dat houdt het rustig.
3. Moet de groep zelf op **Start** tikken voordat het aftellen begint, of gaat het overal vanzelf? Voorstel: tikken bij een duel en de groepsminigames, vanzelf bij Karaoke en het muziekvak.
4. Mag de opening bij het muziekvak vanaf de tweede keer korter? Voorstel: ja, anders wordt hij snel te veel.
