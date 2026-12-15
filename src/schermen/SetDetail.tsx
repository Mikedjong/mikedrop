// Eén kaartset bekijken en bewerken (de kaartenmaker).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { alleSets, bewaarSet, haalSet, verwijderSet } from '../data/opslag';
import { STANDAARD_CATEGORIEEN, type Kaart, type KaartSet } from '../data/model';
import { AfgebrokenFout, DrukFout, zoekJaar } from '../data/musicbrainz';
import { haalPlaylist, voegTracksToe } from '../data/playlist';
import { exporteer, kanDelen } from '../data/uitwisselen';
import { isIngelogd } from '../spotify/auth';
import { ga } from '../router';
import { CategorieKeuze, KleurKeuze } from '../onderdelen/SetVelden';
import { useBevestig } from '../onderdelen/Bevestig';
import { enterBevestigt } from '../onderdelen/toetsen';
import { setOmschrijving } from './Kaartsets';
import { pakMelding } from './NieuweSet';
import KaartRij from './KaartRij';

type Filter = 'alle' | 'open' | 'verdacht' | 'voorstel';

const heeftAnderVoorstel = (k: Kaart) =>
  !k.jaarGecontroleerd && !!k.jaarVoorstel && k.jaarVoorstel.jaar > 0 && k.jaarVoorstel.jaar !== k.jaar;

const FILTERS: { id: Filter; naam: string; past: (k: Kaart) => boolean }[] = [
  { id: 'alle', naam: 'Alle', past: () => true },
  { id: 'open', naam: 'Niet gecontroleerd', past: (k) => !k.jaarGecontroleerd },
  { id: 'verdacht', naam: 'Verdacht', past: (k) => k.verdacht && !k.jaarGecontroleerd },
  { id: 'voorstel', naam: 'Ander jaar gevonden', past: heeftAnderVoorstel },
];

export default function SetDetail({ id }: { id: string }) {
  const bevestig = useBevestig();
  const [set, setSet] = useState<KaartSet | null | undefined>(undefined);
  const huidig = useRef<KaartSet | null>(null);
  const [categorieen, setCategorieen] = useState(STANDAARD_CATEGORIEEN);
  const [melding, setMelding] = useState<string | null>(pakMelding);
  const [fout, setFout] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('alle');
  const [zoekTekst, setZoekTekst] = useState('');
  const [opzoeken, setOpzoeken] = useState<{ gedaan: number; totaal: number; wacht: number } | null>(null);
  const stop = useRef<AbortController | null>(null);
  const [bijwerken, setBijwerken] = useState<string | null>(null);

  useEffect(() => {
    haalSet(id).then((s) => {
      huidig.current = s ?? null;
      setSet(s ?? null);
    });
    alleSets().then((sets) =>
      setCategorieen([...new Set([...STANDAARD_CATEGORIEEN, ...sets.map((s) => s.categorie)])]),
    );
    return () => stop.current?.abort();
  }, [id]);

  const wijzig = useCallback((fn: (s: KaartSet) => KaartSet) => {
    if (!huidig.current) return;
    const nieuw = { ...fn(huidig.current), gewijzigd: new Date().toISOString() };
    huidig.current = nieuw;
    setSet(nieuw);
    bewaarSet(nieuw).catch((e: Error) => setFout(`Opslaan mislukt: ${e.message}`));
  }, []);

  const wijzigKaart = useCallback(
    (kaartId: string, fn: (k: Kaart) => Kaart) =>
      wijzig((s) => ({ ...s, kaarten: s.kaarten.map((k) => (k.id === kaartId ? fn(k) : k)) })),
    [wijzig],
  );

  const verwijderKaart = useCallback(
    (kaartId: string) => wijzig((s) => ({ ...s, kaarten: s.kaarten.filter((k) => k.id !== kaartId) })),
    [wijzig],
  );

  const zoekJaren = useCallback(
    async (kaarten: Kaart[]) => {
      if (!kaarten.length) return;
      const ctrl = new AbortController();
      stop.current = ctrl;
      const signaal = ctrl.signal;
      setFout(null);
      const totaal = kaarten.length;
      setOpzoeken({ gedaan: 0, totaal, wacht: 0 });
      let drukInEenRij = 0;
      for (let i = 0; i < totaal && !signaal.aborted; i++) {
        try {
          const jaar =
            (await zoekJaar(kaarten[i], {
              signaal,
              bijWachten: (s) => setOpzoeken({ gedaan: i, totaal, wacht: s }),
            })) ?? 0;
          drukInEenRij = 0;
          const voorstel = { jaar, bron: 'musicbrainz' as const, opgezocht: new Date().toISOString() };
          wijzigKaart(kaarten[i].id, (k) => ({
            ...k,
            jaarVoorstel: voorstel,
            // Zelfde jaar als Spotify? Dan is dat een bevestiging uit een tweede bron.
            jaarGecontroleerd: k.jaarGecontroleerd || (jaar > 0 && jaar === k.jaar),
          }));
        } catch (e) {
          if (e instanceof AfgebrokenFout) break;
          // Bij een lange reeks blijven we het rustig proberen, met een minuut pauze.
          if (e instanceof DrukFout && totaal > 1 && ++drukInEenRij < 3) {
            setOpzoeken({ gedaan: i, totaal, wacht: 60 });
            try {
              await new Promise<void>((ok, fout) => {
                const t = setTimeout(ok, 60_000);
                signaal.addEventListener('abort', () => (clearTimeout(t), fout(new AfgebrokenFout())), { once: true });
              });
            } catch {
              break;
            }
            i--; // dezelfde kaart opnieuw
            continue;
          }
          setFout((e as Error).message);
          break;
        }
        setOpzoeken({ gedaan: i + 1, totaal, wacht: 0 });
      }
      if (stop.current === ctrl) stop.current = null;
      setOpzoeken(null);
    },
    [wijzigKaart],
  );

  const zoekEen = useCallback((k: Kaart) => zoekJaren([k]), [zoekJaren]);

  const zichtbaar = useMemo(() => {
    if (!set) return [];
    const past = FILTERS.find((f) => f.id === filter)!.past;
    const z = zoekTekst.trim().toLowerCase();
    return set.kaarten.filter(
      (k) =>
        past(k) &&
        (!z || k.titel.toLowerCase().includes(z) || k.artiest.toLowerCase().includes(z) || k.id.includes(z)),
    );
  }, [set, filter, zoekTekst]);

  if (set === undefined) return <div className="laden">Laden…</div>;
  if (set === null) {
    return (
      <main className="scherm">
        <button className="terug" onClick={() => ga('/sets')}>
          ← Kaartsets
        </button>
        <div className="melding fout">Deze set bestaat niet (meer).</div>
      </main>
    );
  }

  const open = set.kaarten.filter((k) => !k.jaarGecontroleerd);
  const nogNietOpgezocht = open
    .filter((k) => !k.jaarVoorstel)
    .sort((a, b) => Number(b.verdacht) - Number(a.verdacht));
  const voorstellen = set.kaarten.filter(heeftAnderVoorstel);

  async function werkBij() {
    if (!set?.bronPlaylist) return;
    if (!isIngelogd()) return setFout('Log eerst in bij Spotify (op het startscherm).');
    setFout(null);
    setBijwerken('Playlist ophalen…');
    try {
      const pl = await haalPlaylist(set.bronPlaylist, (n, t) => setBijwerken(`${n} van ${t} opgehaald…`));
      const uitkomst = voegTracksToe(huidig.current!, pl.tracks);
      if (uitkomst.toegevoegd) wijzig(() => uitkomst.set);
      setMelding(
        uitkomst.toegevoegd
          ? `${uitkomst.toegevoegd} nieuwe kaarten toegevoegd.`
          : 'Geen nieuwe nummers in de playlist gevonden.',
      );
    } catch (e) {
      setFout((e as Error).message);
    } finally {
      setBijwerken(null);
    }
  }

  async function verwijderDezeSet() {
    if (!set) return;
    const ok = await bevestig({
      titel: `Set “${set.naam}” verwijderen?`,
      tekst: `Alle ${set.kaarten.length} kaarten worden van dit toestel gewist. Dit kan niet ongedaan worden gemaakt. Maak eventueel eerst een export.`,
      ja: 'Set verwijderen',
      gevaarlijk: true,
    });
    if (!ok) return;
    await verwijderSet(set.id);
    ga('/sets', true);
  }

  return (
    <main className="scherm">
      <button className="terug" onClick={() => ga('/sets')}>
        ← Kaartsets
      </button>

      <header className="setkop" style={{ borderLeftColor: set.kleur ?? 'var(--rand)' }}>
        <h1 className="paginatitel">{set.naam}</h1>
        <span className="klein-tekst">
          {set.categorie} · {setOmschrijving(set)} · code “{set.id}”
        </span>
      </header>

      <div role="status">{melding && <div className="melding info">{melding}</div>}</div>
      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      <details className="kaart">
        <summary>
          <strong>Set bewerken</strong>
        </summary>
        <div className="knoppen" style={{ marginTop: 14 }}>
          <label>
            <span className="label">Naam</span>
            <input
              type="text"
              name="setnaam"
              defaultValue={set.naam}
              maxLength={80}
              autoComplete="off"
              enterKeyHint="done"
              onBlur={(e) => e.target.value.trim() && wijzig((s) => ({ ...s, naam: e.target.value.trim() }))}
              onKeyDown={enterBevestigt}
            />
          </label>
          <CategorieKeuze
            waarde={set.categorie}
            opties={categorieen}
            bijWijziging={(c) => wijzig((s) => ({ ...s, categorie: c }))}
          />
          <KleurKeuze waarde={set.kleur} bijWijziging={(k) => wijzig((s) => ({ ...s, kleur: k }))} />
          <div className="rij">
            <button className="knop secundair klein" onClick={() => exporteer(set, false)}>
              Exporteren
            </button>
            {kanDelen() && (
              <button className="knop secundair klein" onClick={() => exporteer(set, true)}>
                Delen
              </button>
            )}
          </div>
          {set.bronPlaylist && (
            <button className="knop secundair klein" onClick={werkBij} disabled={!!bijwerken}>
              {bijwerken ?? 'Nieuwe nummers uit de playlist toevoegen'}
            </button>
          )}
          <button className="knop secundair klein" onClick={() => ga(`/pdf/${encodeURIComponent(set.id)}`)}>
            PDF maken (kaarten printen)
          </button>
          <button className="knop secundair klein gevaar" onClick={verwijderDezeSet}>
            Set verwijderen
          </button>
        </div>
      </details>

      <section className="kaart">
        <h2>Jaartallen</h2>
        <p className="klein-tekst" style={{ marginTop: 0 }}>
          {open.length === 0
            ? 'Alle jaartallen zijn gecontroleerd.'
            : `${open.length} van ${set.kaarten.length} nog niet gecontroleerd. Pas het jaar aan of tik op ✓ als het klopt.`}
        </p>
        {opzoeken ? (
          <div className="knoppen">
            <label className="klein-tekst" htmlFor="opzoek-voortgang">
              Opzoeken bij MusicBrainz: {opzoeken.gedaan} van {opzoeken.totaal}
            </label>
            <progress id="opzoek-voortgang" max={opzoeken.totaal} value={opzoeken.gedaan} />
            <p className="klein-tekst" role="status" style={{ margin: 0 }}>
              {opzoeken.wacht >= 5 &&
                `MusicBrainz is even druk. Ik wacht ${opzoeken.wacht} seconden en probeer het dan opnieuw.`}
            </p>
            <button type="button" className="knop secundair klein" onClick={() => stop.current?.abort()}>
              Stoppen
            </button>
          </div>
        ) : (
          <div className="knoppen">
            {nogNietOpgezocht.length > 0 && (
              <button className="knop klein" onClick={() => zoekJaren(nogNietOpgezocht)}>
                Jaartallen opzoeken ({nogNietOpgezocht.length})
              </button>
            )}
            {voorstellen.length > 0 && (
              <button
                className="knop secundair klein"
                onClick={() =>
                  wijzig((s) => ({
                    ...s,
                    kaarten: s.kaarten.map((k) =>
                      heeftAnderVoorstel(k) ? { ...k, jaar: k.jaarVoorstel!.jaar, jaarGecontroleerd: true } : k,
                    ),
                  }))
                }
              >
                Alle gevonden jaren overnemen ({voorstellen.length})
              </button>
            )}
            {nogNietOpgezocht.length > 0 && (
              <p className="klein-tekst" style={{ margin: 0 }}>
                Zoekt het vroegste releasejaar op MusicBrainz (2 tot 4 seconden per nummer). Je bepaalt zelf
                of je het overneemt. Alleen artiest, titel en ISRC-code gaan naar MusicBrainz.
              </p>
            )}
          </div>
        )}
      </section>

      <search className="knoppen">
        <fieldset className="kale-groep chips">
          <legend className="visueel-verborgen">Welke kaarten tonen</legend>
          {FILTERS.map((f) => (
            <label key={f.id} className="chip">
              <input
                type="radio"
                name="kaartfilter"
                value={f.id}
                checked={filter === f.id}
                onChange={() => setFilter(f.id)}
                className="visueel-verborgen"
              />
              {f.naam} ({set.kaarten.filter(f.past).length})
            </label>
          ))}
        </fieldset>
        <label className="visueel-verborgen" htmlFor="kaart-zoeken">
          Zoek op titel, artiest of nummer
        </label>
        <input
          id="kaart-zoeken"
          name="zoeken"
          type="search"
          placeholder="Zoek op titel, artiest of nummer"
          value={zoekTekst}
          onChange={(e) => setZoekTekst(e.target.value)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
        />
      </search>

      <ul className="kaartlijst">
        {zichtbaar.map((k) => (
          <KaartRij
            key={k.id}
            kaart={k}
            wijzig={wijzigKaart}
            verwijder={verwijderKaart}
            zoekJaar={zoekEen}
            zoektAl={!!opzoeken}
          />
        ))}
      </ul>
      {zichtbaar.length === 0 && <p className="klein-tekst">Geen kaarten in deze selectie.</p>}
    </main>
  );
}
