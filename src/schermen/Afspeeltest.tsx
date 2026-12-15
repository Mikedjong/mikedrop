// Fase 1: één vast nummer afspelen op de telefoon (of een ander Spotify-apparaat).
import { useCallback, useEffect, useState } from 'react';
import { spotifyId, SpotifyFout } from '../spotify/api';
import {
  afspeelstatus,
  apparaten as haalApparaten,
  bewaarApparaatKeuze,
  hervat,
  pauzeer,
  speelNummer,
  spoelNaar,
  standaardApparaat,
  type Apparaat,
} from '../spotify/speler';

// Vast testnummer. Je kunt er ook zelf een Spotify-link van een nummer neerzetten.
const TESTNUMMER = 'https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv';

export default function Afspeeltest() {
  const [lijst, setLijst] = useState<Apparaat[] | null>(null);
  const [apparaatId, setApparaatId] = useState<string>('');
  const [link, setLink] = useState(TESTNUMMER);
  const [willekeurigStart, setWillekeurigStart] = useState(false);
  const [startMs, setStartMs] = useState(0);
  const [speelt, setSpeelt] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);

  const zoekApparaten = useCallback(async () => {
    setFout(null);
    try {
      const gevonden = await haalApparaten();
      setLijst(gevonden);
      setApparaatId((huidig) =>
        gevonden.some((a) => a.id === huidig) ? huidig : (standaardApparaat(gevonden)?.id ?? ''),
      );
    } catch (e) {
      setFout((e as Error).message);
    }
  }, []);

  useEffect(() => {
    zoekApparaten();
    // Terug in de app (bijv. na het openen van Spotify)? Dan opnieuw zoeken.
    const opnieuw = () => document.visibilityState === 'visible' && zoekApparaten();
    document.addEventListener('visibilitychange', opnieuw);
    return () => document.removeEventListener('visibilitychange', opnieuw);
  }, [zoekApparaten]);

  async function doe(actie: () => Promise<void>) {
    setBezig(true);
    setFout(null);
    try {
      await actie();
    } catch (e) {
      const f = e as SpotifyFout;
      setFout(f.message);
      if (f.status === 404) zoekApparaten();
    } finally {
      setBezig(false);
    }
  }

  const trackId = spotifyId(link, 'track');

  const afspelen = () =>
    doe(async () => {
      if (!trackId) throw new Error('Dat is geen geldige Spotify-link van een nummer.');
      const start = willekeurigStart ? 30_000 + Math.random() * 30_000 : 0;
      setStartMs(start);
      await speelNummer(trackId, apparaatId, start);
      setSpeelt(true);
    });

  const pauzeHervat = () =>
    doe(async () => {
      if (speelt) await pauzeer(apparaatId);
      else await hervat(apparaatId);
      setSpeelt(!speelt);
    });

  const plusTien = () =>
    doe(async () => {
      const status = await afspeelstatus();
      await spoelNaar((status?.progress_ms ?? 0) + 10_000, apparaatId);
    });

  const opnieuw = () =>
    doe(async () => {
      await spoelNaar(startMs, apparaatId);
      if (!speelt) {
        await hervat(apparaatId);
        setSpeelt(true);
      }
    });

  return (
    <section className="kaart">
      <h2>Afspeeltest</h2>

      {lijst === null && !fout && <p className="klein-tekst">Spotify-apparaten zoeken…</p>}

      {lijst?.length === 0 && (
        <div className="melding info">
          Open eerst de Spotify-app en speel kort iets af. Kom daarna terug naar Mikester.
          <a className="knop klein" href="spotify:">
            Spotify openen
          </a>
          <button className="knop secundair klein" onClick={zoekApparaten}>
            Opnieuw zoeken
          </button>
        </div>
      )}

      {lijst && lijst.length > 0 && (
        <div className="knoppen">
          <div>
            <label className="label" htmlFor="apparaat">
              Afspelen op
            </label>
            <select
              id="apparaat"
              value={apparaatId}
              onChange={(e) => {
                setApparaatId(e.target.value);
                bewaarApparaatKeuze(e.target.value);
              }}
            >
              {lijst.map((a) => (
                <option key={a.id} value={a.id!}>
                  {a.name} ({a.type}){a.is_active ? ' · actief' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="nummer">
              Nummer (Spotify-link)
            </label>
            <input
              id="nummer"
              type="text"
              name="nummer"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              inputMode="url"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
            />
          </div>

          <label className="klein-tekst" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={willekeurigStart}
              onChange={(e) => setWillekeurigStart(e.target.checked)}
              style={{ width: 22, height: 22 }}
            />
            Start op een willekeurig punt (30–60 s)
          </label>
          {startMs > 0 && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              Laatste startpunt: {Math.floor(startMs / 60_000)}:
              {String(Math.floor((startMs % 60_000) / 1000)).padStart(2, '0')}
            </p>
          )}

          <button className="knop" onClick={afspelen} disabled={bezig || !apparaatId}>
            ▶ Afspelen
          </button>
          <div className="rij">
            <button className="knop secundair klein" onClick={pauzeHervat} disabled={bezig}>
              {speelt ? 'Pauze' : 'Hervat'}
            </button>
            <button className="knop secundair klein" onClick={plusTien} disabled={bezig}>
              +10 s
            </button>
            <button className="knop secundair klein" onClick={opnieuw} disabled={bezig}>
              Opnieuw
            </button>
          </div>
          <button className="knop secundair klein" onClick={zoekApparaten} disabled={bezig}>
            Apparaten opnieuw zoeken
          </button>
        </div>
      )}

      <div role="alert">
        {fout && (
          <div className="melding fout" style={{ marginTop: 12 }}>
            {fout}
          </div>
        )}
      </div>
    </section>
  );
}
