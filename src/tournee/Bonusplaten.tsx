// De bonusplaten na de laatste ronde: één voor één in beeld, daarna naar de winnaar.
import { useEffect, type CSSProperties } from 'react';
import { beweging } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';
import { kleurVar, type Neon } from '../onderdelen/kleuren';
import { BONUSSEN, type BonusId, type BonusUitslag } from './bonus';

const KLEUR: Record<BonusId, Neon> = { muziek: 'violet', munten: 'goud', minigames: 'lime' };
const EENHEID: Record<BonusId, [string, string]> = {
  muziek: ['nummer goed', 'nummers goed'],
  munten: ['munt verdiend', 'munten verdiend'],
  minigames: ['minigame gewonnen', 'minigames gewonnen'],
};
/** Tijd tussen twee bonusplaten in seconden (zelfde als --stagger-tijd in styles.css). */
const TUSSEN = 0.9;
/** Kan de browser zelf tellen (sibling-index)? Anders zet de app de index. */
const SIBLING_INDEX = typeof CSS !== 'undefined' && CSS.supports('animation-delay: calc(sibling-index() * 0.1s)');

export default function Bonusplaten({ t, bonussen, bijVerder }: { t: { spelers: { id: string; naam: string }[] }; bonussen: BonusUitslag[]; bijVerder?: () => void }) {
  const naam = (id: string) => t.spelers.find((s) => s.id === id)?.naam ?? '';
  useEffect(() => {
    if (!beweging()) return;
    bonussen.forEach((b, i) => {
      if (b.winnaars.length) speel('munt', (i + 1) * TUSSEN);
    });
    // Alleen bij het openen van dit scherm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="kaart beurtpaneel knoppen" aria-labelledby="tour-bonus">
      <p className="minigame-label">De tour is voorbij</p>
      <h2 id="tour-bonus" className="minigame-naam">
        Bonusplaten
      </h2>
      <p className="beurttekst">Voor elke bonus krijg je een extra gouden plaat.</p>
      <ol className="bonuslijst" role="list">
        {bonussen.map((b, i) => {
          const bonus = BONUSSEN.find((x) => x.id === b.id)!;
          return (
            <li
              key={b.id}
              style={{ '--k': kleurVar(KLEUR[b.id]), ...(!SIBLING_INDEX && { '--sibling-index': i + 1 }) } as CSSProperties}
            >
              <svg className="bonusplaat" viewBox="-16 -16 32 32" aria-hidden="true" focusable="false">
                <circle r={14} className="plaat-rand" />
                <circle r={4} className="plaat-midden" />
              </svg>
              <span>
                <strong>{bonus.naam}</strong>
                <span className="klein-tekst">{bonus.uitleg}</span>
                <span className="bonuswinnaar">
                  {b.winnaars.length
                    ? `${new Intl.ListFormat('nl').format(b.winnaars.map(naam))} · ${b.aantal} ${EENHEID[b.id][b.aantal === 1 ? 0 : 1]}`
                    : 'Niemand'}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {bijVerder && (
        <button type="button" className="knop groot" onClick={bijVerder}>
          En de winnaar is…
        </button>
      )}
    </section>
  );
}
