import { describe, expect, it } from 'vitest';
import {
  A4,
  achtergrond,
  KAART,
  liniaalWaarde,
  MARGE_X,
  MARGE_Y,
  pasTekst,
  plekAchterkant,
  plekVoorkant,
  vellen,
  type Meter,
} from './pdfOpmaak';

describe('plekken op het vel', () => {
  it('20 kaarten van 5 × 5 cm, gecentreerd op A4', () => {
    expect(MARGE_X).toBe(5);
    expect(MARGE_Y).toBe(23.5);
    expect(plekVoorkant(0)).toEqual({ x: 5, y: 23.5 });
    expect(plekVoorkant(3)).toEqual({ x: 155, y: 23.5 });
    expect(plekVoorkant(19)).toEqual({ x: 155, y: 223.5 });
    expect(plekVoorkant(19).y + KAART).toBe(A4.hoog - MARGE_Y);
  });

  it('achterkant gespiegeld over de lange zijde: zelfde rij, kolommen omgedraaid', () => {
    for (let i = 0; i < 20; i++) {
      const voor = plekVoorkant(i);
      const achter = plekAchterkant(i);
      // Na het omklappen ligt de achterkant precies achter de voorkant.
      expect(A4.breed - achter.x - KAART).toBe(voor.x);
      expect(achter.y).toBe(voor.y);
    }
    expect(plekAchterkant(0).x).toBe(155);
  });

  it('printcorrectie verschuift alleen de achterkant', () => {
    expect(plekAchterkant(0, { dx: 1.5, dy: -2 })).toEqual({ x: 156.5, y: 21.5 });
  });

  it('verdeelt over vellen van 20', () => {
    const lijst = Array.from({ length: 45 }, (_, i) => i);
    expect(vellen(lijst).map((v) => v.length)).toEqual([20, 20, 5]);
    expect(vellen([])).toEqual([]);
  });
});

describe('achtergrond', () => {
  it('dambord van setkleur en lichtere tint', () => {
    expect(achtergrond('#FF4FB0', 0)).toEqual([1, 0x4f / 255, 0xb0 / 255]);
    const licht = achtergrond('#FF4FB0', 1);
    expect(licht[1]).toBeGreaterThan(0x4f / 255);
    // Tweede rij begint met de tint: dambord, ook na spiegelen afwisselend.
    expect(achtergrond('#FF4FB0', 4)).toEqual(licht);
    expect(achtergrond(undefined, 0)).toEqual(achtergrond('#FF4FB0', 0));
  });
});

describe('pasTekst', () => {
  // Elke letter 1 mm per 10 pt.
  const meet: Meter = (t, g) => (t.length * g) / 10;

  it('breekt op woorden', () => {
    expect(pasTekst('Bohemian Rhapsody', meet, 10, 10, 6, 3)).toEqual({ regels: ['Bohemian', 'Rhapsody'], grootte: 10 });
  });

  it('maakt kleiner als het niet past', () => {
    const r = pasTekst('een twee drie vier vijf', meet, 10, 10, 6, 2);
    expect(r.regels.length).toBeLessThanOrEqual(2);
    expect(r.grootte).toBeLessThan(10);
  });

  it('kapt af met … als het ook klein niet past', () => {
    const r = pasTekst('aaaa bbbb cccc dddd eeee ffff gggg hhhh', meet, 5, 10, 9, 1);
    expect(r.regels).toHaveLength(1);
    expect(r.regels[0].endsWith('…')).toBe(true);
    expect(meet(r.regels[0], r.grootte)).toBeLessThanOrEqual(5);
  });

  it('lege tekst', () => {
    expect(pasTekst('  ', meet, 10, 10, 6, 2).regels).toEqual([]);
  });
});

describe('liniaal testpagina', () => {
  const nul = { dx: 0, dy: 0 };
  it('geeft direct de in te vullen correctie', () => {
    expect(liniaalWaarde('horizontaal', 2, nul)).toBe(2);
    expect(liniaalWaarde('verticaal', 2, nul)).toBe(-2);
    expect(liniaalWaarde('verticaal', 0, nul)).toBe(0);
    expect(Object.is(liniaalWaarde('verticaal', 0, nul), -0)).toBe(false);
  });

  it('telt de huidige correctie mee', () => {
    // Achterkant stond 1 mm naar rechts gecorrigeerd; het kruis valt nu 0,5 mm rechts van het midden.
    expect(liniaalWaarde('horizontaal', 0.5, { dx: 1, dy: 0 })).toBe(1.5);
    expect(liniaalWaarde('verticaal', 1, { dx: 0, dy: -2 })).toBe(-3);
  });

  it('werkt na het omklappen van het vel', () => {
    // Printer zet de achterkant 1,5 mm te ver naar rechts en 2 mm te laag (gezien op de achterkant).
    const fout = { x: 1.5, y: 2 };
    const kruisAchter = { x: A4.breed / 2 + fout.x, y: A4.hoog / 2 + fout.y };
    // Door het papier gezien vanaf de voorkant is links en rechts omgedraaid.
    const gezien = { x: A4.breed - kruisAchter.x - A4.breed / 2, y: kruisAchter.y - A4.hoog / 2 };
    const c = { dx: liniaalWaarde('horizontaal', gezien.x, nul), dy: liniaalWaarde('verticaal', gezien.y, nul) };
    // Met die correctie komt het kruis precies in het midden.
    expect(plekAchterkant(0, c).x - plekAchterkant(0).x + fout.x).toBeCloseTo(0);
    expect(plekAchterkant(0, c).y - plekAchterkant(0).y + fout.y).toBeCloseTo(0);
  });
});
