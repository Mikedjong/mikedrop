// Nieuwe kaartset maken van één Spotify-playlist.
import { useState } from 'react';
import { spotifyId } from '../spotify/api';
import { isIngelogd } from '../spotify/auth';
import { haalPlaylist, voegTracksToe } from '../data/playlist';
import { KAARTKLEUREN, SCHEMA_VERSIE, STANDAARD_CATEGORIEEN, type KaartSet } from '../data/model';
import { maakSetId } from '../data/opschonen';
import { bewaarSet } from '../data/opslag';
import { ga } from '../router';
import { CategorieKeuze, KleurKeuze } from '../onderdelen/SetVelden';

// Een korte melding die het setscherm na het aanmaken één keer toont.
export let meldingNaAanmaken: string | null = null;
export function pakMelding() {
  const m = meldingNaAanmaken;
  meldingNaAanmaken = null;
  return m;
}

export default function NieuweSet({ bestaandeSets }: { bestaandeSets: KaartSet[] }) {
  const [link, setLink] = useState('');
  const [naam, setNaam] = useState('');
  const [categorie, setCategorie] = useState(STANDAARD_CATEGORIEEN[0]);
  const [kleur, setKleur] = useState(KAARTKLEUREN[0].waarde);
  const [voortgang, setVoortgang] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);

  const categorieen = [
    ...new Set([...STANDAARD_CATEGORIEEN, ...bestaandeSets.map((s) => s.categorie)]),
  ];

  async function maak() {
    setFout(null);
    if (!isIngelogd()) return setFout('Log eerst in bij Spotify (op het startscherm).');
    const id = spotifyId(link, 'playlist');
    if (!id) return setFout('Plak de link van een Spotify-playlist (Delen → Link kopiëren).');

    setVoortgang('Playlist ophalen…');
    try {
      const pl = await haalPlaylist(id, (n, totaal) => setVoortgang(`${n} van ${totaal} nummers opgehaald…`));
      const setNaamDefinitief = naam.trim() || pl.naam;
      const nu = new Date().toISOString();
      const leeg: KaartSet = {
        schemaVersie: SCHEMA_VERSIE,
        id: maakSetId(setNaamDefinitief, bestaandeSets.map((s) => s.id)),
        naam: setNaamDefinitief,
        categorie: categorie.trim() || 'Overig',
        kleur,
        bronPlaylist: id,
        volgendKaartNr: 1,
        kaarten: [],
        aangemaakt: nu,
        gewijzigd: nu,
      };
      const { set, toegevoegd, dubbel } = voegTracksToe(leeg, pl.tracks);
      if (toegevoegd === 0) throw new Error('Deze playlist bevat geen bruikbare nummers.');
      await bewaarSet(set);

      const extra = [
        dubbel ? `${dubbel} dubbel` : '',
        pl.overgeslagen ? `${pl.overgeslagen} overgeslagen (lokale bestanden, podcasts of niet beschikbaar)` : '',
      ].filter(Boolean);
      meldingNaAanmaken = `${toegevoegd} kaarten gemaakt${extra.length ? ` · ${extra.join(' · ')}` : ''}.`;
      ga(`/set/${set.id}`);
    } catch (e) {
      setFout((e as Error).message);
      setVoortgang(null);
    }
  }

  const bezig = voortgang !== null && !fout;

  return (
    <section className="kaart knoppen">
      <h2 style={{ margin: 0 }}>Nieuwe set</h2>
      <div>
        <label className="label" htmlFor="pl-link">
          Link van een eigen Spotify-playlist
        </label>
        <input
          id="pl-link"
          type="text"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://open.spotify.com/playlist/…"
          inputMode="url"
          autoComplete="off"
        />
      </div>
      <div>
        <label className="label" htmlFor="pl-naam">
          Naam van de set (leeg = naam van de playlist)
        </label>
        <input id="pl-naam" type="text" value={naam} onChange={(e) => setNaam(e.target.value)} maxLength={80} />
      </div>
      <CategorieKeuze waarde={categorie} opties={categorieen} bijWijziging={setCategorie} />
      <KleurKeuze waarde={kleur} bijWijziging={setKleur} />

      <button className="knop" onClick={maak} disabled={bezig}>
        {bezig ? voortgang : 'Set maken'}
      </button>
      {fout && <div className="melding fout">{fout}</div>}
    </section>
  );
}
