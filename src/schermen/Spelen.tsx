// Spelen: kies een modus, de sets waaruit getrokken wordt, en de spelers.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KaartSet } from '../data/model';
import { alleSets, bewaarSpelActies, leesSpelActies } from '../data/opslag';
import { isIngelogd } from '../spotify/auth';
import { maakStapel, naarKaartInfo, trekKaarten } from '../spel/stapel';
import {
  MAX_LEDEN,
  MAX_SPELERS,
  MAX_TEAMS,
  MIN_SPELERS,
  MIN_TEAMS,
  speelAf,
  TEAMKLEUREN,
  type Actie,
  type Modus,
  type SpelInstellingen,
  type TeamKleur,
  type Toestand,
} from '../spel/motor';
import {
  bewaarSpelersnamen,
  bewaarSpelregels,
  bewaarTeamVoorkeur,
  leesSpelersnamen,
  leesSpelregels,
  leesTeamVoorkeur,
  MAX_NAMEN,
  ruimOudSpelOp,
} from '../spel/spelOpslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { naamVan, schoneTeamnaam, TEAMSTIJL, TeamIcoon } from '../onderdelen/Team';
import { enterBevestigt } from '../onderdelen/toetsen';
import { ga } from '../router';
import { stopOnline } from '../online/useOnlineHost';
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

type Naam = { id: string; naam: string };
type TeamOpzet = { id: string; naam: string; kleur: TeamKleur };
/** Spelers-id → team-id. */
type Indeling = Record<string, string>;

const teamnaam = (tm: TeamOpzet) => schoneTeamnaam(tm.naam) || TEAMSTIJL[tm.kleur].naam;

/** Het team met de minste spelers (voor een nieuwe speler). */
function kleinsteTeam(teams: TeamOpzet[], indeling: Indeling, namen: Naam[]): string {
  const aantal = (id: string) => namen.filter((n) => indeling[n.id] === id).length;
  return teams.reduce((klein, tm) => (aantal(tm.id) < aantal(klein.id) ? tm : klein)).id;
}

/** Namen, teams en indeling van het vorige spel. */
function beginOpzet() {
  const oud = leesSpelersnamen();
  const v = leesTeamVoorkeur();
  const namen: Naam[] = (oud.length >= MIN_SPELERS ? oud : ['', '']).map((naam) => ({ id: nieuweId(), naam }));
  const teams: TeamOpzet[] = (
    v && v.teams.length >= MIN_TEAMS ? v.teams : TEAMKLEUREN.slice(0, 2).map((kleur) => ({ naam: '', kleur }))
  ).map((tm) => ({ id: nieuweId(), ...tm }));
  const indeling: Indeling = {};
  namen.forEach((n, i) => {
    const nr = v?.indeling[n.naam];
    indeling[n.id] = teams[typeof nr === 'number' && teams[nr] ? nr : i % teams.length].id;
  });
  return { modus: v?.modus ?? ('individueel' as Modus), namen, teams, indeling };
}

/** Eerlijk willekeurig schudden (Fisher–Yates met crypto). */
function geschud<T>(lijst: T[]): T[] {
  const kopie = [...lijst];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

export default function Spelen() {
  const bevestig = useBevestig();
  const formId = useId();
  const [sets, setSets] = useState<KaartSet[] | null>(null);
  const [lopend, setLopend] = useState<Toestand | null>(null);
  const [gekozen, setGekozen] = useState<Set<string>>(new Set());
  const [begin] = useState(beginOpzet);
  const [modus, setModus] = useState<Modus>(begin.modus);
  const [namen, setNamen] = useState<Naam[]>(begin.namen);
  const [teams, setTeams] = useState<TeamOpzet[]>(begin.teams);
  const [indeling, setIndeling] = useState<Indeling>(begin.indeling);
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

    const metTeams = modus === 'teams';

    if (!setIds.length) return toonFout('Kies eerst een of meer sets.');
    if (spelers.length < MIN_SPELERS) return toonFout(`Vul minstens ${MIN_SPELERS} namen in.`);
    if (!metTeams && spelers.length > MAX_SPELERS) {
      return toonFout(`Individueel kunnen maximaal ${MAX_SPELERS} spelers meedoen. Speel in teams of haal namen weg.`);
    }
    const dubbel = spelers.find((s, i) => spelers.findIndex((t) => t.naam.toLowerCase() === s.naam.toLowerCase()) !== i);
    if (dubbel) return toonFout(`De naam "${dubbel.naam}" staat er twee keer in. Maak ze verschillend.`);
    const teamNamen = teams.map(teamnaam);
    const teamLeden = teams.map((tm) => spelers.filter((s) => indeling[s.id] === tm.id));
    if (metTeams) {
      const dubbelTeam = teamNamen.find((n, i) => teamNamen.findIndex((m) => m.toLowerCase() === n.toLowerCase()) !== i);
      if (dubbelTeam) return toonFout(`Twee teams heten "${dubbelTeam}". Maak de teamnamen verschillend.`);
      const leeg = teamLeden.findIndex((l) => l.length === 0);
      if (leeg !== -1) return toonFout(`Team ${teamNamen[leeg]} heeft nog geen spelers. Deel iemand in of haal het team weg.`);
      const vol = teamLeden.findIndex((l) => l.length > MAX_LEDEN);
      if (vol !== -1) return toonFout(`Team ${teamNamen[vol]} heeft meer dan ${MAX_LEDEN} spelers.`);
    }
    const deelnemers = metTeams ? teams.length : spelers.length;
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
    const startkaarten = sp && trekKaarten(sp.kaarten, [], deelnemers);
    if (!startkaarten || sp.kaarten.length < deelnemers * 3) {
      return toonFout(`Er zitten te weinig nummers in deze sets voor zoveel ${metTeams ? 'teams' : 'spelers'}. Kies meer sets.`);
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
      modus,
      setIds,
      instellingen: { ...regels, doelKaarten, doelMunten, startJokers },
      spelers: metTeams
        ? teams.map((tm, i) => ({
            id: tm.id,
            naam: teamNamen[i],
            kleur: tm.kleur,
            leden: teamLeden[i].map((s) => ({ id: s.id, naam: s.naam })),
            startkaart: naarKaartInfo(startkaarten[i]),
          }))
        : spelers.map((s, i) => ({ id: s.id, naam: s.naam, startkaart: naarKaartInfo(startkaarten[i]) })),
    };
    bewaarSpelersnamen(spelers.map((s) => s.naam));
    bewaarTeamVoorkeur({
      modus,
      teams: teams.map((tm) => ({ naam: schoneTeamnaam(tm.naam), kleur: tm.kleur })),
      indeling: Object.fromEntries(spelers.map((s) => [s.naam, teams.findIndex((tm) => tm.id === indeling[s.id])])),
    });
    bewaarSpelregels({ ...regels, doelKaarten, doelMunten, startJokers });
    await bewaarSpelActies([actie]);
    // Een eventueel online vorig spel weghalen: de gasten horen bij dat spel.
    void stopOnline();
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

  function voegNaamToe() {
    const id = nieuweId();
    setNamen((lijst) => [...lijst, { id, naam: '' }]);
    setIndeling((ind) => ({ ...ind, [id]: kleinsteTeam(teams, ind, namen) }));
  }

  function voegTeamToe() {
    const kleur = TEAMKLEUREN.find((k) => !teams.some((tm) => tm.kleur === k));
    if (kleur) setTeams((lijst) => [...lijst, { id: nieuweId(), naam: '', kleur }]);
  }

  function verwijderTeam(teamId: string) {
    const over = teams.filter((tm) => tm.id !== teamId);
    setTeams(over);
    // De spelers van dit team gaan naar de kleinste overgebleven teams.
    setIndeling((ind) => {
      const nieuw = { ...ind };
      for (const n of namen) if (nieuw[n.id] === teamId) nieuw[n.id] = kleinsteTeam(over, nieuw, namen);
      return nieuw;
    });
  }

  /** Iedereen met een naam willekeurig over de teams, zo gelijk mogelijk. */
  function verdeel() {
    setFout(null);
    const nieuw: Indeling = {};
    const metNaam = namen.filter((n) => n.naam.trim());
    const volgorde = geschud(teams);
    geschud(metNaam).forEach((n, i) => (nieuw[n.id] = volgorde[i % volgorde.length].id));
    for (const n of namen) nieuw[n.id] ??= kleinsteTeam(teams, nieuw, namen);
    setIndeling(nieuw);
  }

  if (!sets) return <div className="laden">Laden…</div>;

  const ingevuld = namen.filter((n) => n.naam.trim()).length;
  const metTeams = modus === 'teams';
  const maxNamen = metTeams ? MAX_NAMEN : MAX_SPELERS;
  const nr = (stap: number) => (metTeams || stap < 4 ? stap : stap - 1);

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
            {lopend.spelers.map((s) => `${naamVan(s)} (${s.tijdlijn.length})`).join(' · ')}
          </p>
          <button type="button" className="knop" onClick={() => ga('/spel')}>
            Verder spelen
          </button>
        </section>
      )}

      <section className="kaart knoppen">
        <h2 style={{ margin: 0 }}>Met kaarten (QR)</h2>
        <p className="klein-tekst" style={{ margin: 0 }}>
          Scan de QR-code op een geprinte kaart en het nummer begint. De stand houden jullie bij met de kaarten
          zelf.
        </p>
        <button type="button" className="knop" onClick={() => ga('/scan')}>
          Kaarten scannen
        </button>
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
            {(
              [
                ['individueel', 'Individueel', 'ieder een eigen tijdlijn, 2 tot 8 spelers'],
                ['teams', 'Teams', `2 tot ${MAX_TEAMS} teams, elk team één tijdlijn; samen overleggen`],
              ] as const
            ).map(([waarde, naam, uitleg]) => (
              <label key={waarde} className="keuze">
                <input
                  type="radio"
                  name="modus"
                  value={waarde}
                  checked={modus === waarde}
                  onChange={() => {
                    setFout(null);
                    setModus(waarde);
                  }}
                />
                <span>
                  {naam} <span className="klein-tekst">· {uitleg}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {metTeams && (
            <fieldset className="kale-groep knoppen">
              <legend className="label">
                3. Teams ({teams.length} van max. {MAX_TEAMS})
              </legend>
              <p className="klein-tekst" style={{ margin: 0 }}>
                In deze volgorde zijn de teams aan de beurt. Binnen een team wisselt elke beurt wie de kaart legt.
              </p>
              {teams.map((tm, i) => (
                <div key={tm.id} className="spelerregel">
                  <TeamIcoon kleur={tm.kleur} />
                  <label className="visueel-verborgen" htmlFor={`${formId}-${tm.id}`}>
                    Naam team {i + 1} ({TEAMSTIJL[tm.kleur].naam}, {TEAMSTIJL[tm.kleur].vorm})
                  </label>
                  <input
                    id={`${formId}-${tm.id}`}
                    name="team"
                    type="text"
                    value={tm.naam}
                    placeholder={`Team ${TEAMSTIJL[tm.kleur].naam}`}
                    maxLength={16}
                    autoComplete="off"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    onChange={(e) => {
                      setFout(null);
                      setTeams((lijst) => lijst.map((x) => (x.id === tm.id ? { ...x, naam: e.target.value } : x)));
                    }}
                    onKeyDown={enterBevestigt}
                  />
                  {teams.length > MIN_TEAMS && (
                    <button
                      type="button"
                      className="knop secundair klein ikoonknop"
                      aria-label={`Team ${teamnaam(tm)} weghalen`}
                      onClick={() => verwijderTeam(tm.id)}
                    >
                      <span aria-hidden="true">✕</span>
                    </button>
                  )}
                </div>
              ))}
              {teams.length < MAX_TEAMS && (
                <button type="button" className="knop secundair klein" onClick={voegTeamToe}>
                  + Team
                </button>
              )}
            </fieldset>
          )}

          <fieldset className="kale-groep knoppen">
            <legend className="label">
              {metTeams ? '4. Spelers indelen' : '3. Spelers'} ({ingevuld} van max. {maxNamen})
            </legend>
            <p className="klein-tekst" style={{ margin: 0 }}>
              {metTeams
                ? 'Tik bij elke speler zijn team aan, of verdeel willekeurig.'
                : 'In deze volgorde zijn jullie aan de beurt. Iedereen begint met één open kaart.'}
            </p>
            {metTeams && (
              <button type="button" className="knop secundair klein" onClick={verdeel}>
                Willekeurig verdelen
              </button>
            )}
            {namen.map((n, i) => (
              <div key={n.id} className={metTeams ? 'spelerblok' : undefined}>
                <div className="spelerregel">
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
                {metTeams && (
                  <fieldset className="kale-groep chips">
                    <legend className="visueel-verborgen">Team van {n.naam.trim() || `speler ${i + 1}`}</legend>
                    {teams.map((tm) => (
                      <label key={tm.id} className={`chip teamchip team-${tm.kleur}`}>
                        <input
                          type="radio"
                          className="visueel-verborgen"
                          name={`team-${n.id}`}
                          value={tm.id}
                          checked={indeling[n.id] === tm.id}
                          onChange={() => {
                            setFout(null);
                            setIndeling((ind) => ({ ...ind, [n.id]: tm.id }));
                          }}
                        />
                        <TeamIcoon kleur={tm.kleur} />
                        {teamnaam(tm)}
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>
            ))}
            {namen.length < maxNamen && (
              <button type="button" className="knop secundair klein" onClick={voegNaamToe}>
                + Speler
              </button>
            )}
          </fieldset>

          <fieldset className="kale-groep knoppen">
            <legend className="label">{nr(5)}. Spelregels</legend>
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
