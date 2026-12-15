// Gedeelde invoervelden voor een set: categorie en kaartkleur.
import { useId } from 'react';
import { KAARTKLEUREN } from '../data/model';

export function CategorieKeuze({
  waarde,
  opties,
  bijWijziging,
}: {
  waarde: string;
  opties: string[];
  bijWijziging: (v: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>
        Categorie (kies of typ een nieuwe)
      </label>
      <input
        id={id}
        name="categorie"
        type="text"
        list={`${id}-lijst`}
        value={waarde}
        onChange={(e) => bijWijziging(e.target.value)}
        maxLength={40}
        autoComplete="off"
        enterKeyHint="next"
      />
      <datalist id={`${id}-lijst`}>
        {opties.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </div>
  );
}

/** Kleurkeuze als echte keuzerondjes (Modern Web Guidance: forms – 2–5+ exclusieve opties). */
export function KleurKeuze({ waarde, bijWijziging }: { waarde?: string; bijWijziging: (v: string) => void }) {
  const naam = useId();
  return (
    <fieldset className="kale-groep">
      <legend className="label">Kleur van de kaart-achterkant</legend>
      <div className="kleuren">
        {KAARTKLEUREN.map((k) => (
          <label key={k.waarde} className="kleurbol" style={{ background: k.waarde }} title={k.naam}>
            <input
              type="radio"
              name={naam}
              value={k.waarde}
              checked={waarde === k.waarde}
              onChange={() => bijWijziging(k.waarde)}
              className="visueel-verborgen"
            />
            <span className="visueel-verborgen">{k.naam}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
