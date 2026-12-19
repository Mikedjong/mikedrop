import { describe, expect, it } from 'vitest';
import { zoekInRichting, type Vlak } from './pijltjes';

const vlak = (left: number, top: number, breed = 100, hoog = 40): Vlak => ({ left, top, right: left + breed, bottom: top + hoog });

describe('zoekInRichting', () => {
  const van = vlak(100, 100);

  it('kiest de dichtstbijzijnde knop in de richting van het pijltje', () => {
    const knoppen = [vlak(100, 300), vlak(100, 200), vlak(100, 0)];
    expect(zoekInRichting(van, knoppen, 'ArrowDown')).toBe(1);
    expect(zoekInRichting(van, knoppen, 'ArrowUp')).toBe(2);
  });

  it('geeft niets als daar geen knop is', () => {
    expect(zoekInRichting(van, [vlak(100, 200)], 'ArrowUp')).toBe(-1);
    expect(zoekInRichting(van, [], 'ArrowLeft')).toBe(-1);
  });

  it('laat een knop in het verlengde voorgaan op een dichtere scheve', () => {
    expect(zoekInRichting(van, [vlak(400, 150), vlak(600, 100)], 'ArrowRight')).toBe(1);
  });
});
