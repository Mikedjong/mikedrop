// Nieuwe kaartset maken van één Spotify-playlist.
import { useId, useState, type FormEvent } from 'react';
import { spotifyId } from '../spotify/api';
import { isIngelogd } from '../spotify/auth';
import { haalPlaylist, voegTracksToe } from '../data/playlist';
import { KAARTKLEUREN, SCHEMA_VERSIE, STANDAARD_CATEGORIEEN, type KaartSet } from '../data/model';
import { maakSetId } from '../data/opschonen';
import { bewaarSet } from '../data/opslag';
import { ga } from '../router';
import { CategorieKeuze, KleurKeuze } from '../onderdelen/SetVelden';

// Een korte melding die het setscherm na het aanmaken één keer toont.
let meldingNaAanmaken: string | null = null;
export function pakMelding() {
  const m = meldingNaAanmaken;
  meldingNaAanmaken = null;
  return m;
}

export default function NieuweSet({ bestaandeSets }: { bestaandeSets: KaartSet[] }) {
  const kopId = useId();
  const foutId = useId();
  const [link, setLink] = useState('');
  const [naam, setNaam] = useState('');
  const [categorie, setCategorie] = useState(STANDAARD_CATEGORIEEN[0]);
  const [kleur, setKleur] = useState(KAARTKLEUREN[0].waarde);
  const [voortgang, setVoortgang] = useState<string | null>(null);
  const [fout, setFout] = useState<{ tekst: string; bijLink: boolean } | null>(null);

  const categorieen = [
    ...new Set([...STANDAARD_CATEGORIEEN, ...bestaandeSets.map((s) => s.categorie)]),
  ];

  async function maak(e: FormEvent) {
    e.preventDefault();
    setFout(null);
    if (!isIngelogd()) return setFout({ tekst: 'Log eerst in bij Spotify (op het startscherm).', bijLink: false });
    const id = spotifyId(link, 'playlist');
    if (!id) {
      return setFout({
        tekst: 'Dit is geen link van een Spotify-playlist. In Spotify: ⋯ → Delen → Link kopiëren.',
        bijLink: true,
      });
    }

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
      setFout({ tekst: (e as Error).message, bijLink: false });
      setVoortgang(null);
    }
  }

  const bezig = voortgang !== null && !fout;

  return (
    <form className="kaart knoppen" aria-labelledby={kopId} onSubmit={maak}>
      <h2 id={kopId} style={{ margin: 0 }}>
        Nieuwe set
      </h2>
      <div>
        <label className="label" htmlFor="pl-link">
          Link van een eigen Spotify-playlist
        </label>
        <input
          id="pl-link"
          name="playlist"
          type="url"
          required
          value={link}
          onChange={(e) => {
            setLink(e.target.value);
            if (fout?.bijLink) setFout(null);
          }}
          placeholder="https://open.spotify.com/playlist/…"
          inputMode="url"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          aria-invalid={fout?.bijLink || undefined}
          aria-describedby={fout?.bijLink ? foutId : undefined}
        />
      </div>
      <div>
        <label className="label" htmlFor="pl-naam">
          Naam van de set (leeg = naam van de playlist)
        </label>
        <input
          id="pl-naam"
          name="naam"
          type="text"
          value={naam}
          onChange={(e) => setNaam(e.target.value)}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="next"
        />
      </div>
      <CategorieKeuze waarde={categorie} opties={categorieen} bijWijziging={setCategorie} />
      <KleurKeuze waarde={kleur} bijWijziging={setKleur} />

      <button type="submit" className="knop" disabled={bezig}>
        {bezig ? voortgang : 'Set maken'}
      </button>
      <div role="alert">
        {fout && (
          <div className="melding fout" id={foutId}>
            {fout.tekst}
          </div>
        )}
      </div>
    </form>
  );
}
