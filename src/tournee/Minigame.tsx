// De minigame na elke ronde: kiezen (een rad met de namen), het nummer of de
// fragmenten spelen, de antwoorden intikken (iedereen zegt het hardop) en de
// uitslag met de munten. Titel, artiest en jaar staan pas na het onthullen in de pagina.
import { useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import type { Instellingen } from '../spel/spelOpslag';
import { decenniumKleur, kleurVar } from '../onderdelen/kleuren';
import { spelerNeon } from './Bord';
import { juisteVolgorde, VOLGORDES, volgordeKlopt, volgordeTekst, zoekMinigame, SNELSTE, type MinigameId } from './minigames';
import { aantalJokers, type Fase, type Toestand } from './motor';
import { Jokers, Onthulling, SpelerKnoppen } from './Panelen';

type MinigameFase = Extract<Fase, { soort: 'minigame' }>;

const munten = (n: number) => `${n} ${n === 1 ? 'munt' : 'munten'}`;
const LETTERS = ['A', 'B', 'C'];
/** Kan de browser zelf tellen (sibling-index)? Anders zet de app de index. */
const SIBLING_INDEX = typeof CSS !== 'undefined' && CSS.supports('animation-delay: calc(sibling-index() * 0.1s)');
const index = (i: number): CSSProperties => (SIBLING_INDEX ? {} : ({ '--sibling-index': i + 1 } as CSSProperties));

export default function Minigame({
  t,
  fase: f,
  draait,
  genoegNummers,
  kanAfspelen,
  fragment,
  afspelen,
  voet,
  volgendeTekst,
  instellingen,
  bijJoker,
  keuzes,
  vanTelefoon,
  gebuzzd,
  bijKies,
  bijDraaien,
  bijStart,
  bijFragment,
  bijOnthul,
  bijWinnaar,
  bijOverslaan,
  bijVolgende,
}: {
  t: Toestand;
  fase: MinigameFase;
  /** Tijdens het draaien: de naam die nu op het rad staat. */
  draait: string | null;
  /** Genoeg nummers over voor deze minigame (of, zonder keuze, voor één minigame). */
  genoegNummers: boolean;
  kanAfspelen: boolean;
  fragment: number;
  /** De afspeelknoppen (pauze, +10 s, opnieuw). */
  afspelen: ReactNode;
  /** Meldingen en fouten onderaan het paneel. */
  voet: ReactNode;
  volgendeTekst: string;
  instellingen: Instellingen;
  /** Een speler zet een joker in voor een hint bij nummer `nr`. */
  bijJoker: (speler: string, hint: string, nr: number) => void;
  /** Bij het Theater: de minigames waaruit de speler zelf kiest. */
  keuzes: MinigameId[];
  /** Online: antwoorden die al van de telefoons binnen zijn. */
  vanTelefoon: Record<string, number>;
  /** Online bij Snelste vinger: wie als eerste drukte. */
  gebuzzd: string | null;
  bijKies: (id: MinigameId) => void;
  bijDraaien: () => void;
  bijStart: () => void;
  bijFragment: (i: number) => void;
  bijOnthul: (antwoorden: Record<string, number>) => void;
  bijWinnaar: (id: string | null) => void;
  bijOverslaan: () => void;
  bijVolgende: () => void;
}) {
  const id = useId();
  const spel = f.id ? zoekMinigame(f.id) : null;
  const naam = (pid: string) => t.spelers.find((s) => s.id === pid)?.naam ?? '';
  const overgeslagen = f.antwoorden !== null && !f.kaarten.length;
  // De ingetikte antwoorden blijven bewaard, ook na Ongedaan maken (zolang het dezelfde nummers zijn).
  const sleutel = f.kaarten.map((k) => k.sleutel).join();
  const [invoer, setInvoer] = useState<{ sleutel: string; waarden: Record<string, string> }>({ sleutel, waarden: {} });
  const waarden = invoer.sleutel === sleutel ? invoer.waarden : {};
  const zetWaarde = (pid: string, w: string) => setInvoer({ sleutel, waarden: { ...waarden, [pid]: w } });

  return (
    <section className="kaart beurtpaneel minigame knoppen" aria-labelledby={`${id}-kop`}>
      <p className="minigame-label">{f.extra ? 'Theater · extra minigame' : `Minigame · ronde ${t.ronde}`}</p>
      <h2 id={`${id}-kop`} className="minigame-naam">
        {spel ? spel.naam : 'Tijd voor een minigame!'}
      </h2>

      {/* 1. Kiezen: het rad. */}
      {!f.id && draait !== null && (
        <p className="minigame-rad" aria-hidden="true" key={draait}>
          {draait}
        </p>
      )}
      {!f.id && draait === null && !overgeslagen && (
        <>
          <p className="beurttekst">
            {f.extra
              ? `${t.spelers[t.aanBeurt].naam} staat bij het Theater en kiest een extra minigame. De hele groep speelt mee.`
              : 'Iedereen is geweest. De hele groep speelt mee om munten.'}
          </p>
          {genoegNummers && f.extra ? (
            keuzes.map((k) => (
              <button key={k} type="button" className="knop secundair" onClick={() => bijKies(k)}>
                {zoekMinigame(k)!.naam}
              </button>
            ))
          ) : genoegNummers ? (
            <button type="button" className="knop groot" onClick={bijDraaien}>
              Kies de minigame
            </button>
          ) : (
            <OverslaanKnop bijOverslaan={bijOverslaan} />
          )}
        </>
      )}

      {/* 2. Uitleg en starten. */}
      {spel && !f.kaarten.length && !overgeslagen && (
        <>
          <p className="beurttekst">{spel.uitleg}</p>
          {genoegNummers ? (
            <button type="button" className="knop groot" onClick={bijStart} disabled={!kanAfspelen}>
              {spel.nummers > 1 ? 'Start de fragmenten' : 'Speel het nummer'}
            </button>
          ) : (
            <OverslaanKnop bijOverslaan={bijOverslaan} />
          )}
        </>
      )}

      {/* 3. Luisteren en antwoorden. */}
      {spel && f.kaarten.length > 0 && f.antwoorden === null && (
        <>
          {afspelen}
          {f.id === 'sprint' && (
            <div className="fragmentknoppen" role="group" aria-label="Fragmenten">
              {f.kaarten.map((k, i) => (
                <button
                  key={k.sleutel}
                  type="button"
                  className="knop secundair fragmentknop"
                  aria-pressed={fragment === i}
                  onClick={() => bijFragment(i)}
                >
                  Fragment {LETTERS[i]}
                </button>
              ))}
            </div>
          )}
          <MinigameJokers t={t} fase={f} nr={f.id === 'sprint' ? fragment : 0} instellingen={instellingen} bijJoker={bijJoker} />
          {f.id === 'snelste' ? (
            <>
              <p className="beurttekst">Weet je het? Roep het meteen en zeg artiest en titel!</p>
              <button type="button" className="knop groot buzzerknop" onClick={() => bijOnthul({})}>
                Iemand weet het! Onthul
              </button>
            </>
          ) : (
            <Antwoorden
              t={t}
              soort={f.id === 'sprint' ? 'volgorde' : 'jaar'}
              vanTelefoon={vanTelefoon}
              waarden={waarden} bijWaarde={zetWaarde} bijOnthul={bijOnthul} />
          )}
        </>
      )}

      {/* 4. Uitslag. */}
      {overgeslagen && <p className="beurttekst">Er zijn geen nummers meer over: deze minigame valt af.</p>}

      {f.antwoorden !== null && f.kaarten.length > 0 && f.id === 'dichtst' && (
        <>
          <Onthulling kaart={f.kaarten[0]} />
          <ol className="mg-uitslag" aria-label="Uitslag">
            {Object.entries(f.antwoorden)
              .map(([pid, gok]) => ({ pid, gok, af: Math.abs(gok - f.kaarten[0].jaar) }))
              .sort((a, b) => a.af - b.af)
              .map(({ pid, gok, af }, i) => (
                <MgRij key={pid} t={t} pid={pid} plek={i} prijs={f.munten?.[pid] ?? 0}>
                  {gok} · {af === 0 ? 'precies goed!' : `${af} jaar ernaast`}
                </MgRij>
              ))}
          </ol>
        </>
      )}

      {f.antwoorden !== null && f.kaarten.length > 0 && f.id === 'snelste' && (
        <>
          <Onthulling kaart={f.kaarten[0]} />
          {f.munten === null ? (
            <>
              {gebuzzd && <p className="beurttekst">{naam(gebuzzd)} drukte als eerste op de telefoon.</p>}
              <p className="label">Wie had artiest en titel als eerste goed? (+{SNELSTE})</p>
              <SpelerKnoppen spelers={t.spelers} bijKiezen={(pid) => bijWinnaar(pid)} />
              <button type="button" className="knop secundair" onClick={() => bijWinnaar(null)}>
                Niemand
              </button>
            </>
          ) : (
            <p className="beurttekst">
              {Object.keys(f.munten).length
                ? `${naam(Object.keys(f.munten)[0])} was het snelst: ${munten(SNELSTE)}!`
                : 'Niemand had het goed. Geen munten deze keer.'}
            </p>
          )}
        </>
      )}

      {f.antwoorden !== null && f.kaarten.length > 0 && f.id === 'sprint' && (
        <>
          <ol className="mg-volgorde" aria-label="De goede volgorde, het oudste eerst">
            {VOLGORDES[juisteVolgorde(f.kaarten)].map((k, i) => (
              <li key={k} style={{ ...index(i), ...({ '--jaarkleur': kleurVar(decenniumKleur(f.kaarten[k].jaar)) } as CSSProperties) }}>
                <span className="mg-letter">{LETTERS[k]}</span>
                <strong className="mg-jaar">{f.kaarten[k].jaar}</strong>
                <span>
                  {f.kaarten[k].titel} <span className="klein-tekst">· {f.kaarten[k].artiest}</span>
                </span>
              </li>
            ))}
          </ol>
          <ol className="mg-uitslag" aria-label="Uitslag">
            {Object.entries(f.antwoorden).map(([pid, v], i) => (
              <MgRij key={pid} t={t} pid={pid} plek={i + 3} prijs={f.munten?.[pid] ?? 0}>
                {volgordeTekst(v)} · {volgordeKlopt(f.kaarten, v) ? 'goed' : 'fout'}
              </MgRij>
            ))}
          </ol>
        </>
      )}

      {f.munten !== null && (
        <button type="button" className="knop groot" onClick={bijVolgende}>
          {volgendeTekst}
        </button>
      )}

      {voet}
    </section>
  );
}

/**
 * Jokers bij een minigame: kies eerst wie, dan krijgt die de telefoon en kiest
 * een hint. "Klaar" verbergt de hint weer, zodat de anderen hem niet zien.
 */
function MinigameJokers({
  t,
  fase: f,
  nr,
  instellingen,
  bijJoker,
}: {
  t: Toestand;
  fase: MinigameFase;
  nr: number;
  instellingen: Instellingen;
  bijJoker: (speler: string, hint: string, nr: number) => void;
}) {
  const [wie, setWie] = useState<string | null>(null);
  const speler = t.spelers.find((s) => s.id === wie);
  const heeftIets = (id: string) => {
    const s = t.spelers.find((x) => x.id === id)!;
    return aantalJokers(s) > 0 || f.hints.some((h) => h.speler === id);
  };
  if (speler) {
    return (
      <div className="kaart paneel joker knoppen">
        <p className="beurttekst" role="status">
          Geef de telefoon aan <strong>{speler.naam}</strong>. De anderen kijken niet mee.
          {f.id === 'sprint' && ` De hint gaat over fragment ${LETTERS[nr]}.`}
        </p>
        <Jokers
          key={nr}
          kaart={f.kaarten[nr]}
          jokers={aantalJokers(speler)}
          hints={f.hints.filter((h) => h.speler === speler.id && h.nr === nr).map((h) => h.hint)}
          instellingen={instellingen}
          bijKiezen={(hint) => bijJoker(speler.id, hint, nr)}
        />
        <button type="button" className="knop secundair" onClick={() => setWie(null)}>
          Klaar, hints verbergen
        </button>
      </div>
    );
  }
  if (!t.spelers.some((s) => heeftIets(s.id))) return null;
  return (
    <details className="kaart paneel joker">
      <summary>Joker inzetten</summary>
      <p className="klein-tekst">Wie wil een hint? Alleen die speler krijgt hem te zien.</p>
      <SpelerKnoppen
        spelers={t.spelers}
        extra={(s) => `${aantalJokers(s)} ${aantalJokers(s) === 1 ? 'joker' : 'jokers'}`}
        uit={(s) => !heeftIets(s.id)}
        bijKiezen={setWie}
      />
    </details>
  );
}

function OverslaanKnop({ bijOverslaan }: { bijOverslaan: () => void }) {
  return (
    <>
      <p className="klein-tekst">Er zijn niet genoeg nummers meer over voor een minigame.</p>
      <button type="button" className="knop groot" onClick={bijOverslaan}>
        Minigame overslaan
      </button>
    </>
  );
}

/** Eén regel van de uitslag: naam, antwoord en de munten. */
function MgRij({ t, pid, plek, prijs, children }: { t: Toestand; pid: string; plek: number; prijs: number; children: ReactNode }) {
  const i = t.spelers.findIndex((s) => s.id === pid);
  return (
    <li className={prijs ? 'gewonnen' : undefined} style={{ ...index(plek), ...({ '--k': kleurVar(spelerNeon(Math.max(0, i))) } as CSSProperties) }}>
      <span className="mg-naam">{t.spelers[i]?.naam}</span>
      <span className="mg-antwoord">{children}</span>
      <span className="mg-prijs">{prijs ? `+${prijs}` : '0'}</span>
    </li>
  );
}

/**
 * Iedereen zegt zijn antwoord hardop; de host tikt het in. Bij "dichtst bij" een
 * jaartal, bij de sprint een volgorde (zes mogelijkheden: een keuzelijst).
 */
function Antwoorden({
  t,
  soort,
  vanTelefoon,
  waarden,
  bijWaarde,
  bijOnthul,
}: {
  t: Toestand;
  soort: 'jaar' | 'volgorde';
  vanTelefoon: Record<string, number>;
  waarden: Record<string, string>;
  bijWaarde: (pid: string, w: string) => void;
  bijOnthul: (antwoorden: Record<string, number>) => void;
}) {
  const id = useId();
  const [fout, setFout] = useState<{ pid: string; tekst: string } | null>(null);
  const velden = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});

  function verstuur(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const antwoorden: Record<string, number> = {};
    for (const s of t.spelers) {
      if (s.id in vanTelefoon) {
        antwoorden[s.id] = vanTelefoon[s.id];
        continue;
      }
      const w = (waarden[s.id] ?? '').trim();
      const n = Number(w);
      const goed = soort === 'jaar' ? /^\d{4}$/.test(w) && n >= 1900 && n <= 2100 : w !== '' && n >= 0 && n < VOLGORDES.length;
      if (!goed) {
        setFout({
          pid: s.id,
          tekst:
            soort === 'jaar' ? `Typ voor ${s.naam} een jaartal van vier cijfers, bijvoorbeeld 1984.` : `Kies een volgorde voor ${s.naam}.`,
        });
        velden.current[s.id]?.focus();
        return;
      }
      antwoorden[s.id] = n;
    }
    setFout(null);
    bijOnthul(antwoorden);
  }

  const wijzig = (pid: string, w: string) => {
    bijWaarde(pid, w);
    if (fout?.pid === pid) setFout(null);
  };

  return (
    <form className="mg-antwoorden" onSubmit={verstuur} noValidate aria-labelledby={`${id}-legend`}>
      <fieldset className="kale-groep">
        <legend id={`${id}-legend`} className="label">
          {soort === 'jaar' ? 'Iedereen zegt zijn jaartal hardop. Tik ze hier in.' : 'Iedereen zegt zijn volgorde hardop, het oudste eerst.'}
        </legend>
        {t.spelers.map((s, i) => {
          const veld = `${id}-${s.id}`;
          if (s.id in vanTelefoon) {
            return (
              <p key={s.id} className="mg-veld" style={{ '--k': kleurVar(spelerNeon(i)) } as CSSProperties}>
                <span>{s.naam}</span>
                <span className="klein-tekst">✓ binnen via de telefoon</span>
              </p>
            );
          }
          const metFout = fout?.pid === s.id;
          const gemeen = {
            id: veld,
            name: `antwoord-${s.id}`,
            required: true,
            value: waarden[s.id] ?? '',
            'aria-invalid': metFout ? true : undefined,
            'aria-describedby': metFout ? `${id}-fout` : undefined,
          } as const;
          return (
            <div key={s.id} className="mg-veld" style={{ '--k': kleurVar(spelerNeon(i)) } as CSSProperties}>
              <label htmlFor={veld}>{s.naam}</label>
              {soort === 'jaar' ? (
                <input
                  {...gemeen}
                  ref={(el) => {
                    velden.current[s.id] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint={i === t.spelers.length - 1 ? 'done' : 'next'}
                  onChange={(e) => wijzig(s.id, e.target.value)}
                />
              ) : (
                <select
                  {...gemeen}
                  ref={(el) => {
                    velden.current[s.id] = el;
                  }}
                  onChange={(e) => wijzig(s.id, e.target.value)}
                >
                  <option value="" disabled>
                    Kies…
                  </option>
                  {VOLGORDES.map((_, v) => (
                    <option key={v} value={v}>
                      {volgordeTekst(v)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </fieldset>
      <p id={`${id}-fout`} className="melding fout" hidden={!fout} aria-live="polite">
        {fout?.tekst}
      </p>
      <button type="submit" className="knop groot">
        Onthul
      </button>
    </form>
  );
}
