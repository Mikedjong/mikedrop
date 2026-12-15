// Spelen: kies een modus en (zonder kaarten) de sets waaruit getrokken wordt.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KaartSet } from '../data/model';
import { alleSets } from '../data/opslag';
import { isIngelogd } from '../spotify/auth';
import { maakStapel } from '../spel/stapel';
import { leesSpel, nieuwSpel } from '../spel/spelOpslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { ga } from '../router';
import { setOmschrijving } from './Kaartsets';

/** Checkbox voor een hele categorie: aan, uit of "deels" (indeterminate). */
function CategorieVink({
  naam,
  aantal,
  gekozen,
  bijWijziging,
}: {
  naam: string;
  aantal: number;
  gekozen: number;
  bijWijziging: (aan: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = gekozen > 0 && gekozen < aantal;
  }, [gekozen, aantal]);
  return (
    <label className="keuze categorie">
      <input
        ref={ref}
        type="checkbox"
        name="categorie"
        value={naam}
        checked={gekozen === aantal}
        onChange={(e) => bijWijziging(e.target.checked)}
      />
      <span>
        <strong>{naam}</strong>
        <span className="klein-tekst"> · {aantal === 1 ? '1 set' : `alle ${aantal} sets`}</span>
      </span>
    </label>
  );
}

export default function Spelen() {
  const bevestig = useBevestig();
  const kopId = useId();
  const [sets, setSets] = useState<KaartSet[] | null>(null);
  const [gekozen, setGekozen] = useState<Set<string>>(() => new Set(leesSpel()?.setIds ?? []));
  const [fout, setFout] = useState<string | null>(null);
  const lopend = leesSpel();

  useEffect(() => {
    alleSets().then((alle) => {
      setSets(alle);
      // Alleen sets die nog bestaan.
      setGekozen((g) => new Set([...g].filter((id) => alle.some((s) => s.id === id))));
    });
  }, []);

  const perCategorie = useMemo(() => {
    const groepen = new Map<string, KaartSet[]>();
    for (const s of sets ?? []) groepen.set(s.categorie, [...(groepen.get(s.categorie) ?? []), s]);
    return [...groepen].sort(([a], [b]) => a.localeCompare(b, 'nl'));
  }, [sets]);

  const stapel = useMemo(() => (sets ? maakStapel(sets, gekozen) : null), [sets, gekozen]);

  function zet(ids: string[], aan: boolean) {
    setFout(null);
    setGekozen((g) => {
      const nieuw = new Set(g);
      for (const id of ids) {
        if (aan) nieuw.add(id);
        else nieuw.delete(id);
      }
      return nieuw;
    });
  }

  async function start(ids: string[]) {
    if (lopend?.gespeeld.length) {
      const ok = await bevestig({
        titel: 'Nieuw spel beginnen?',
        tekst: `Het huidige spel (${lopend.gespeeld.length} kaarten gespeeld) stopt. Alle kaarten doen weer mee.`,
        ja: 'Nieuw spel',
      });
      if (!ok) return;
    }
    nieuwSpel(ids);
    ga('/spel');
  }

  if (!isIngelogd()) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/')}>
          ← Start
        </button>
        <h1 className="paginatitel">Spelen</h1>
        <div className="melding info">Log eerst in bij Spotify (op het startscherm). Alleen jouw telefoon speelt de muziek af.</div>
      </main>
    );
  }

  if (!sets) return <div className="laden">Laden…</div>;

  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Spelen</h1>

      {lopend && lopend.gespeeld.length > 0 && (
        <section className="kaart knoppen">
          <h2 style={{ margin: 0 }}>Spel bezig</h2>
          <p className="klein-tekst" style={{ margin: 0 }}>
            {lopend.gespeeld.length} {lopend.gespeeld.length === 1 ? 'kaart' : 'kaarten'} gespeeld.
          </p>
          <button type="button" className="knop" onClick={() => ga('/spel')}>
            Verder spelen
          </button>
        </section>
      )}

      <section className="kaart knoppen">
        <h2 style={{ margin: 0 }}>Met kaarten (QR)</h2>
        <p className="klein-tekst" style={{ margin: 0 }}>
          Scan de geprinte kaarten. Komt in fase 5.
        </p>
      </section>

      {sets.length === 0 ? (
        <div className="melding info">
          Je hebt nog geen kaartsets.{' '}
          <button type="button" className="link-knop" onClick={() => ga('/sets')}>
            Maak eerst een set
          </button>
        </div>
      ) : (
        <form
          className="kaart knoppen"
          aria-labelledby={kopId}
          onSubmit={(e) => {
            e.preventDefault();
            if (!stapel?.kaarten.length) {
              setFout(gekozen.size ? 'In deze sets staan geen nummers met een jaartal.' : 'Kies eerst een of meer sets.');
              return;
            }
            start([...gekozen]);
          }}
        >
          <h2 id={kopId} style={{ margin: 0 }}>
            Zonder kaarten
          </h2>
          <p className="klein-tekst" style={{ margin: 0 }}>
            De app trekt willekeurig nummers uit de sets die je kiest.
          </p>

          <button type="button" className="knop secundair" onClick={() => start(sets.map((s) => s.id))}>
            Alles mixen
          </button>

          {perCategorie.map(([categorie, inCategorie]) => (
            <fieldset key={categorie} className="kale-groep setgroep">
              <legend className="visueel-verborgen">{categorie}</legend>
              <CategorieVink
                naam={categorie}
                aantal={inCategorie.length}
                gekozen={inCategorie.filter((s) => gekozen.has(s.id)).length}
                bijWijziging={(aan) => zet(inCategorie.map((s) => s.id), aan)}
              />
              {inCategorie.map((s) => (
                <label key={s.id} className="keuze">
                  <input
                    type="checkbox"
                    name="set"
                    value={s.id}
                    checked={gekozen.has(s.id)}
                    onChange={(e) => zet([s.id], e.target.checked)}
                  />
                  <span>
                    {s.naam}
                    <span className="klein-tekst"> · {setOmschrijving(s)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          ))}

          <p className="klein-tekst" role="status" style={{ margin: 0 }}>
            {stapel && gekozen.size > 0
              ? `${stapel.kaarten.length} nummers${stapel.dubbel ? ` · ${stapel.dubbel} dubbel overgeslagen` : ''}${
                  stapel.zonderJaar ? ` · ${stapel.zonderJaar} zonder jaartal overgeslagen` : ''
                }`
              : 'Kies een of meer sets.'}
          </p>
          <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
          <button type="submit" className="knop">
            Start spel
          </button>
        </form>
      )}
    </main>
  );
}
