import { describe, expect, it } from 'vitest';
import { BORDEN } from './borden';

describe.each(Object.values(BORDEN))('bord $naam', (bord) => {
  it('heeft alleen geldige verbindingen', () => {
    for (const v of bord.vakken) {
      expect(v.volgende.length).toBeGreaterThanOrEqual(1);
      expect(v.volgende.length).toBeLessThanOrEqual(2);
      for (const n of v.volgende) expect(bord.vakken[n]).toBeDefined();
    }
  });

  it('elk vak is te bereiken vanaf Start, en elk vak leidt terug naar Start', () => {
    const bereikt = new Set([bord.start]);
    const rij = [bord.start];
    while (rij.length) for (const n of bord.vakken[rij.shift()!].volgende) if (!bereikt.has(n)) (bereikt.add(n), rij.push(n));
    expect(bereikt.size).toBe(bord.vakken.length);
    bord.vakken.forEach((_, i) => {
      let vak = i;
      for (let stap = 0; stap <= bord.vakken.length && vak !== bord.start; stap++) vak = bord.vakken[vak].volgende[0];
      expect(vak).toBe(bord.start);
    });
  });

  it('vakken liggen niet over elkaar ', () => {
    for (let i = 0; i < bord.vakken.length; i++)
      for (let j = i + 1; j < bord.vakken.length; j++) {
        const a = bord.vakken[i];
        const b = bord.vakken[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y), `vak ${i} en ${j}`).toBeGreaterThanOrEqual(2 * (bord.straal ?? 20));
      }
  });

  it('vakken vallen niet over de plekken', () => {
    for (const p of bord.plekken)
      for (const v of bord.vakken) {
        const binnen = v.x > p.x - 20 && v.x < p.x + p.b + 20 && v.y > p.y - 20 && v.y < p.y + p.h + 20;
        expect(binnen, `${p.naam} en vak (${v.x}, ${v.y})`).toBe(false);
      }
  });

  it('heeft een naam voor elke route bij een splitsing', () => {
    for (const v of bord.vakken) if (v.volgende.length > 1) for (const n of v.volgende) expect(bord.routes[n]).toBeTruthy();
  });

  it('de gouden plaat begint op een gewoon vak', () => {
    expect(['start', 'winkel']).not.toContain(bord.vakken[bord.plaatStart].soort);
  });
});

describe('De Kroeg', () => {
  const bord = BORDEN.kroeg;
  it('heeft 40 vakken in de ronde en 6 op de dansvloer', () => {
    expect(bord.vakken).toHaveLength(46);
    expect(bord.vakken.filter((v) => v.soort === 'min')).toHaveLength(3);
  });
  it('de dansvloer is echt korter', () => {
    const lengte = (eerste: number) => {
      let vak = eerste;
      let stappen = 1;
      while (vak !== 34) (vak = bord.vakken[vak].volgende[0]), stappen++;
      return stappen;
    };
    const [hoofd, dans] = bord.vakken[13].volgende;
    expect(lengte(dans)).toBeLessThan(lengte(hoofd));
  });
});

describe('plekken', () => {
  it('elke plek heeft precies één vak, en dat vak ligt naast de plek', () => {
    for (const bord of Object.values(BORDEN)) {
      for (const p of bord.plekken.filter((x) => x.id)) {
        const vakken = bord.vakken.filter((v) => v.plek === p.id);
        expect(vakken, p.naam).toHaveLength(1);
        const [v] = vakken;
        // Afstand van het vak tot de rand van de plek.
        const dx = Math.max(p.x - v.x, 0, v.x - (p.x + p.b));
        const dy = Math.max(p.y - v.y, 0, v.y - (p.y + p.h));
        expect(Math.hypot(dx, dy), p.naam).toBeLessThan(70);
      }
    }
  });

  it('De Kroeg heeft een Mikester!-vak, een duelvak en verrassingen', () => {
    const soorten = BORDEN.kroeg.vakken.map((v) => v.soort);
    expect(soorten).toContain('mikester');
    expect(soorten).toContain('duel');
    expect(soorten.filter((s) => s === 'event').length).toBeGreaterThanOrEqual(3);
  });
});
