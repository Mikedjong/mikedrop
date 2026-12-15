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
        type="text"
        list={`${id}-lijst`}
        value={waarde}
        onChange={(e) => bijWijziging(e.target.value)}
        maxLength={40}
      />
      <datalist id={`${id}-lijst`}>
        {opties.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </div>
  );
}

export function KleurKeuze({ waarde, bijWijziging }: { waarde?: string; bijWijziging: (v: string) => void }) {
  return (
    <div>
      <span className="label">Kleur van de kaart-achterkant</span>
      <div className="kleuren" role="radiogroup" aria-label="Kaartkleur">
        {KAARTKLEUREN.map((k) => (
          <button
            key={k.waarde}
            type="button"
            role="radio"
            aria-checked={waarde === k.waarde}
            aria-label={k.naam}
            className={`kleurbol ${waarde === k.waarde ? 'gekozen' : ''}`}
            style={{ background: k.waarde }}
            onClick={() => bijWijziging(k.waarde)}
          />
        ))}
      </div>
    </div>
  );
}
