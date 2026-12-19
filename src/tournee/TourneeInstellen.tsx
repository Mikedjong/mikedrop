// Tournee instellen in vier stappen: spelers, tourkaart, nummers en aantal rondes.
// Zelfde opbouw als "Zonder kaarten" (forms multi-page: elke stap een eigen
// adres, focus naar de stapkop).
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { alleSets, bewaarTourneeActies, leesTourneeActies } from '../data/opslag';
import type { KaartSet } from '../data/model';
import { maakStapel, naarKaartInfo, trekKaarten } from '../spel/stapel';
import { CategorieVink, SetIcoon } from '../schermen/Spelen';
import { setOmschrijving } from '../schermen/Kaartsets';
import { bewaarSpelersnamen, leesSpelersnamen } from '../spel/spelOpslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { enterBevestigt } from '../onderdelen/toetsen';
import { kleurVar, SPELERKLEUREN, type Neon } from '../onderdelen/kleuren';
import { ga } from '../router';
import { BORDEN, type BordId } from './borden';
import { MAX_SPELERS, MIN_SPELERS, RONDE_KEUZES, speelAf, type Actie, type Toestand } from './motor';

const STAPPEN: { titel: string; uitleg: string; kleur: Neon }[] = [
  { titel: 'Spelers', uitleg: 'In deze volgorde zijn jullie aan de beurt. Geef de telefoon door aan wie moet gooien.', kleur: 'cyaan' },
  { titel: 'Tourkaart', uitleg: 'Waar gaat de tour heen?', kleur: 'violet' },
  { titel: 'Nummers', uitleg: 'Uit welke sets komen de nummers op de muziekvakken? Tik een hele categorie aan of losse sets.', kleur: 'roze' },
  { titel: 'Rondes', uitleg: 'Hoe lang duurt de tour? Na de laatste ronde wint wie de meeste gouden platen heeft.', kleur: 'goud' },
];

/** Tourkaarten die nog gebouwd worden (stap T6). */
const LATER = [
  { naam: 'Festivalterrein', moeilijkheid: 'Gemiddeld', tekst: '56 vakken · backstage-route · 6 plekken met een eigen regel.' },
  { naam: 'Wereldtournee', moeilijkheid: 'Moeilijk', tekst: '72 vakken in 4 steden · 2 vluchten · veel valstrikken.' },
];

/** Ongeveer hoeveel nummers een tour gebruikt (muziekvakken, karaoke, duels, en minigames: gemiddeld 5/3 per ronde). */
export const nodigeNummers = (spelers: number, rondes: number, minigames = true) =>
  Math.ceil(spelers * rondes * 0.5) + spelers + (minigames ? Math.ceil((rondes * 5) / 3) : 0);

type Naam = { id: number; naam: string };
let volgendId = 0;
let stappenGezet = 0;

function beginNamen(): Naam[] {
  const namen = leesSpelersnamen().slice(0, MAX_SPELERS);
  while (namen.length < MIN_SPELERS) namen.push('');
  return namen.map((naam) => ({ id: volgendId++, naam }));
}

const TourIcoon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M4 19c3-6 6 2 9-4s5-9 7-10" />
    <circle cx="4" cy="19" r="2" />
    <circle cx="20" cy="5" r="2" />
  </svg>
);

export default function TourneeInstellen({ stap }: { stap: number }) {
  const bevestig = useBevestig();
  const formId = useId();
  const kopRef = useRef<HTMLHeadingElement>(null);
  const foutRef = useRef<HTMLDivElement>(null);
  const [lopend, setLopend] = useState<Toestand | null | undefined>(undefined);
  const [namen, setNamen] = useState<Naam[]>(beginNamen);
  const [bord, setBord] = useState<BordId>('kroeg');
  const [rondes, setRondes] = useState<number>(15);
  const [minigames, setMinigames] = useState(true);
  const [fout, setFout] = useState<string | null>(null);
  const [sets, setSets] = useState<KaartSet[] | null>(null);
  const [gekozen, setGekozen] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([alleSets(), leesTourneeActies()]).then(([alle, a]) => {
      const t = a ? speelAf(a) : null;
      setSets(alle);
      setLopend(t);
      // Dezelfde sets als de vorige tour.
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

  // Nieuwe stap: focus naar de kop, zodat schermlezers horen waar je bent (niet bij het openen).
  const eerste = useRef(true);
  useEffect(() => {
    if (eerste.current) eerste.current = false;
    else kopRef.current?.focus({ preventScroll: true });
  }, [stap]);

  const ingevuld = namen.map((n) => n.naam.trim()).filter(Boolean);
  const S = STAPPEN[stap - 1];

  function toonFout(tekst: string) {
    setFout(tekst);
    requestAnimationFrame(() => foutRef.current?.scrollIntoView({ block: 'center' }));
  }

  function terug() {
    setFout(null);
    if (stappenGezet > 0) {
      stappenGezet--;
      history.back();
    } else {
      ga(stap === 1 ? '/spelen' : `/tournee/instellen/${stap - 1}`, true, 'backward');
    }
  }

  async function volgende() {
    if (stap === 1) {
      if (ingevuld.length < MIN_SPELERS) return toonFout(`Vul minstens ${MIN_SPELERS} namen in.`);
      const dubbel = ingevuld.find((n, i) => ingevuld.findIndex((m) => m.toLowerCase() === n.toLowerCase()) !== i);
      if (dubbel) return toonFout(`De naam "${dubbel}" staat er twee keer in. Maak ze verschillend, bijvoorbeeld met een letter erachter.`);
    }
    if (stap === 3) {
      if (!stapel || gekozen.size === 0) return toonFout('Kies minstens één set.');
      if (stapel.kaarten.length < ingevuld.length + 5)
        return toonFout(`Er zijn te weinig nummers: kies meer sets (minstens ${ingevuld.length + 5}).`);
    }
    if (stap < 4) {
      setFout(null);
      stappenGezet++;
      ga(`/tournee/instellen/${stap + 1}`);
      return;
    }
    if (lopend && lopend.fase.soort !== 'einde') {
      const ok = await bevestig({
        titel: 'Nieuwe tour beginnen?',
        tekst: 'De tour die nog bezig is, stopt dan. Die kun je niet meer verder spelen.',
        ja: 'Nieuwe tour',
        gevaarlijk: true,
      });
      if (!ok) return;
    }
    const startKaarten = stapel ? trekKaarten(stapel.kaarten, [], ingevuld.length) : null;
    if (!startKaarten) return toonFout('Er zijn te weinig nummers. Ga terug en kies meer sets.');
    const start: Actie = {
      type: 'start',
      bord,
      namen: ingevuld,
      rondes,
      minigames,
      winkel: true,
      setIds: [...gekozen],
      startKaarten: startKaarten.map(naarKaartInfo),
    };
    if (!speelAf([start])) return toonFout('Dit lukt niet: controleer de namen.');
    bewaarSpelersnamen(ingevuld);
    await bewaarTourneeActies([start]);
    stappenGezet = 0;
    ga('/tournee', true);
  }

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
          void volgende();
        }}
      >
        <div>
          <h1 ref={kopRef} tabIndex={-1} id={`${formId}-kop`} className="stapkop">
            <span className="klein-tekst">Tournee · stap {stap} van 4</span>
            {S.titel}
          </h1>
          <p className="stapuitleg">{S.uitleg}</p>
        </div>

        {stap === 1 && lopend && lopend.fase.soort !== 'einde' && (
          <section className="kaart knoppen verderkaart">
            <h2 className="paneelkop">Tour bezig</h2>
            <p className="klein-tekst" style={{ margin: 0 }}>
              {BORDEN[lopend.bordId].naam} · ronde {lopend.ronde} van {lopend.rondes} ·{' '}
              {lopend.spelers.map((s) => s.naam).join(', ')}
            </p>
            <button type="button" className="knop groot" onClick={() => ga('/tournee')}>
              Verder spelen
            </button>
          </section>
        )}

        {stap === 1 && (
          <fieldset className="kale-groep knoppen">
            <legend className="label">
              Spelers ({ingevuld.length} van max. {MAX_SPELERS})
            </legend>
            {namen.map((n, i) => (
              <div key={n.id} className="spelerregel">
                <span
                  className="spelerstip"
                  aria-hidden="true"
                  style={{ '--k': kleurVar(SPELERKLEUREN[i % SPELERKLEUREN.length]) } as CSSProperties}
                />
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
                onClick={() => setNamen((lijst) => [...lijst, { id: volgendId++, naam: '' }])}
              >
                + Speler
              </button>
            )}
          </fieldset>
        )}

        {stap === 2 && (
          <fieldset className="kale-groep modustegels">
            <legend className="visueel-verborgen">Tourkaart</legend>
            {Object.values(BORDEN).map((b) => (
              <label key={b.id} className="modustegel" style={{ '--k': kleurVar('groen') } as CSSProperties}>
                <input
                  type="radio"
                  className="visueel-verborgen"
                  name="bord"
                  value={b.id}
                  checked={bord === b.id}
                  onChange={() => setBord(b.id)}
                />
                <TourIcoon />
                <strong>
                  {b.naam} <span className="moeilijkheid">{b.moeilijkheid}</span>
                </strong>
                <span className="klein-tekst">
                  {b.vakken.length - 6} vakken · kortere route over de dansvloer · gouden plaat {b.plaatPrijs} munten.
                </span>
              </label>
            ))}
            {LATER.map((b) => (
              <label key={b.naam} className="modustegel uit" style={{ '--k': 'var(--gedempt)' } as CSSProperties}>
                <input type="radio" className="visueel-verborgen" name="bord" value={b.naam} disabled />
                <TourIcoon />
                <strong>
                  {b.naam} <span className="moeilijkheid">{b.moeilijkheid}</span>
                </strong>
                <span className="klein-tekst">{b.tekst} Komt later.</span>
              </label>
            ))}
          </fieldset>
        )}

        {stap === 3 && sets?.length === 0 && (
          <div className="melding info knoppen">
            Je hebt nog geen kaartsets. Maak er eerst een van een Spotify-playlist.
            <button type="button" className="knop klein" onClick={() => ga('/sets')}>
              Naar Kaartsets
            </button>
          </div>
        )}

        {stap === 3 && sets && sets.length > 0 && (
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
              {stapel && gekozen.size > 0 ? `${stapel.kaarten.length} nummers` : 'Nog geen sets gekozen'}
            </p>
          </>
        )}

        {stap === 4 && (
          <fieldset className="kale-groep modustegels rondetegels">
            <legend className="visueel-verborgen">Aantal rondes</legend>
            {RONDE_KEUZES.map((n, i) => (
              <label key={n} className="modustegel" style={{ '--k': kleurVar((['cyaan', 'goud', 'roze'] as Neon[])[i]) } as CSSProperties}>
                <input
                  type="radio"
                  className="visueel-verborgen"
                  name="rondes"
                  value={n}
                  checked={rondes === n}
                  onChange={() => setRondes(n)}
                />
                <strong>{n} rondes</strong>
                <span className="klein-tekst">
                  {['Een kort potje', 'De gewone lengte', 'Een lange avond'][i]} · ongeveer {nodigeNummers(ingevuld.length, n, minigames)} nummers
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {stap === 4 && (
          <label className="keuze">
            <input type="checkbox" name="minigames" checked={minigames} onChange={(e) => setMinigames(e.target.checked)} />
            <span>
              Minigame na elke ronde
              <span className="klein-tekst"> · de hele groep speelt mee om munten</span>
            </span>
          </label>
        )}

        <div role="alert" ref={foutRef}>
          {fout && <div className="melding fout">{fout}</div>}
        </div>

        <div className="stapvoet">
          {stap === 4 && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {BORDEN[bord].naam} · {ingevuld.length} spelers · {rondes} rondes{minigames ? ' met minigames' : ''} · {stapel?.kaarten.length ?? 0} nummers
            </p>
          )}
          {stap === 4 && stapel && stapel.kaarten.length < nodigeNummers(ingevuld.length, rondes, minigames) && (
            <p className="melding info" style={{ margin: 0 }}>
              Let op: deze tour gebruikt ongeveer {nodigeNummers(ingevuld.length, rondes, minigames)} nummers en je sets hebben er{' '}
              {stapel.kaarten.length}. Zijn ze op, dan doen de muziekvakken en minigames niets meer.
            </p>
          )}
          <button type="submit" className="knop groot">
            {stap < 4 ? `Volgende: ${STAPPEN[stap].titel}` : 'Start de tour'}
          </button>
        </div>
      </form>
    </main>
  );
}
