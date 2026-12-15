// TIJDELIJK (fase 1): controleert welke gegevens Spotify na de wijzigingen
// van 2026 nog levert. Dit bepaalt hoe we in fase 2 de kaartsets bouwen.
import { useState } from 'react';
import { spotify, spotifyId } from '../spotify/api';

type Album = {
  name?: string;
  album_type?: string;
  release_date?: string;
  release_date_precision?: string;
  images?: { url: string }[];
};
type Track = {
  id?: string;
  name?: string;
  type?: string;
  is_local?: boolean;
  artists?: { name: string }[];
  album?: Album;
  external_ids?: { isrc?: string };
};
type PlaylistItem = { item?: Track; track?: Track };
type PlaylistItems = { total?: number; items?: PlaylistItem[]; next?: string | null };

type Regel = { naam: string; waarde: string; ok: boolean };

function controleer(t: Track): Regel[] {
  return [
    { naam: 'Titel', waarde: t.name ?? '—', ok: !!t.name },
    { naam: 'Artiest', waarde: t.artists?.map((a) => a.name).join(', ') ?? '—', ok: !!t.artists?.length },
    { naam: 'Album', waarde: `${t.album?.name ?? '—'} (${t.album?.album_type ?? '?'})`, ok: !!t.album?.name },
    {
      naam: 'Releasedatum',
      waarde: `${t.album?.release_date ?? 'ontbreekt'} (${t.album?.release_date_precision ?? '?'})`,
      ok: !!t.album?.release_date,
    },
    { naam: 'ISRC', waarde: t.external_ids?.isrc ?? 'ontbreekt', ok: !!t.external_ids?.isrc },
    {
      naam: 'Albumhoes',
      waarde: t.album?.images?.length ? `${t.album.images.length} formaten` : 'ontbreekt',
      ok: !!t.album?.images?.length,
    },
  ];
}

function Resultaat({ regels }: { regels: Regel[] }) {
  return (
    <ul className="lijst klein-tekst">
      {regels.map((r) => (
        <li key={r.naam}>
          <span className={r.ok ? 'goed' : 'slecht'}>{r.ok ? '✓' : '✗'}</span> {r.naam}: {r.waarde}
        </li>
      ))}
    </ul>
  );
}

export default function ApiControle() {
  const [nummerLink, setNummerLink] = useState('https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv');
  const [playlistLink, setPlaylistLink] = useState('');
  const [nummer, setNummer] = useState<Regel[] | null>(null);
  const [playlist, setPlaylist] = useState<{ samenvatting: string; nummers: Regel[][] } | null>(
    null,
  );
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  async function controleerNummer() {
    setFout(null);
    setNummer(null);
    const id = spotifyId(nummerLink, 'track');
    if (!id) return setFout('Dat is geen geldige Spotify-link van een nummer.');
    setBezig(true);
    try {
      const t = await spotify<Track>(`/tracks/${id}`);
      setNummer(t ? controleer(t) : []);
    } catch (e) {
      setFout((e as Error).message);
    } finally {
      setBezig(false);
    }
  }

  async function controleerPlaylist() {
    setFout(null);
    setPlaylist(null);
    const id = spotifyId(playlistLink, 'playlist');
    if (!id) return setFout('Dat is geen geldige Spotify-link van een playlist.');
    setBezig(true);
    try {
      const data = await spotify<PlaylistItems>(`/playlists/${id}/items?limit=10`);
      const nummers = (data?.items ?? [])
        .map((i) => i.item ?? i.track)
        .filter((t): t is Track => !!t && !t.is_local);
      setPlaylist({
        samenvatting: `${data?.total ?? 0} nummers in de playlist (hieronder max. 10). Veldnaam per item: "${
          data?.items?.[0] ? (data.items[0].item ? 'item' : 'track') : '—'
        }".`,
        nummers: nummers.map(controleer),
      });
    } catch (e) {
      const f = e as Error & { status?: number };
      setFout(
        f.status === 403 || f.status === 404
          ? `${f.message} Is dit een playlist van je eigen account? Spotify geeft alleen de inhoud van je eigen playlists.`
          : f.message,
      );
    } finally {
      setBezig(false);
    }
  }

  return (
    <section className="kaart">
      <h2>API-controle (tijdelijk)</h2>
      <p className="klein-tekst" style={{ marginTop: 0 }}>
        Laat zien welke gegevens Spotify nog levert. Stuur een schermafbeelding naar Claude.
      </p>

      <div className="knoppen">
        <input
          type="text"
          value={nummerLink}
          onChange={(e) => setNummerLink(e.target.value)}
          aria-label="Spotify-link van een nummer"
          autoComplete="off"
        />
        <button className="knop secundair klein" onClick={controleerNummer} disabled={bezig}>
          Controleer nummergegevens
        </button>
        {nummer && <Resultaat regels={nummer} />}

        <input
          type="text"
          value={playlistLink}
          onChange={(e) => setPlaylistLink(e.target.value)}
          placeholder="Plak een link van een eigen playlist"
          aria-label="Spotify-link van een playlist"
          autoComplete="off"
        />
        <button className="knop secundair klein" onClick={controleerPlaylist} disabled={bezig}>
          Controleer playlist
        </button>
        {playlist && (
          <>
            <p className="klein-tekst" style={{ margin: 0 }}>
              {playlist.samenvatting}
            </p>
            {playlist.nummers.map((regels, i) => (
              <div key={i} style={{ borderTop: '1px solid var(--rand)', paddingTop: 8 }}>
                <strong className="klein-tekst">Nummer {i + 1}</strong>
                <Resultaat regels={regels} />
              </div>
            ))}
          </>
        )}
      </div>

      {fout && (
        <div className="melding fout" style={{ marginTop: 12 }}>
          {fout}
        </div>
      )}
    </section>
  );
}
