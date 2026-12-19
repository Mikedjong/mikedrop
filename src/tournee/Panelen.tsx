// Onderdelen van het beurtpaneel van Tournee: afspelen, het onthulde nummer,
// jokers, spelerknoppen, de korte stand bovenaan en het feest bij de gouden
// plaat. Alleen weergave; de logica zit in Tournee.tsx.
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { HINTS } from '../spel/hints';
import type { Instellingen } from '../spel/spelOpslag';
import { HintsTonen } from '../schermen/SpelOnderdelen';
import { beweging, Confetti, Equalizer, MuntIcoon, RollendJaar, Tel } from '../onderdelen/Effecten';
import { decenniumKleur, kleurVar, type Neon } from '../onderdelen/kleuren';
import { spelerNeon } from './Bord';
import type { KaartInfo } from './motor';

/** Grote afspeelknop met +10 s en Opnieuw. */
export function Afspelen({
  speelt,
  bezig,
  bijPauze,
  bijPlusTien,
  bijOpnieuw,
}: {
  speelt: boolean;
  bezig: boolean;
  bijPauze: () => void;
  bijPlusTien: () => void;
  bijOpnieuw: () => void;
}) {
  return (
    <div className="tour-afspelen">
      <div className="speelmidden speelzone">
        <Equalizer aan={speelt} kleuren={['violet', 'blauw', 'cyaan', 'lime', 'goud']} />
        <button type="button" className="speelknop" onClick={bijPauze} disabled={bezig} aria-label={speelt ? 'Pauze' : 'Afspelen'}>
          {speelt ? (
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <Equalizer aan={speelt} kleuren={['oranje', 'roze', 'violet', 'cyaan', 'blauw']} />
      </div>
      <div className="rij bedieningsrij">
        <button type="button" className="knop secundair klein" onClick={bijPlusTien} disabled={bezig}>
          +10 s
        </button>
        <button type="button" className="knop secundair klein" onClick={bijOpnieuw} disabled={bezig}>
          Opnieuw
        </button>
      </div>
    </div>
  );
}

/** Het omgedraaide nummer: jaar, titel en artiest (pas na het antwoord in de pagina). */
export function Onthulling({ kaart, uitslag }: { kaart: KaartInfo; uitslag?: { goed: boolean; tekst: string } }) {
  const id = useId();
  return (
    <section
      className="onthulling tour-onthulling"
      style={{ '--jaarkleur': kleurVar(decenniumKleur(kaart.jaar)) } as CSSProperties}
      aria-labelledby={`${uitslag ? `${id}-uitslag ` : ''}${id}-jaar ${id}-titel ${id}-artiest`}
    >
      {uitslag && (
        <p className={`uitslag ${uitslag.goed ? 'goed' : 'fout'}`} id={`${id}-uitslag`}>
          {uitslag.tekst}
        </p>
      )}
      <p className="onthul-jaar" id={`${id}-jaar`}>
        <RollendJaar jaar={kaart.jaar} />
      </p>
      <p className="onthul-titel" id={`${id}-titel`}>
        {kaart.titel}
      </p>
      <p className="onthul-artiest" id={`${id}-artiest`}>
        {kaart.artiest}
      </p>
    </section>
  );
}

/** Joker inzetten voor een hint, en de hints die al gekozen zijn. */
export function Jokers({
  kaart,
  jokers,
  hints,
  instellingen,
  bijKiezen,
}: {
  kaart: KaartInfo;
  jokers: number;
  hints: string[];
  instellingen: Instellingen;
  bijKiezen: (hint: string) => void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const beschikbaar = HINTS.filter((h) => !instellingen.hintsUit.includes(h.id) && !hints.includes(h.id));
  return (
    <>
      <HintsTonen kaart={kaart} hints={hints} instellingen={instellingen} />
      {jokers > 0 && beschikbaar.length > 0 && (
        <details className="kaart paneel joker" ref={ref}>
          <summary>
            Joker inzetten <span className="klein-tekst">· je hebt er {jokers}</span>
          </summary>
          <div className="knoppen">
            <p className="klein-tekst" style={{ margin: 0 }}>
              Kies een hint. Daarna is de joker op.
            </p>
            {beschikbaar.map((h) => (
              <button
                key={h.id}
                type="button"
                className="knop secundair hintknop"
                onClick={() => {
                  if (ref.current) ref.current.open = false;
                  bijKiezen(h.id);
                }}
              >
                {h.naam}
                <span className="klein-tekst">{h.beschrijving}</span>
              </button>
            ))}
          </div>
        </details>
      )}
    </>
  );
}

/** Een knop per (andere) speler, in de kleur van die speler. */
export function SpelerKnoppen<S extends { id: string; naam: string }>({
  spelers,
  behalve,
  extra,
  uit,
  bijKiezen,
}: {
  spelers: S[];
  behalve?: string;
  /** Extra tekst achter de naam, bijv. het aantal munten. */
  extra?: (s: S) => string;
  uit?: (s: S) => boolean;
  bijKiezen: (id: string) => void;
}) {
  return (
    <div className="knoppen spelerknoppen">
      {spelers.map((s, i) =>
        s.id === behalve ? null : (
          <button
            key={s.id}
            type="button"
            className="knop secundair spelerknop"
            style={{ '--k': kleurVar(spelerNeon(i)) } as CSSProperties}
            disabled={uit?.(s)}
            onClick={() => bijKiezen(s.id)}
          >
            {s.naam}
            {extra && <span className="klein-tekst"> · {extra(s)}</span>}
          </button>
        ),
      )}
    </div>
  );
}

/** "Jaren 80" voor 1980. */
export const decenniumNaam = (d: number) => `jaren ${String(d % 100).padStart(2, '0')}`;

type BalkSpeler = { id: string; naam: string; kleur: Neon; munten: number; platen: number };
type Punt = { x: number; y: number };
type Vlucht = { sleutel: number; van: Punt; naar: Punt; n: number; weg: boolean };

let vluchtTeller = 0;

const middenVan = (r: DOMRect): Punt => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** Staat het element echt in beeld (in het venster en binnen de tourkaart)? */
function inBeeld(el: Element | null): DOMRect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const vlak = el.closest('.tourkaart-vlak')?.getBoundingClientRect();
  const binnen = (b: { left: number; right: number; top: number; bottom: number }) =>
    r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom;
  if (!binnen({ left: 0, top: 0, right: innerWidth, bottom: innerHeight })) return null;
  if (vlak && !binnen(vlak)) return null;
  return r;
}

/** Een gouden plaat als klein icoon. */
function PlaatIcoon() {
  return (
    <svg className="plaat-icoon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="8.5" className="plaat-schijf" />
      <circle cx="10" cy="10" r="3.5" className="plaat-label" />
    </svg>
  );
}

/**
 * Korte stand bovenaan (blijft in beeld bij scrollen): per speler gouden platen
 * en munten. Verandert het aantal munten, dan vliegen er munten naartoe: van
 * de pion op het bord, of van de speler die ze kwijtraakt. Alleen versiering:
 * de volledige stand staat in de tabel onder het bord.
 */
export function Spelersbalk({ spelers, aanId }: { spelers: BalkSpeler[]; aanId: string | null }) {
  const balk = useRef<HTMLUListElement>(null);
  const vorige = useRef<Map<string, number> | null>(null);
  const [vluchten, setVluchten] = useState<Vlucht[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sleutel = spelers.map((s) => `${s.id}:${s.munten}`).join(',');

  useEffect(() => {
    const oud = vorige.current;
    vorige.current = new Map(spelers.map((s) => [s.id, s.munten]));
    const el = balk.current;
    if (!oud || !el || !beweging()) return;
    const verschil = spelers.map((s) => ({ s, d: s.munten - (oud.get(s.id) ?? s.munten) })).filter((x) => x.d !== 0);
    if (!verschil.length) return;
    const munt = (id: string) => el.querySelector(`[data-munten="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    const verliezers = verschil.filter((x) => x.d < 0);
    const iemandWint = verschil.some((x) => x.d > 0);
    const nieuw: Vlucht[] = [];
    for (const { s, d } of verschil) {
      const doel = munt(s.id);
      if (!doel) continue;
      const naar = middenVan(doel);
      const aantal = Math.min(Math.abs(d), 6);
      for (let n = 0; n < aantal; n++) {
        if (d > 0) {
          // Van wie de munten kwijtraakt (Mikester!, duel, feestje), anders van de pion op het bord.
          const bron = verliezers.length ? munt(verliezers[n % verliezers.length].s.id) : null;
          const pion = inBeeld(document.querySelector(`[data-pion="${CSS.escape(s.id)}"]`));
          const van = bron ? middenVan(bron) : pion ? middenVan(pion) : { x: naar.x, y: naar.y + 180 };
          nieuw.push({ sleutel: ++vluchtTeller, van, naar, n, weg: false });
        } else if (!iemandWint) {
          // Alleen verlies (pechvak, gouden plaat gekocht): de munten vallen weg.
          nieuw.push({ sleutel: ++vluchtTeller, van: naar, naar: { x: naar.x + (n - aantal / 2) * 14, y: naar.y + 140 }, n, weg: true });
        }
      }
    }
    if (!nieuw.length) return;
    setVluchten((v) => [...v, ...nieuw]);
    const klaar = new Set(nieuw.map((v) => v.sleutel));
    timers.current.push(setTimeout(() => setVluchten((v) => v.filter((x) => !klaar.has(x.sleutel))), 1800));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleutel]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return (
    <>
      <ul className="tour-spelersbalk" ref={balk} aria-hidden="true">
        {spelers.map((s) => (
          <li key={s.id} className={s.id === aanId ? 'aan-beurt' : undefined} style={{ '--k': kleurVar(s.kleur) } as CSSProperties}>
            <span className="balk-naam">{s.naam}</span>
            <span className="balk-platen">
              <PlaatIcoon />
              <Tel n={s.platen} />
            </span>
            <span className="balk-munten" data-munten={s.id}>
              <MuntIcoon />
              <Tel n={s.munten} />
            </span>
          </li>
        ))}
      </ul>
      {vluchten.length > 0 && (
        <div className="muntvluchten" aria-hidden="true">
          {vluchten.map((v) => (
            <span
              key={v.sleutel}
              className={v.weg ? 'muntvlucht weg' : 'muntvlucht'}
              style={
                {
                  '--van-x': `${v.van.x}px`,
                  '--van-y': `${v.van.y}px`,
                  '--naar-x': `${v.naar.x}px`,
                  '--naar-y': `${v.naar.y}px`,
                  '--n': v.n,
                } as CSSProperties
              }
            >
              <MuntIcoon />
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * Feest als iemand de gouden plaat koopt (of steelt met een platenroof): een draaiende gouden plaat met de
 * naam, confetti eromheen. Verdwijnt vanzelf (of tik erop). Alleen versiering:
 * de statusregel meldt de aankoop ook.
 */
export function PlaatFeest({ titel, naam, kleur, bijWeg }: { titel: string; naam: string; kleur: Neon; bijWeg: () => void }) {
  return (
    <div className="plaatfeest-plek" aria-hidden="true">
      <Confetti aantal={40} />
      <p className="plaatfeest" style={{ '--k': kleurVar(kleur) } as CSSProperties} onClick={bijWeg}>
        <svg className="plaatfeest-plaat" viewBox="-50 -50 100 100" focusable="false">
          <circle r="48" className="vinyl" />
          <circle r="40" className="groef" />
          <circle r="32" className="groef" />
          <path className="glans" d="M0 0 L46 -13 A48 48 0 0 1 46 13 Z" />
          <circle r="18" className="label" />
          <circle r="3" className="gat" />
        </svg>
        <span className="plaatfeest-titel">{titel}</span>
        <span className="plaatfeest-naam">{naam}</span>
      </p>
    </div>
  );
}
