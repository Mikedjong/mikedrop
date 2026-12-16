// Spelen: kies een modus, de sets waaruit getrokken wordt, en de spelers.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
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
import { kleurVar, SPELERKLEUREN, type Neon } from '../onderdelen/kleuren';

/** Checkbox voor een hele categorie: aan, uit of "deels" (indeterminate). */
export function CategorieVink({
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

/** De vier stappen van "Zonder kaarten", elk met een eigen kleur. */
const STAPPEN: { titel: string; uitleg: string; kleur: Neon }[] = [
  { titel: 'Nummers', uitleg: 'Uit welke sets komen de nummers? Tik een hele categorie aan of losse sets.', kleur: 'violet' },
  { titel: 'Spelvorm', uitleg: 'Speelt ieder voor zich, of in teams?', kleur: 'blauw' },
  { titel: 'Spelers', uitleg: '', kleur: 'cyaan' },
  { titel: 'Regels', uitleg: 'Wanneer win je, en wat mag er tijdens het spel?', kleur: 'goud' },
];

/** Grenzen van de getallen bij de regels. */
const GRENS = { doelKaarten: [3, 30], doelMunten: [1, 30], startJokers: [0, 5] } as const;
type Getal = keyof typeof GRENS;

/** Hoeveel stappen er in deze sessie vooruit zijn gezet: dan kan "Terug" gewoon history.back(). */
let stappenGezet = 0;

export const SetIcoon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="3" y="5" width="13" height="16" rx="2" />
    <path d="M8 3h11a2 2 0 0 1 2 2v13" />
  </svg>
);

export default function Spelen({ stap }: { stap: number }) {
  const bevestig = useBevestig();
  const formId = useId();
  const kopRef = useRef<HTMLHeadingElement>(null);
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

  // Nieuwe stap: focus naar de kop, zodat schermlezers horen waar je bent (forms: multi-page).
  useEffect(() => {
    if (stap === 0) stappenGezet = 0;
    else kopRef.current?.focus({ preventScroll: true });
  }, [stap]);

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

  const pad = (n: number) => (n === 0 ? '/spelen' : `/spelen/${n}`);

  function naarStap(n: number) {
    setFout(null);
    stappenGezet++;
    ga(pad(n));
  }

  function terug() {
    setFout(null);
    if (stappenGezet > 0) {
      stappenGezet--;
      history.back();
    } else {
      // Rechtstreeks geopend (bijv. na herladen): geen eerdere stap in de geschiedenis.
      ga(pad(stap - 1), true, 'backward');
    }
  }

  const metTeams = modus === 'teams';
  const spelersMetNaam = () => namen.map((n) => ({ ...n, naam: n.naam.trim() })).filter((n) => n.naam);
  const teamNamen = teams.map(teamnaam);

  /** Controleert één stap. Geeft de foutmelding, of null als alles klopt. */
  function controleer(n: number): string | null {
    if (n === 1) return gekozen.size ? null : 'Kies eerst een of meer sets.';
    if (n === 3) {
      const spelers = spelersMetNaam();
      if (spelers.length < MIN_SPELERS) return `Vul minstens ${MIN_SPELERS} namen in.`;
      if (!metTeams && spelers.length > MAX_SPELERS) {
        return `Individueel kunnen maximaal ${MAX_SPELERS} spelers meedoen. Speel in teams of haal namen weg.`;
      }
      const dubbel = spelers.find((s, i) => spelers.findIndex((t) => t.naam.toLowerCase() === s.naam.toLowerCase()) !== i);
      if (dubbel) return `De naam "${dubbel.naam}" staat er twee keer in. Maak ze verschillend.`;
      if (metTeams) {
        const dubbelTeam = teamNamen.find((nm, i) => teamNamen.findIndex((m) => m.toLowerCase() === nm.toLowerCase()) !== i);
        if (dubbelTeam) return `Twee teams heten "${dubbelTeam}". Maak de teamnamen verschillend.`;
        const leden = teams.map((tm) => spelers.filter((s) => indeling[s.id] === tm.id));
        const leeg = leden.findIndex((l) => l.length === 0);
        if (leeg !== -1) return `Team ${teamNamen[leeg]} heeft nog geen spelers. Deel iemand in of haal het team weg.`;
        const vol = leden.findIndex((l) => l.length > MAX_LEDEN);
        if (vol !== -1) return `Team ${teamNamen[vol]} heeft meer dan ${MAX_LEDEN} spelers.`;
      }
    }
    if (n === 4) {
      const k = Number(getallen.doelKaarten);
      const m = Number(getallen.doelMunten);
      const j = Number(getallen.startJokers || 0);
      if (!Number.isInteger(k) || k < 3 || k > 30) return 'Kies een doel tussen 3 en 30 kaarten.';
      if (!Number.isInteger(m) || m < 1 || m > 30) return 'Kies een doel tussen 1 en 30 munten.';
      if (!Number.isInteger(j) || j > 5) return 'Kies 0 tot 5 startjokers.';
    }
    return null;
  }

  async function start() {
    // Eerst de eerdere stappen: klopt daar iets niet, dan terug naar die stap.
    for (const n of [1, 3, 4]) {
      const f = controleer(n);
      if (!f) continue;
      if (n !== stap) ga(pad(n), true, 'backward');
      toonFout(f);
      return;
    }
    const setIds = [...gekozen];
    const spelers = spelersMetNaam();
    const sp = sets ? maakStapel(sets, setIds) : null;
    const teamLeden = teams.map((tm) => spelers.filter((s) => indeling[s.id] === tm.id));
    const deelnemers = metTeams ? teams.length : spelers.length;
    const doelKaarten = Number(getallen.doelKaarten);
    const doelMunten = Number(getallen.doelMunten);
    const startJokers = Number(getallen.startJokers || 0);
    const startkaarten = sp && trekKaarten(sp.kaarten, [], deelnemers);
    if (!startkaarten || sp.kaarten.length < deelnemers * 3) {
      return toonFout(
        `Er zitten te weinig nummers in deze sets voor zoveel ${metTeams ? 'teams' : 'spelers'}. Ga terug naar Nummers en kies meer sets.`,
      );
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
      eerstLeggen: true,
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
    stappenGezet = 0;
    ga('/spel');
  }

  function volgende() {
    const f = controleer(stap);
    if (f) return toonFout(f);
    if (stap < 4) naarStap(stap + 1);
    else void start();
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

  /** −/+ bij een getal, binnen de grenzen. */
  function pas(sleutel: Getal, stapje: number) {
    setFout(null);
    const [min, max] = GRENS[sleutel];
    setGetallen((g) => {
      const nu = Number(g[sleutel] || 0);
      return { ...g, [sleutel]: String(Math.min(max, Math.max(min, nu + stapje))) };
    });
  }

  if (!sets) return <div className="laden">Laden…</div>;

  // ---------- Stap 0: kies hoe je speelt ----------
  if (stap === 0) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/')}>
          ← Start
        </button>
        <h1 className="paginatitel">Spelen</h1>

        {lopend && !lopend.winnaar && (
          <section className="kaart knoppen verderkaart">
            <h2 className="paneelkop">Spel bezig</h2>
            <p className="klein-tekst" style={{ margin: 0 }}>
              {lopend.spelers.map((s) => `${naamVan(s)} (${s.tijdlijn.length})`).join(' · ')}
            </p>
            <button type="button" className="knop groot" onClick={() => ga('/spel')}>
              Verder spelen
            </button>
          </section>
        )}

        <nav className="modustegels" aria-label="Hoe spelen jullie?">
          <button
            type="button"
            className="modustegel"
            style={{ '--k': kleurVar('oranje') } as CSSProperties}
            onClick={() => (sets.length ? naarStap(1) : ga('/sets'))}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <strong>{lopend && !lopend.winnaar ? 'Nieuw spel zonder kaarten' : 'Zonder kaarten'}</strong>
            <span className="klein-tekst">De app trekt de nummers en houdt tijdlijnen, munten en jokers bij.</span>
          </button>
          <button
            type="button"
            className="modustegel"
            style={{ '--k': kleurVar('cyaan') } as CSSProperties}
            onClick={() => ga('/scan')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M4 7h3l2-3h6l2 3h3v12H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            <strong>Met kaarten (QR)</strong>
            <span className="klein-tekst">Scan geprinte kaarten. De stand houden jullie zelf bij.</span>
          </button>
          <button
            type="button"
            className="modustegel"
            style={{ '--k': kleurVar('lime') } as CSSProperties}
            onClick={() => ga('/tournee/instellen/1')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M4 19c3-6 6 2 9-4s5-9 7-10" />
              <circle cx="4" cy="19" r="2" />
              <circle cx="20" cy="5" r="2" />
            </svg>
            <strong>Tournee</strong>
            <span className="klein-tekst">Nieuw, in opbouw: gooi, reis over de tourkaart en verzamel gouden platen.</span>
          </button>
        </nav>

        {sets.length === 0 && (
          <div className="melding info">
            Je hebt nog geen kaartsets. Zonder kaarten spelen kan pas als je een set hebt gemaakt.
          </div>
        )}
      </main>
    );
  }

  // ---------- Stap 1 tot 4: zonder kaarten ----------
  const S = STAPPEN[stap - 1];
  const ingevuld = namen.filter((n) => n.naam.trim()).length;
  const maxNamen = metTeams ? MAX_NAMEN : MAX_SPELERS;
  const uitleg =
    stap === 3
      ? metTeams
        ? 'Geef de teams een naam en deel de spelers in. De teams zijn om de beurt; binnen een team wisselt wie de kaart legt.'
        : 'In deze volgorde zijn jullie aan de beurt. Iedereen begint met één open kaart.'
      : S.uitleg;

  return (
    <main className="scherm opzet" style={{ '--stapkleur': kleurVar(S.kleur) } as CSSProperties}>
      <button type="button" className="terug" onClick={terug}>
        ← {stap === 1 ? 'Spelen' : STAPPEN[stap - 2].titel}
      </button>

      <nav aria-label="Voortgang">
        <ol className="stappenbalk">
          {STAPPEN.map((s, i) => (
            <li
              key={s.titel}
              className={i + 1 < stap ? 'klaar' : undefined}
              aria-current={i + 1 === stap ? 'step' : undefined}
              style={{ '--k': kleurVar(s.kleur) } as CSSProperties}
            >
              <span className="stapnr" aria-hidden="true">
                {i + 1 < stap ? '✓' : i + 1}
              </span>
              <span className="stapnaam">
                {s.titel}
                {i + 1 < stap && <span className="visueel-verborgen"> (klaar)</span>}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <form
        className="knoppen opzetformulier"
        aria-labelledby={`${formId}-kop`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          volgende();
        }}
      >
        <div>
          <h1 ref={kopRef} tabIndex={-1} id={`${formId}-kop`} className="stapkop">
            <span className="klein-tekst">Stap {stap} van 4</span>
            {S.titel}
          </h1>
          <p className="stapuitleg">{uitleg}</p>
        </div>

        {stap === 1 && (
          <>
            <button type="button" className="knop secundair klein" onClick={() => zet(sets.map((s) => s.id), true)}>
              Alles mixen
            </button>
            {perCategorie.map(([categorie, inCategorie]) => (
              <fieldset key={categorie} className="kaart setgroep">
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
            <p className="telpil" role="status">
              <SetIcoon />
              {stapel && gekozen.size > 0
                ? `${stapel.kaarten.length} nummers${stapel.dubbel ? ` · ${stapel.dubbel} dubbel overgeslagen` : ''}${
                    stapel.zonderJaar ? ` · ${stapel.zonderJaar} zonder jaartal overgeslagen` : ''
                  }`
                : 'Nog geen sets gekozen'}
            </p>
          </>
        )}

        {stap === 2 && (
          <fieldset className="kale-groep modustegels">
            <legend className="visueel-verborgen">Spelvorm</legend>
            {(
              [
                ['individueel', 'Individueel', `Ieder een eigen tijdlijn, ${MIN_SPELERS} tot ${MAX_SPELERS} spelers.`, 'roze'],
                ['teams', 'Teams', `${MIN_TEAMS} tot ${MAX_TEAMS} teams, elk één tijdlijn. Samen overleggen.`, 'cyaan'],
              ] as const
            ).map(([waarde, naam, tekst, kleur]) => (
              <label key={waarde} className="modustegel" style={{ '--k': kleurVar(kleur) } as CSSProperties}>
                <input
                  type="radio"
                  className="visueel-verborgen"
                  name="modus"
                  value={waarde}
                  checked={modus === waarde}
                  onChange={() => {
                    setFout(null);
                    setModus(waarde);
                  }}
                />
                {waarde === 'individueel' ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <circle cx="8" cy="9" r="3" />
                    <circle cx="16" cy="9" r="3" />
                    <path d="M2 20a6 6 0 0 1 12 0M10 20a6 6 0 0 1 12 0" />
                  </svg>
                )}
                <strong>{naam}</strong>
                <span className="klein-tekst">{tekst}</span>
              </label>
            ))}
          </fieldset>
        )}

        {stap === 3 && metTeams && (
          <fieldset className="kale-groep knoppen">
            <legend className="label">
              Teams ({teams.length} van max. {MAX_TEAMS})
            </legend>
            {teams.map((tm, i) => (
              <div key={tm.id} className={`spelerregel teamregel team-${tm.kleur}`}>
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

        {stap === 3 && (
          <fieldset className="kale-groep knoppen">
            <legend className="label">
              {metTeams ? 'Spelers indelen' : 'Spelers'} ({ingevuld} van max. {maxNamen})
            </legend>
            {metTeams && (
              <button type="button" className="knop secundair klein" onClick={verdeel}>
                Willekeurig verdelen
              </button>
            )}
            {namen.map((n, i) => (
              <div key={n.id} className={metTeams ? 'spelerblok' : undefined}>
                <div className="spelerregel">
                  {!metTeams && (
                    <span
                      className="spelerstip"
                      aria-hidden="true"
                      style={{ '--k': kleurVar(SPELERKLEUREN[i % SPELERKLEUREN.length]) } as CSSProperties}
                    />
                  )}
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
        )}

        {stap === 4 && (
          <>
            {(
              [
                ['doelKaarten', 'Winnen met', 'kaarten in je tijdlijn', 'roze'],
                ['doelMunten', 'Of winnen met', 'munten', 'goud'],
                ['startJokers', 'Iedereen begint met', metTeams ? 'jokers per team' : 'jokers', 'cyaan'],
              ] as const
            ).map(([sleutel, voor, na, kleur]) => (
              <div key={sleutel} className="kaart getalkaart" style={{ '--k': kleurVar(kleur) } as CSSProperties}>
                <label htmlFor={`${formId}-${sleutel}`}>
                  {voor} <span className="visueel-verborgen">… {na}</span>
                </label>
                <div className="stapper">
                  <button
                    type="button"
                    onClick={() => pas(sleutel, -1)}
                    aria-label={`${voor} ${na}: één minder`}
                    disabled={Number(getallen[sleutel] || 0) <= GRENS[sleutel][0]}
                  >
                    −
                  </button>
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
                  <button
                    type="button"
                    onClick={() => pas(sleutel, 1)}
                    aria-label={`${voor} ${na}: één meer`}
                    disabled={Number(getallen[sleutel] || 0) >= GRENS[sleutel][1]}
                  >
                    +
                  </button>
                </div>
                <span className="getal-na" aria-hidden="true">
                  {na}
                </span>
              </div>
            ))}
            <fieldset className="kaart kale-groep">
              <legend className="label">Wat mag er?</legend>
              {(
                [
                  ['openRonde', 'Open ronde', 'weet de speler artiest en titel niet, dan mogen de anderen raden'],
                  ['stelen', 'Mikester! (stelen)', 'met een munt een plek in de tijdlijn van een ander aanwijzen'],
                  ['mikeDrop', 'Mike Drop', 'exact jaar + artiest + titel geeft een joker'],
                  ['meerdereJokers', 'Meerdere jokers per beurt', 'anders maximaal één hint per beurt'],
                ] as const satisfies readonly (readonly [keyof SpelInstellingen, string, string])[]
              ).map(([sleutel, naam, tekst]) => (
                <label key={sleutel} className="keuze">
                  <input
                    type="checkbox"
                    name={sleutel}
                    checked={regels[sleutel]}
                    onChange={(e) => setRegels((r) => ({ ...r, [sleutel]: e.target.checked }))}
                  />
                  <span>
                    {naam}
                    <span className="klein-tekst"> · {tekst}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </>
        )}

        <div role="alert" ref={foutRef}>
          {fout && <div className="melding fout">{fout}</div>}
        </div>

        <div className="stapvoet">
          {stap === 4 && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {stapel?.kaarten.length ?? 0} nummers · {metTeams ? `${teams.length} teams` : `${ingevuld} spelers`}
            </p>
          )}
          <button type="submit" className="knop groot">
            {stap < 4 ? `Volgende: ${STAPPEN[stap].titel}` : 'Start spel'}
          </button>
        </div>
      </form>
    </main>
  );
}
