// Kleuren met een betekenis: elke speler (of elk team) een eigen neonkleur en
// elk decennium een eigen kleur. De waarden zelf staan in styles.css (:root).

export type Neon = 'roze' | 'cyaan' | 'goud' | 'violet' | 'oranje' | 'blauw' | 'lime' | 'groen';

/** Volgorde voor spelers: de eerste spelers krijgen de meest verschillende kleuren. */
export const SPELERKLEUREN: Neon[] = ['roze', 'cyaan', 'goud', 'violet', 'oranje', 'blauw', 'lime', 'groen'];

/**
 * De kleur van een speler of team. Een team houdt zijn eigen teamkleur; een
 * speler krijgt de kleur van zijn plek in de lijst.
 */
export function spelerKleur(spelers: { id: string; kleur?: string }[], id: string): Neon {
  const i = spelers.findIndex((s) => s.id === id);
  const s = spelers[i];
  if (s?.kleur && (SPELERKLEUREN as string[]).includes(s.kleur)) return s.kleur as Neon;
  return SPELERKLEUREN[Math.max(0, i) % SPELERKLEUREN.length];
}

/** Elk decennium een kleur (jaren 60 en eerder violet, jaren 2020 en later goud). */
export function decenniumKleur(jaar: number): Neon {
  if (jaar < 1970) return 'violet';
  if (jaar < 1980) return 'oranje';
  if (jaar < 1990) return 'roze';
  if (jaar < 2000) return 'cyaan';
  if (jaar < 2010) return 'lime';
  if (jaar < 2020) return 'blauw';
  return 'goud';
}

/** Als CSS-waarde, voor een custom property in een style-attribuut. */
export const kleurVar = (k: Neon) => `var(--${k})`;
