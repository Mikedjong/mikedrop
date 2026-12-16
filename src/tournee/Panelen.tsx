// Onderdelen van het beurtpaneel van Tournee: afspelen, het onthulde nummer,
// jokers en spelerknoppen. Alleen weergave; de logica zit in Tournee.tsx.
import { useId, useRef, type CSSProperties } from 'react';
import { HINTS } from '../spel/hints';
import type { Instellingen } from '../spel/spelOpslag';
import { HintsTonen } from '../schermen/SpelOnderdelen';
import { Equalizer, RollendJaar } from '../onderdelen/Effecten';
import { decenniumKleur, kleurVar } from '../onderdelen/kleuren';
import { spelerNeon } from './Bord';
import type { KaartInfo, Speler } from './motor';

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
export function SpelerKnoppen({
  spelers,
  behalve,
  extra,
  uit,
  bijKiezen,
}: {
  spelers: Speler[];
  behalve?: string;
  /** Extra tekst achter de naam, bijv. het aantal munten. */
  extra?: (s: Speler) => string;
  uit?: (s: Speler) => boolean;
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
