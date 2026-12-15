// Teams herkennen: elke teamkleur heeft ook een eigen vorm, zodat de teams ook
// zonder kleur (kleurenblindheid, fel zonlicht) te onderscheiden zijn.
import { aanvoerderVan, type Speler, type TeamKleur } from '../spel/motor';

export const TEAMSTIJL: Record<TeamKleur, { naam: string; vorm: string; pad: string }> = {
  roze: { naam: 'Roze', vorm: 'ster', pad: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z' },
  cyaan: { naam: 'Cyaan', vorm: 'rondje', pad: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z' },
  goud: { naam: 'Goud', vorm: 'driehoek', pad: 'M12 3l10 18H2z' },
  groen: { naam: 'Groen', vorm: 'ruit', pad: 'M12 2l10 10-10 10L2 12z' },
};

/** Het icoontje van een team, in de teamkleur. Alleen versiering: de naam staat er altijd bij. */
export function TeamIcoon({ kleur }: { kleur: TeamKleur }) {
  return (
    <svg className={`teamicoon team-${kleur}`} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d={TEAMSTIJL[kleur].pad} fill="currentColor" />
    </svg>
  );
}

/** "Team Keet" bij teams, anders gewoon de naam van de speler. */
export function naamVan(s: Pick<Speler, 'naam' | 'leden'>): string {
  return s.leden ? `Team ${s.naam}` : s.naam;
}

/** Naam met (bij teams) het icoontje ervoor. */
export function SpelerNaam({ s }: { s: Pick<Speler, 'naam' | 'leden' | 'kleur'> }) {
  return (
    <>
      {s.kleur && <TeamIcoon kleur={s.kleur} />}
      {naamVan(s)}
    </>
  );
}

/** Voor de beurtkop: "Team Keet" met daaronder wie de kaart legt. */
export function BeurtNaam({ s }: { s: Speler }) {
  const lid = aanvoerderVan(s);
  return (
    <>
      <span>
        <SpelerNaam s={s} />
      </span>
      {lid && <span className="aanvoerder">{lid.naam} legt</span>}
    </>
  );
}

/** Teamnaam zonder "Team " ervoor, zodat het niet "Team Team Keet" wordt. */
export function schoneTeamnaam(naam: string): string {
  return naam.trim().replace(/^team\s+/i, '');
}
