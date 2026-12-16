// De tijdlijn van een speler: open kaarten op jaartal. Bij het spelen staan er
// keuzerondjes tussen de kaarten om de plek te kiezen.
import { Fragment, useId, type CSSProperties } from 'react';
import type { KaartInfo, Uitslag } from '../spel/motor';
import { decenniumKleur, kleurVar } from '../onderdelen/kleuren';
import { overgangNaam } from '../onderdelen/Effecten';

/** Kaarten krijgen de kleur van hun decennium (pas na het onthullen in beeld). */
const kaartStijl = (k: KaartInfo, overgang?: boolean, index?: number): CSSProperties =>
  ({
    '--jaarkleur': kleurVar(decenniumKleur(k.jaar)),
    ...(overgang ? { viewTransitionName: overgangNaam(k.sleutel) } : {}),
    ...(index !== undefined && !SIBLING_INDEX ? { '--sibling-index': index + 1 } : {}),
  }) as CSSProperties;

/** Kan de browser zelf tellen (sibling-index)? Anders zet de app de index. */
const SIBLING_INDEX = typeof CSS !== 'undefined' && CSS.supports('animation-delay: calc(sibling-index() * 0.1s)');

function KaartInhoud({ k, label }: { k: KaartInfo; label?: string }) {
  return (
    <>
      <span className="tk-jaar">{k.jaar}</span>
      <span className="tk-tekst">
        <span className="tk-titel">{k.titel}</span>
        <span className="tk-artiest">{k.artiest}</span>
      </span>
      {label && <span className="tk-label">{label}</span>}
    </>
  );
}

function plekNaam(tijdlijn: KaartInfo[], plek: number): string {
  if (plek === 0) return `Vóór ${tijdlijn[0].jaar}`;
  if (plek === tijdlijn.length) return `Na ${tijdlijn[plek - 1].jaar}`;
  return `Tussen ${tijdlijn[plek - 1].jaar} en ${tijdlijn[plek].jaar}`;
}

/**
 * Plek kiezen: een keuzerondje vóór, tussen en na de kaarten. Geen lijst-opmaak
 * om de rondjes heen: een schermlezer telt de keuzes in een fieldset zelf al.
 */
export function TijdlijnKiezen({
  tijdlijn,
  plek,
  bijKiezen,
  legend,
  bezet,
  overgang,
}: {
  tijdlijn: KaartInfo[];
  plek: number | null;
  bijKiezen: (plek: number) => void;
  legend: string;
  /** Plekken die al gekozen zijn (door de speler of een steler), met wie. */
  bezet?: Map<number, string>;
  /** Kaarten laten meebewegen bij het onthullen (alleen de tijdlijn van wie aan de beurt is). */
  overgang?: boolean;
}) {
  const naam = useId();
  return (
    <fieldset className="kale-groep tijdlijn">
      <legend className="label">{legend}</legend>
      <div className="tijdlijnlijst">
        {Array.from({ length: tijdlijn.length + 1 }, (_, p) => (
          <Fragment key={p}>
            <label className="plekknop">
              <input
                type="radio"
                name={naam}
                value={p}
                checked={plek === p}
                disabled={bezet?.has(p)}
                onChange={() => bijKiezen(p)}
                className="visueel-verborgen"
              />
              <span className="plek-tekst">{plekNaam(tijdlijn, p)}</span>
              {bezet?.has(p) ? (
                <span className="plek-bezet">{bezet.get(p)}</span>
              ) : (
                <span className="plek-gekozen" aria-hidden="true">
                  Hier leggen
                </span>
              )}
            </label>
            {p < tijdlijn.length && (
              <div className="tijdlijnkaart" style={kaartStijl(tijdlijn[p], overgang)}>
                <KaartInhoud k={tijdlijn[p]} />
              </div>
            )}
          </Fragment>
        ))}
      </div>
    </fieldset>
  );
}

/** Tijdlijn na het onthullen: de nieuwe kaart gemarkeerd, of (bij fout) waar hij had moeten liggen. */
export function TijdlijnUitslag({
  tijdlijn,
  kaart,
  uitslag,
  titel,
  overgang,
  stagger,
}: {
  tijdlijn: KaartInfo[];
  kaart: KaartInfo;
  uitslag: Uitslag;
  titel: string;
  overgang?: boolean;
  stagger?: boolean;
}) {
  const items = uitslag.goed
    ? tijdlijn.map((k) => ({ k, soort: k.sleutel === kaart.sleutel ? ('nieuw' as const) : null }))
    : [
        ...tijdlijn.slice(0, uitslag.juistePlek).map((k) => ({ k, soort: null })),
        { k: kaart, soort: 'mis' as const },
        ...tijdlijn.slice(uitslag.juistePlek).map((k) => ({ k, soort: null })),
      ];
  return <TijdlijnLijst titel={titel} items={items} overgang={overgang} stagger={stagger} />;
}

/** Alleen kijken. */
export function TijdlijnTonen({ tijdlijn, titel, stagger }: { tijdlijn: KaartInfo[]; titel: string; stagger?: boolean }) {
  return <TijdlijnLijst titel={titel} items={tijdlijn.map((k) => ({ k, soort: null }))} stagger={stagger} />;
}

function TijdlijnLijst({
  titel,
  items,
  overgang,
  stagger,
}: {
  titel: string;
  items: { k: KaartInfo; soort: 'nieuw' | 'mis' | null }[];
  overgang?: boolean;
  /** Kaart voor kaart laten verschijnen (winnaar). */
  stagger?: boolean;
}) {
  const kopId = useId();
  return (
    <div className="tijdlijn">
      <h2 className="label" id={kopId}>
        {titel}
      </h2>
      {/* role="list": Safari laat de lijst-betekenis vallen bij list-style: none. */}
      <ol className={`tijdlijnlijst${stagger ? ' stagger' : ''}`} role="list" aria-labelledby={kopId}>
        {items.map(({ k, soort }, i) => (
          <li
            key={k.sleutel + (soort ?? '')}
            className={`tijdlijnkaart ${soort ?? ''}`}
            style={kaartStijl(k, overgang, stagger ? i : undefined)}
          >
            <KaartInhoud k={k} label={soort === 'nieuw' ? 'nieuw' : soort === 'mis' ? 'hoorde hier' : undefined} />
          </li>
        ))}
      </ol>
    </div>
  );
}
