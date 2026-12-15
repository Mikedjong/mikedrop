import { describe, expect, it } from 'vitest';
import { eersteTeken, HINTS, puntjes, zoekHint } from './hints';

describe('puntjes', () => {
  it('maakt van elke letter een streepje, per woord', () => {
    expect(puntjes('Bohemian Rhapsody', false).woorden).toEqual(['_ _ _ _ _ _ _ _', '_ _ _ _ _ _ _ _']);
  });

  it('laat leestekens, cijfers en apostroffen staan', () => {
    expect(puntjes("Don't Stop Me Now!", false).woorden).toEqual(["_ _ _ ' _", '_ _ _ _', '_ _', '_ _ _ !']);
    expect(puntjes('99 Luftballons', false).woorden).toEqual(['9 9', '_ _ _ _ _ _ _ _ _ _ _']);
  });

  it('toont op verzoek de eerste letter van elk woord', () => {
    expect(puntjes('dancing queen', true).woorden).toEqual(['D _ _ _ _ _ _', 'Q _ _ _ _']);
    expect(puntjes("'t Dondert", true).woorden).toEqual(["' T", 'D _ _ _ _ _ _']);
  });

  it('werkt met letters met accenten en geeft een voorleestekst', () => {
    const p = puntjes('Één Café', false);
    expect(p.woorden).toEqual(['_ _ _', '_ _ _ _']);
    expect(p.voorlezen).toBe('2 woorden: 3 letters, 4 letters');
    expect(puntjes('Pa', true).voorlezen).toBe('1 woord: 2 letters (begint met P)');
  });
});

describe('hints', () => {
  it('eerste letter', () => {
    expect(eersteTeken('the Beatles')).toBe('T');
    expect(eersteTeken('(I Can’t Get No) Satisfaction')).toBe('I');
    expect(eersteTeken('2Pac')).toBe('2');
  });

  it('elke hint heeft een uniek id en toont alleen een stukje van de kaart', () => {
    const ids = HINTS.map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kaart = { titel: 'Hey Jude', artiest: 'The Beatles' };
    for (const h of HINTS) {
      const w = h.toon(kaart, {}).woorden.join(' ');
      expect(w).not.toContain('Jude');
      expect(w).not.toContain('Beatles');
    }
    expect(zoekHint('eersteLetterArtiest')?.toon(kaart, {}).woorden).toEqual(['T']);
  });
});
