// Kaartsets exporteren en importeren als JSON (back-up en delen met vrienden).
import { kaartId, SCHEMA_VERSIE, type Kaart, type KaartSet } from './model';
import { schoneTitel } from './opschonen';

const FORMAAT = 'mikester-kaartset';

export function naarJson(set: KaartSet): string {
  return JSON.stringify({ formaat: FORMAAT, ...set }, null, 2);
}

export function bestandsnaam(set: KaartSet): string {
  return `mikester-${set.id}.json`;
}

const tekst = (v: unknown, max = 300): string | undefined =>
  typeof v === 'string' ? v.slice(0, max) : undefined;

function leesKaart(k: Record<string, unknown>, nr: number): Kaart {
  const trackId = tekst(k.trackId, 40);
  const titel = tekst(k.titel);
  const artiest = tekst(k.artiest);
  if (!trackId || !/^[A-Za-z0-9]{22}$/.test(trackId) || !titel || artiest === undefined) {
    throw new Error(`Kaart ${nr} is onvolledig of ongeldig.`);
  }
  const jaar = typeof k.jaar === 'number' && Number.isInteger(k.jaar) ? k.jaar : 0;
  const hoesUrl = tekst(k.hoesUrl, 500);
  const voorstel = k.jaarVoorstel as Kaart['jaarVoorstel'];
  const extra =
    k.extra && typeof k.extra === 'object'
      ? Object.fromEntries(
          Object.entries(k.extra as Record<string, unknown>)
            .filter(([, v]) => typeof v === 'string')
            .map(([s, v]) => [s.slice(0, 50), (v as string).slice(0, 200)]),
        )
      : undefined;
  return {
    id: tekst(k.id, 8) ?? kaartId(nr),
    trackId,
    artiest,
    titel,
    schoneArtiest: tekst(k.schoneArtiest) ?? artiest.split(',')[0].trim(),
    schoneTitel: tekst(k.schoneTitel) ?? schoneTitel(titel),
    album: tekst(k.album),
    hoesUrl: hoesUrl?.startsWith('https://i.scdn.co/') ? hoesUrl : undefined,
    isrc: tekst(k.isrc, 20),
    jaar,
    jaarGecontroleerd: k.jaarGecontroleerd === true,
    verdacht: typeof k.verdacht === 'boolean' ? k.verdacht : !jaar,
    jaarVoorstel:
      voorstel && typeof voorstel.jaar === 'number'
        ? { jaar: voorstel.jaar, bron: 'musicbrainz', opgezocht: String(voorstel.opgezocht ?? '') }
        : null,
    ...(extra && Object.keys(extra).length ? { extra } : {}),
  };
}

/** Leest een geëxporteerde set in en controleert die. Gooit een fout met uitleg als het niet klopt. */
export function leesSet(json: string): KaartSet {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('Dit bestand is geen geldig JSON-bestand.');
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.kaarten)) {
    throw new Error('Dit is geen Mikester-kaartset.');
  }
  const versie = typeof data.schemaVersie === 'number' ? data.schemaVersie : 1;
  if (versie > SCHEMA_VERSIE) {
    throw new Error('Deze set is gemaakt met een nieuwere versie van Mikester. Werk de app eerst bij.');
  }
  const id = tekst(data.id, 12);
  const naam = tekst(data.naam, 80);
  if (!id || !/^[a-z0-9]{1,12}$/.test(id) || !naam) {
    throw new Error('De set mist een geldige naam of ID.');
  }
  const kaarten = (data.kaarten as Record<string, unknown>[]).map((k, i) => leesKaart(k ?? {}, i + 1));
  const hoogste = Math.max(0, ...kaarten.map((k) => parseInt(k.id, 10) || 0));
  const nu = new Date().toISOString();
  return {
    schemaVersie: SCHEMA_VERSIE,
    id,
    naam,
    categorie: tekst(data.categorie, 40) || 'Overig',
    kleur: /^#[0-9A-Fa-f]{6}$/.test(String(data.kleur)) ? (data.kleur as string) : undefined,
    bronPlaylist: tekst(data.bronPlaylist, 40),
    volgendKaartNr: Math.max(
      hoogste + 1,
      typeof data.volgendKaartNr === 'number' ? data.volgendKaartNr : 0,
    ),
    kaarten,
    aangemaakt: tekst(data.aangemaakt, 40) ?? nu,
    gewijzigd: nu,
  };
}

/** Download het bestand, of deel het via het deelmenu van de telefoon. */
export async function exporteer(set: KaartSet, delen: boolean): Promise<void> {
  const bestand = new File([naarJson(set)], bestandsnaam(set), { type: 'application/json' });
  if (delen && navigator.canShare?.({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand], title: `Mikester: ${set.naam}` });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(bestand);
  const a = document.createElement('a');
  a.href = url;
  a.download = bestand.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function kanDelen(): boolean {
  try {
    return !!navigator.canShare?.({
      files: [new File(['{}'], 'test.json', { type: 'application/json' })],
    });
  } catch {
    return false;
  }
}
