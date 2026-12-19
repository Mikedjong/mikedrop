# Schermen en spelregels van het gewone spel

Hoort bij `CLAUDE.md` (daar staan de regels die altijd gelden).

Tournee heeft eigen regels: zie `docs/bouwplan-tournee.md`.

## Schermen

### Start
- Inlogstatus Spotify + inlogknop.
- Knoppen: "Spelen", "Kaartsets", "Instellingen".

### Spelen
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
