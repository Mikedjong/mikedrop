// Spelen: kies een modus, de sets waaruit getrokken wordt, en de spelers.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KaartSet } from '../data/model';
import { alleSets, bewaarSpelActies, leesSpelActies } from '../data/opslag';
import { isIngelogd } from '../spotify/auth';
import { maakStapel, naarKaartInfo, trekKaarten } from '../spel/stapel';
import { MAX_SPELERS, MIN_SPELERS, speelAf, type Actie, type SpelInstellingen, type Toestand } from '../spel/motor';
import {
  bewaarSpelersnamen,
  bewaarSpelregels,
  leesSpelersnamen,
  leesSpelregels,
  ruimOudSpelOp,
} from '../spel/spelOpslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { enterBevestigt } from '../onderdelen/toetsen';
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

const nieuweId = () => crypto.randomUUID().slice(0, 8);

export default function Spelen() {
  const bevestig = useBevestig();
  const formId = useId();
  const [sets, setSets] = useState<KaartSet[] | null>(null);
  const [lopend, setLopend] = useState<Toestand | null>(null);
  const [gekozen, setGekozen] = useState<Set<string>>(new Set());
  const [namen, setNamen] = useState<{ id: string; naam: string }[]>(() => {
    const oud = leesSpelersnamen();
    const lijst = oud.length >= MIN_SPELERS ? oud : ['', ''];
    return lijst.map((naam) => ({ id: nieuweId(), naam }));
  });
  const [regels, setRegels] = useState(leesSpelregels);
  const [getallen, setGetallen] = useState(() => {
    const r = leesSpelregels();
    return { doelKaarten: String(r.doelKaarten), doelMunten: String(r.doelMunten), startJokers: String(r.startJokers) };
  });
  const [fout, setFout] = useState<string | null>(null);
  const foutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ruimOudSpelOp();
    Promise.all([alleSets(), leesSpelActies()]).then(([alle, acties]) => {
      setSets(alle);
      const t = acties ? speelAf(acties) : null;
      setLopend(t);
      // Dezelfde sets als het vorige spel, voor zover ze nog bestaan.
      if (t) setGekozen(new Set(t.setIds.filter((id) => alle.some((s) => s.id === id))));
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

  function toonFout(tekst: string) {
    setFout(tekst);
    requestAnimationFrame(() => foutRef.current?.scrollIntoView({ block: 'center' }));
  }

  async function start(setIds: string[]) {
    const spelers = namen.map((n) => ({ ...n, naam: n.naam.trim() })).filter((n) => n.naam);
    const sp = sets ? maakStapel(sets, setIds) : null;

    if (!setIds.length) return toonFout('Kies eerst een of meer sets.');
    if (spelers.length < MIN_SPELERS) return toonFout(`Vul minstens ${MIN_SPELERS} namen in.`);
    const dubbel = spelers.find((s, i) => spelers.findIndex((t) => t.naam.toLowerCase() === s.naam.toLowerCase()) !== i);
    if (dubbel) return toonFout(`De naam "${dubbel.naam}" staat er twee keer in. Maak ze verschillend.`);
    const doelKaarten = Number(getallen.doelKaarten);
    const doelMunten = Number(getallen.doelMunten);
    const startJokers = Number(getallen.startJokers || 0);
    if (!Number.isInteger(doelKaarten) || doelKaarten < 3 || doelKaarten > 30) {
      return toonFout('Kies een doel tussen 3 en 30 kaarten.');
    }
    if (!Number.isInteger(doelMunten) || doelMunten < 1 || doelMunten > 30) {
      return toonFout('Kies een doel tussen 1 en 30 munten.');
    }
    if (!Number.isInteger(startJokers) || startJokers > 5) return toonFout('Kies 0 tot 5 startjokers.');
    const startkaarten = sp && trekKaarten(sp.kaarten, [], spelers.length);
    if (!startkaarten || sp.kaarten.length < spelers.length * 3) {
      return toonFout('Er zitten te weinig nummers in deze sets voor zoveel spelers. Kies meer sets.');
    }

    if (lopend && !lopend.winnaar) {
      const ok = await bevestig({
        titel: 'Nieuw spel beginnen?',
        tekst: 'Het spel dat nu bezig is, stopt en wordt gewist.',
        ja: 'Nieuw spel',
      });
      if (!ok) return;
    }

    const actie: Actie = {
      type: 'start',
      setIds,
      instellingen: { ...regels, doelKaarten, doelMunten, startJokers },
      spelers: spelers.map((s, i) => ({ id: s.id, naam: s.naam, startkaart: naarKaartInfo(startkaarten[i]) })),
    };
    bewaarSpelersnamen(spelers.map((s) => s.naam));
    bewaarSpelregels({ ...regels, doelKaarten, doelMunten, startJokers });
    await bewaarSpelActies([actie]);
    ga('/spel');
  }

  if (!isIngelogd()) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/')}>
          ← Start
        </button>
        <h1 className="paginatitel">Spelen</h1>
        <div className="melding info">
          Log eerst in bij Spotify (op het startscherm). Alleen jouw telefoon speelt de muziek af.
        </div>
      </main>
    );
  }

  if (!sets) return <div className="laden">Laden…</div>;

  const ingevuld = namen.filter((n) => n.naam.trim()).length;

  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Spelen</h1>

      {lopend && !lopend.winnaar && (
        <section className="kaart knoppen">
          <h2 style={{ margin: 0 }}>Spel bezig</h2>
          <p className="klein-tekst" style={{ margin: 0 }}>
            {lopend.spelers.map((s) => `${s.naam} (${s.tijdlijn.length})`).join(' · ')}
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
          aria-labelledby={`${formId}-kop`}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            start([...gekozen]);
          }}
        >
          <h2 id={`${formId}-kop`} style={{ margin: 0 }}>
            Zonder kaarten
          </h2>

          <fieldset className="kale-groep knoppen">
            <legend className="label">1. Welke nummers?</legend>
            <button type="button" className="knop secundair klein" onClick={() => zet(sets.map((s) => s.id), true)}>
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
                : 'Nog geen sets gekozen.'}
            </p>
          </fieldset>

          <fieldset className="kale-groep knoppen">
            <legend className="label">2. Hoe spelen jullie?</legend>
            <label className="keuze">
              <input type="radio" name="modus" value="individueel" defaultChecked />
              <span>Individueel · ieder een eigen tijdlijn</span>
            </label>
            <label className="keuze">
              <input type="radio" name="modus" value="teams" disabled />
              <span>
                Teams <span className="klein-tekst">· komt in fase 4c</span>
              </span>
            </label>
          </fieldset>

          <fieldset className="kale-groep knoppen">
            <legend className="label">
              3. Spelers ({ingevuld} van max. {MAX_SPELERS})
            </legend>
            <p className="klein-tekst" style={{ margin: 0 }}>
              In deze volgorde zijn jullie aan de beurt. Iedereen begint met één open kaart.
            </p>
            {namen.map((n, i) => (
              <div key={n.id} className="spelerregel">
                <label className="visueel-verborgen" htmlFor={`${formId}-${n.id}`}>
                  Naam speler {i + 1}
                </label>
                <input
                  id={`${formId}-${n.id}`}
                  name="speler"
                  type="text"
                  value={n.naam}
                  placeholder={`Speler ${i + 1}`}
                  maxLength={20}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  onChange={(e) => {
                    setFout(null);
                    setNamen((lijst) => lijst.map((x) => (x.id === n.id ? { ...x, naam: e.target.value } : x)));
                  }}
                  onKeyDown={enterBevestigt}
                />
                {namen.length > MIN_SPELERS && (
                  <button
                    type="button"
                    className="knop secundair klein ikoonknop"
                    aria-label={`${n.naam || `Speler ${i + 1}`} weghalen`}
                    onClick={() => setNamen((lijst) => lijst.filter((x) => x.id !== n.id))}
                  >
                    <span aria-hidden="true">✕</span>
                  </button>
                )}
              </div>
            ))}
            {namen.length < MAX_SPELERS && (
              <button
                type="button"
                className="knop secundair klein"
                onClick={() => setNamen((lijst) => [...lijst, { id: nieuweId(), naam: '' }])}
              >
                + Speler
              </button>
            )}
          </fieldset>

          <fieldset className="kale-groep knoppen">
            <legend className="label">4. Spelregels</legend>
            {(
              [
                ['doelKaarten', 'Winnen met … kaarten in je tijdlijn'],
                ['doelMunten', 'Of winnen met … munten'],
                ['startJokers', 'Jokers per speler bij de start'],
              ] as const
            ).map(([sleutel, tekst]) => (
              <div key={sleutel} className="getalregel">
                <label htmlFor={`${formId}-${sleutel}`}>{tekst}</label>
                <input
                  id={`${formId}-${sleutel}`}
                  name={sleutel}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  autoComplete="off"
                  value={getallen[sleutel]}
                  onChange={(e) => {
                    setFout(null);
                    setGetallen((g) => ({ ...g, [sleutel]: e.target.value.replace(/\D/g, '') }));
                  }}
                  enterKeyHint="done"
                />
              </div>
            ))}
            {(
              [
                ['openRonde', 'Open ronde', 'weet de speler artiest en titel niet, dan mogen de anderen raden'],
                ['stelen', 'Mikester! (stelen)', 'met een munt een plek in de tijdlijn van een ander aanwijzen'],
                ['mikeDrop', 'Mike Drop', 'exact jaar + artiest + titel geeft een joker'],
                ['meerdereJokers', 'Meerdere jokers per beurt', 'anders maximaal één hint per beurt'],
              ] as const satisfies readonly (readonly [keyof SpelInstellingen, string, string])[]
            ).map(([sleutel, naam, uitleg]) => (
              <label key={sleutel} className="keuze">
                <input
                  type="checkbox"
                  name={sleutel}
                  checked={regels[sleutel]}
                  onChange={(e) => setRegels((r) => ({ ...r, [sleutel]: e.target.checked }))}
                />
                <span>
                  {naam}
                  <span className="klein-tekst"> · {uitleg}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div role="alert" ref={foutRef}>
            {fout && <div className="melding fout">{fout}</div>}
          </div>
          <button type="submit" className="knop">
            Start spel
          </button>
        </form>
      )}
    </main>
  );
}
