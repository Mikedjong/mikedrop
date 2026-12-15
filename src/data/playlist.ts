// Eén Spotify-playlist (waarvan de link geplakt is) omzetten naar kaarten.
// Privacy: we halen nooit het overzicht van alle playlists op.
import { spotify, SpotifyFout } from '../spotify/api';
import { kaartId, type Kaart, type KaartSet } from './model';
import { isVerdacht, nummerSleutel, schoneTitel } from './opschonen';

export type SpotifyTrack = {
  id?: string | null;
  name?: string;
  type?: string;
  is_local?: boolean;
  artists?: { name: string }[];
  album?: {
    name?: string;
    album_type?: string;
    release_date?: string;
    images?: { url: string; width?: number | null }[];
  };
  external_ids?: { isrc?: string };
};

type ItemsPagina = {
  total?: number;
  next?: string | null;
  items?: { item?: SpotifyTrack | null; track?: SpotifyTrack | null }[];
};

export const EIGEN_PLAYLIST_MELDING =
  'Spotify geeft alleen de nummers van je eigen playlists. Kopieer de playlist eerst naar je eigen account: open hem in Spotify → ⋯ → Toevoegen aan andere playlist → Nieuwe playlist. Plak daarna de link van die nieuwe playlist.';

export type OpgehaaldePlaylist = {
  naam: string;
  tracks: SpotifyTrack[];
  overgeslagen: number; // lokale bestanden, podcasts, onbruikbare items
};

export async function haalPlaylist(
  id: string,
  voortgang?: (opgehaald: number, totaal: number) => void,
): Promise<OpgehaaldePlaylist> {
  let naam = 'Nieuwe set';
  try {
    const info = await spotify<{ name?: string }>(`/playlists/${id}?fields=name`);
    if (info?.name) naam = info.name;
  } catch (e) {
    if (e instanceof SpotifyFout && e.status === 404) {
      throw new Error('Deze playlist bestaat niet (meer) of is niet openbaar.');
    }
    throw e;
  }

  const tracks: SpotifyTrack[] = [];
  let overgeslagen = 0;
  let totaal = 0;
  for (let offset = 0; ; offset += 50) {
    let pagina: ItemsPagina | null;
    try {
      pagina = await spotify<ItemsPagina>(`/playlists/${id}/items?limit=50&offset=${offset}`);
    } catch (e) {
      if (e instanceof SpotifyFout && (e.status === 403 || e.status === 404)) {
        throw new Error(EIGEN_PLAYLIST_MELDING);
      }
      throw e;
    }
    totaal = pagina?.total ?? 0;
    const items = pagina?.items ?? [];
    for (const i of items) {
      const t = i.item ?? i.track;
      if (t && t.id && !t.is_local && (t.type ?? 'track') === 'track' && t.name) tracks.push(t);
      else overgeslagen++;
    }
    voortgang?.(Math.min(offset + items.length, totaal), totaal);
    if (!pagina?.next || items.length === 0) break;
  }

  if (totaal > 0 && tracks.length === 0 && overgeslagen === 0) {
    throw new Error(EIGEN_PLAYLIST_MELDING);
  }
  return { naam, tracks, overgeslagen };
}

function hoes(t: SpotifyTrack): string | undefined {
  const beelden = t.album?.images ?? [];
  // Een middelgrote hoes is genoeg (de hint wordt toch vervaagd).
  const url = (beelden[1] ?? beelden[0])?.url;
  return url?.startsWith('https://i.scdn.co/') ? url : undefined;
}

export function trackNaarKaart(t: SpotifyTrack, id: string): Kaart {
  const artiesten = (t.artists ?? []).map((a) => a.name).filter(Boolean);
  const titel = t.name ?? '';
  const album = t.album?.name;
  const jaar = parseInt(t.album?.release_date?.slice(0, 4) ?? '', 10) || 0;
  return {
    id,
    trackId: t.id!,
    artiest: artiesten.join(', '),
    titel,
    schoneArtiest: artiesten[0] ?? '',
    schoneTitel: schoneTitel(titel),
    album,
    hoesUrl: hoes(t),
    isrc: t.external_ids?.isrc,
    jaar,
    jaarGecontroleerd: false,
    verdacht: !jaar || isVerdacht(titel, album, t.album?.album_type),
  };
}

/**
 * Voegt tracks toe aan een set. Slaat nummers over die al in de set staan
 * (zelfde track-ID, of zelfde artiest + titel met een ander track-ID).
 */
export function voegTracksToe(
  set: KaartSet,
  tracks: SpotifyTrack[],
): { set: KaartSet; toegevoegd: number; dubbel: number } {
  const ids = new Set(set.kaarten.map((k) => k.trackId));
  const sleutels = new Set(set.kaarten.map((k) => nummerSleutel(k.schoneArtiest, k.schoneTitel)));
  const nieuw: Kaart[] = [];
  let nr = set.volgendKaartNr;
  let dubbel = 0;
  for (const t of tracks) {
    const kaart = trackNaarKaart(t, kaartId(nr));
    const sleutel = nummerSleutel(kaart.schoneArtiest, kaart.schoneTitel);
    if (ids.has(kaart.trackId) || sleutels.has(sleutel)) {
      dubbel++;
      continue;
    }
    ids.add(kaart.trackId);
    sleutels.add(sleutel);
    nieuw.push(kaart);
    nr++;
  }
  return {
    set: { ...set, kaarten: [...set.kaarten, ...nieuw], volgendKaartNr: nr, gewijzigd: new Date().toISOString() },
    toegevoegd: nieuw.length,
    dubbel,
  };
}
