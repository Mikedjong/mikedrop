// De dobbelsteen van Tournee, groot over de tourkaart, en de naam die bij een
// nieuwe beurt even in beeld komt. Allebei alleen om te zien: schermlezers
// krijgen dezelfde informatie via de statusregel.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { beweging } from '../onderdelen/Effecten';
import { kleurVar, type Neon } from '../onderdelen/kleuren';

const OGEN: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

export type Worp = { ogen: number[]; rolt: boolean };

export function Dobbelsteen({ ogen, rolt }: { ogen: number; rolt: boolean }) {
  return (
    <svg className={rolt ? 'dobbelsteen rolt' : 'dobbelsteen geland'} viewBox="-30 -30 60 60" aria-hidden="true" focusable="false">
      <rect x={-27} y={-27} width={54} height={54} rx={11} />
      {(OGEN[ogen] ?? []).map(([x, y], i) => (
        <circle key={i} cx={x * 14} cy={y * 14} r={5} />
      ))}
    </svg>
  );
}

/** De naam van wie aan de beurt is, even groot in beeld. Niet bij het openen van het scherm. */
export function BeurtNaam({ beurtNr, gooien, naam, kleur, duur }: { beurtNr: number; gooien: boolean; naam: string; kleur: Neon; duur: number }) {
  const vorige = useRef(beurtNr);
  const [toon, setToon] = useState(false);
  useEffect(() => {
    if (vorige.current === beurtNr) return;
    vorige.current = beurtNr;
    if (!gooien || !beweging()) return setToon(false);
    setToon(true);
    const timer = setTimeout(() => setToon(false), duur);
    return () => clearTimeout(timer);
    // Alleen bij een nieuwe beurt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beurtNr]);
  if (!toon) return null;
  return (
    <div className="beurtflits" aria-hidden="true" style={{ '--k': kleurVar(kleur), '--duur': `${duur}ms` } as CSSProperties}>
      <p>{naam}</p>
    </div>
  );
}
