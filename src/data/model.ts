// Het datamodel van Mike Drop (zie ook docs/datamodel-en-kaartsets.md).

export const SCHEMA_VERSIE = 1;

export type JaarVoorstel = {
  jaar: number;
  bron: 'musicbrainz';
  opgezocht: string; // ISO-datum
};

export type Kaart = {
  id: string; // kort en uniek binnen de set, bijv. "042"
  trackId: string; // Spotify track-ID
  artiest: string; // zoals op Spotify
  titel: string; // zoals op Spotify
  schoneArtiest: string; // opgeschoond, bewerkbaar
  schoneTitel: string; // opgeschoond, bewerkbaar
  album?: string;
  hoesUrl?: string; // alleen voor de (latere) hoes-hint; nooit tonen vóór onthullen
  isrc?: string;
  jaar: number; // origineel releasejaar (0 = onbekend)
  jaarGecontroleerd: boolean;
  verdacht: boolean;
  jaarVoorstel?: JaarVoorstel | null;
  extra?: Record<string, string>;
};

export type KaartSet = {
  schemaVersie: number;
  id: string; // kort, bijv. "nlvolk"; staat in de QR-codes
  naam: string;
  categorie: string;
  kleur?: string;
  bronPlaylist?: string; // Spotify playlist-ID
  volgendKaartNr: number; // kaartnummers worden nooit hergebruikt (geprinte kaarten!)
  kaarten: Kaart[];
  aangemaakt: string;
  gewijzigd: string;
};

export const STANDAARD_CATEGORIEEN = ['Nederlandstalig', 'Feest', 'Internationaal'];

export const KAARTKLEUREN = [
  { naam: 'Roze', waarde: '#FF4FB0' },
  { naam: 'Cyaan', waarde: '#4FE3F0' },
  { naam: 'Goud', waarde: '#FFC94F' },
  { naam: 'Groen', waarde: '#3DDC97' },
  { naam: 'Paars', waarde: '#9B6BFF' },
  { naam: 'Oranje', waarde: '#FF8A3D' },
];

export function jaarBereik(set: KaartSet): [number, number] | null {
  const jaren = set.kaarten.map((k) => k.jaar).filter((j) => j > 0);
  if (!jaren.length) return null;
  return [Math.min(...jaren), Math.max(...jaren)];
}

export function kaartId(nr: number): string {
  return String(nr).padStart(3, '0');
}
