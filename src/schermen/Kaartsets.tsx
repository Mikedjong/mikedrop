// Overzicht van alle kaartsets, per categorie, plus nieuwe set en importeren.
import { useEffect, useRef, useState } from 'react';
import { alleSets, bewaarSet } from '../data/opslag';
import { jaarBereik, type KaartSet } from '../data/model';
import { leesSet } from '../data/uitwisselen';
import { maakSetId } from '../data/opschonen';
import { ga } from '../router';
import NieuweSet from './NieuweSet';

export function setOmschrijving(set: KaartSet): string {
  const bereik = jaarBereik(set);
  return `${set.kaarten.length} kaarten${bereik ? ` · ${bereik[0]}–${bereik[1]}` : ''}`;
}

export default function Kaartsets() {
  const [sets, setSets] = useState<KaartSet[] | null>(null);
  const [nieuw, setNieuw] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [conflict, setConflict] = useState<KaartSet | null>(null);
  const bestandInvoer = useRef<HTMLInputElement>(null);

  const laad = () => alleSets().then(setSets);
  useEffect(() => {
    laad();
  }, []);

  async function importeer(bestand: File) {
    setFout(null);
    try {
      const set = leesSet(await bestand.text());
      if (sets?.some((s) => s.id === set.id)) setConflict(set);
      else {
        await bewaarSet(set);
        ga(`/set/${set.id}`);
      }
    } catch (e) {
      setFout((e as Error).message);
    }
  }

  async function losConflictOp(vervangen: boolean) {
    if (!conflict) return;
    const set = vervangen
      ? conflict
      : {
          ...conflict,
          id: maakSetId(conflict.naam, sets?.map((s) => s.id) ?? []),
          naam: `${conflict.naam} (kopie)`,
        };
    await bewaarSet(set);
    setConflict(null);
    ga(`/set/${set.id}`);
  }

  const perCategorie = new Map<string, KaartSet[]>();
  for (const s of sets ?? []) {
    perCategorie.set(s.categorie, [...(perCategorie.get(s.categorie) ?? []), s]);
  }
  const categorieen = [...perCategorie.keys()].sort((a, b) => a.localeCompare(b, 'nl'));

  return (
    <main className="scherm">
      <button className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Kaartsets</h1>

      <div className="rij">
        <button className="knop klein" onClick={() => setNieuw(!nieuw)}>
          {nieuw ? 'Annuleren' : '+ Nieuwe set'}
        </button>
        <button className="knop secundair klein" onClick={() => bestandInvoer.current?.click()}>
          Set importeren
        </button>
        <input
          ref={bestandInvoer}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) importeer(f);
          }}
        />
      </div>

      {nieuw && <NieuweSet bestaandeSets={sets ?? []} />}

      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      {conflict && (
        <div className="melding info" role="group" aria-label="Set bestaat al">
          Er bestaat al een set met de code “{conflict.id}”. Wat wil je doen?
          <button className="knop klein" onClick={() => losConflictOp(true)}>
            Bestaande set vervangen
          </button>
          <button className="knop secundair klein" onClick={() => losConflictOp(false)}>
            Als nieuwe set toevoegen
          </button>
          <button className="knop secundair klein" onClick={() => setConflict(null)}>
            Annuleren
          </button>
        </div>
      )}

      {sets?.length === 0 && !nieuw && (
        <p className="klein-tekst">
          Nog geen kaartsets. Tik op “Nieuwe set” en plak de link van een van je eigen Spotify-playlists.
        </p>
      )}

      {categorieen.map((cat) => (
        <section key={cat}>
          <h2>{cat}</h2>
          <div className="knoppen">
            {perCategorie.get(cat)!.map((s) => {
              const open = s.kaarten.filter((k) => !k.jaarGecontroleerd).length;
              return (
                <button
                  key={s.id}
                  className="setkaart"
                  style={{ borderLeftColor: s.kleur ?? 'var(--rand)' }}
                  onClick={() => ga(`/set/${s.id}`)}
                >
                  <strong>{s.naam}</strong>
                  <span className="klein-tekst">{setOmschrijving(s)}</span>
                  {open > 0 && <span className="badge goud">{open} {open === 1 ? 'jaartal' : 'jaartallen'} nog niet gecontroleerd</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
