import { describe, expect, it } from 'vitest';
import { decenniumKleur, SPELERKLEUREN, spelerKleur } from './kleuren';

describe('spelerKleur', () => {
  const spelers = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('geeft elke speler de kleur van zijn plek', () => {
    expect(spelers.map((s) => spelerKleur(spelers, s.id))).toEqual(SPELERKLEUREN.slice(0, 3));
  });

  it('acht spelers hebben acht verschillende kleuren', () => {
    const acht = Array.from({ length: 8 }, (_, i) => ({ id: String(i) }));
    expect(new Set(acht.map((s) => spelerKleur(acht, s.id))).size).toBe(8);
  });

  it('een team houdt zijn teamkleur', () => {
    const teams = [{ id: 't1', kleur: 'goud' }, { id: 't2', kleur: 'groen' }];
    expect(spelerKleur(teams, 't1')).toBe('goud');
    expect(spelerKleur(teams, 't2')).toBe('groen');
  });

  it('onbekende speler valt terug op de eerste kleur', () => {
    expect(spelerKleur(spelers, 'x')).toBe(SPELERKLEUREN[0]);
  });
});

describe('decenniumKleur', () => {
  it('geeft per decennium een andere kleur', () => {
    const jaren = [1965, 1975, 1985, 1995, 2005, 2015, 2025];
    expect(new Set(jaren.map(decenniumKleur)).size).toBe(7);
  });

  it('de grenzen vallen op het begin van het decennium', () => {
    expect(decenniumKleur(1979)).toBe('oranje');
    expect(decenniumKleur(1980)).toBe('roze');
    expect(decenniumKleur(1950)).toBe('violet');
    expect(decenniumKleur(2031)).toBe('goud');
  });
});
