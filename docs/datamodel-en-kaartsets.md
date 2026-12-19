# Datamodel, kaartsets en PDF

Hoort bij `CLAUDE.md` (daar staan de regels die altijd gelden).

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

## QR en PDF: bibliotheken
- QR scannen: gebruik een bewezen bibliotheek (bijvoorbeeld `html5-qrcode` of `@zxing/browser`). De camera werkt alleen via https of op 127.0.0.1.
- QR genereren + PDF: bijvoorbeeld `qrcode` + `jspdf` (of `pdf-lib`). Laad de PDF-code pas als die nodig is (lazy loading).

## Kaartsets (de kaartenmaker)
- Nieuwe set: Spotify-playlistlink plakken → tracks ophalen (met paginering) → set aanmaken.
- Lokale bestanden, podcastafleveringen en niet-beschikbare nummers overslaan (en melden hoeveel).
- **Privacy:** haal **nooit** het overzicht van al mijn playlists op (geen `GET /v1/me/playlists`). De app leest alleen de ene playlist waarvan ik de link plak, en slaat daarvan alleen de kaartgegevens op. Mijn andere playlists komen nergens in de app.
- Lijst van kaarten met artiest, titel en jaar. Jaar, schone titel en schone artiest zijn direct te bewerken.
- Markeer verdachte jaartallen (bijvoorbeeld als de album- of tracknaam "Remaster", "Deluxe", "Greatest Hits", "Best of", "Anniversary" of "Live" bevat). Filter "alleen niet-gecontroleerde jaartallen".
- **"Jaar opzoeken"** (optioneel, alleen op mijn verzoek): zoek via MusicBrainz het vroegste releasejaar op basis van artiest + titel (of ISRC). Toon het als voorstel; ik bevestig zelf. Houd je aan hun limiet (max. 1 verzoek per seconde). Er gaan alleen artiest en titel naar MusicBrainz.
- Kaarten verwijderen, set hernoemen, set verwijderen.
- Export/import van een set als JSON (back-up en delen met vrienden).
- Knop "PDF maken" (zie hieronder).

## PDF-export (fysieke kaarten)
- A4, kaarten van 5×5 cm met snijlijnen: 4 × 5 = 20 kaarten per vel.
- Voorkant: QR-code met **alleen** `MK:<setId>:<kaartId>` (geen Spotify-link, zodat scannen met een gewone camera niets verklapt). Klein setnaampje eronder.
- Achterkant: jaartal groot en vet, artiest en titel eronder. Afwisselende achtergrondkleuren voor variatie.
- Achterkanten gespiegeld uitlijnen zodat dubbelzijdig printen (lange zijde) klopt.
- Printcorrectie: instelbare verschuiving van de achterkant (in mm) plus een testpagina om die te bepalen. Toon de instructie "Print op werkelijke grootte (100%), dubbelzijdig, lange zijde".
