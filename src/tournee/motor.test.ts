import { describe, expect, it } from 'vitest';
import { BORDEN } from './borden';
import { afstand, bepaalWinnaars, laatsteActieTekst, pasToe, plaatKandidaten, speelAf, type Actie, type Toestand } from './motor';

const bord = BORDEN.kroeg;
const START: Actie = { type: 'start', bord: 'kroeg', namen: ['Anna', 'Bram'], rondes: 2 };

function speel(...acties: Actie[]): Toestand {
  const t = speelAf([START, ...acties]);
  if (!t) throw new Error('geen spel');
  return t;
}

/** Zet de speler aan de beurt neer op een vak met munten (alleen voor tests). */
function met(t: Toestand, wijzig: Partial<Toestand['spelers'][number]>): Toestand {
  return { ...t, spelers: t.spelers.map((s, i) => (i === t.aanBeurt ? { ...s, ...wijzig } : s)) };
}

describe('Tournee: beginnen', () => {
  it('iedereen staat op Start zonder munten, de plaat ligt op zijn beginplek', () => {
    const t = speel();
    expect(t.spelers.map((s) => [s.naam, s.vak, s.munten, s.platen])).toEqual([
      ['Anna', 0, 0, 0],
      ['Bram', 0, 0, 0],
    ]);
    expect(t.plaatVak).toBe(bord.plaatStart);
    expect(t.fase.soort).toBe('gooien');
    expect(t.ronde).toBe(1);
  });

  it('weigert te weinig of te veel spelers en rare rondes', () => {
    expect(speelAf([{ ...START, namen: ['Anna', ' '] } as Actie])).toBeNull();
    expect(speelAf([{ ...START, namen: Array.from({ length: 9 }, (_, i) => `S${i}`) } as Actie])).toBeNull();
    expect(speelAf([{ ...START, rondes: 0 } as Actie])).toBeNull();
    expect(speelAf([{ type: 'gooi', worp: 3 }])).toBeNull();
  });
});

describe('Tournee: gooien en lopen', () => {
  it('loopt het aantal ogen en landt op een muntvak: 3 munten', () => {
    const t = speel({ type: 'gooi', worp: 3 });
    expect(t.spelers[0].vak).toBe(3);
    expect(bord.vakken[3].soort).toBe('plus');
    expect(t.spelers[0].munten).toBe(3);
    expect(t.fase).toEqual({ soort: 'geland', vak: 3, uitkomst: { soort: 'munten', bedrag: 3 } });
    expect(t.beurt.filter((g) => g.soort === 'stap').map((g) => g.vak)).toEqual([1, 2, 3]);
  });

  it('jokervak geeft een joker', () => {
    const t = speel({ type: 'gooi', worp: 4 });
    expect(t.spelers[0].jokers).toBe(1);
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'joker' } });
  });

  it('vakken van een latere stap doen nog niets', () => {
    const t = speel({ type: 'gooi', worp: 2 });
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'later', vakSoort: 'muziek' } });
    expect(t.spelers[0].munten).toBe(0);
  });

  it('pechvak kost 3 munten, maar nooit meer dan je hebt', () => {
    let t = met(speel(), { vak: 15, munten: 2 });
    t = pasToe(t, { type: 'gooi', worp: 2 });
    expect(bord.vakken[17].soort).toBe('min');
    expect(t.spelers[0].munten).toBe(0);
    expect(t.fase).toMatchObject({ uitkomst: { soort: 'munten', bedrag: -2 } });
  });

  it('langs Start: 5 munten tourgeld', () => {
    let t = met(speel(), { vak: 38 });
    t = pasToe(t, { type: 'gooi', worp: 3 });
    expect(t.spelers[0].vak).toBe(1);
    // 5 tourgeld + 3 van het muntvak.
    expect(t.spelers[0].munten).toBe(8);
    expect(t.beurt).toContainEqual({ soort: 'tourgeld', bedrag: 5 });
  });

  it('een worp buiten 1–6 of op het verkeerde moment telt niet', () => {
    const t = speel();
    expect(pasToe(t, { type: 'gooi', worp: 7 })).toBe(t);
    const geland = speel({ type: 'gooi', worp: 3 });
    expect(pasToe(geland, { type: 'gooi', worp: 2 })).toBe(geland);
  });
});

describe('Tournee: splitsing', () => {
  it('stopt bij de splitsing en laat de route kiezen', () => {
    let t = met(speel(), { vak: 12 });
    t = pasToe(t, { type: 'gooi', worp: 4 });
    expect(t.spelers[0].vak).toBe(13);
    expect(t.fase).toEqual({ soort: 'route', rest: 3, opties: [14, 40] });
  });

  it('over de dansvloer', () => {
    let t = met(speel(), { vak: 12 });
    t = pasToe(t, { type: 'gooi', worp: 4 });
    t = pasToe(t, { type: 'route', naar: 40 });
    expect(t.spelers[0].vak).toBe(42);
    expect(t.fase.soort).toBe('geland');
  });

  it('de hoofdroute', () => {
    let t = met(speel(), { vak: 12 });
    t = pasToe(t, { type: 'gooi', worp: 4 });
    t = pasToe(t, { type: 'route', naar: 14 });
    expect(t.spelers[0].vak).toBe(16);
  });

  it('een route die geen optie is, telt niet', () => {
    let t = met(speel(), { vak: 12 });
    t = pasToe(t, { type: 'gooi', worp: 4 });
    expect(pasToe(t, { type: 'route', naar: 20 })).toBe(t);
  });

  it('landen op de splitsing: niets te kiezen; de volgende worp begint met de keuze', () => {
    let t = met(speel(), { vak: 12 });
    t = pasToe(t, { type: 'gooi', worp: 1 });
    expect(t.fase.soort).toBe('geland');
    t = pasToe(pasToe(t, { type: 'volgende' }), { type: 'gooi', worp: 1 });
    t = pasToe(t, { type: 'volgende' });
    t = pasToe(t, { type: 'gooi', worp: 2 });
    expect(t.fase).toEqual({ soort: 'route', rest: 2, opties: [14, 40] });
  });

  it('na de dansvloer ga je verder onderaan', () => {
    let t = met(speel(), { vak: 45 });
    t = pasToe(t, { type: 'gooi', worp: 2 });
    expect(t.spelers[0].vak).toBe(35);
  });
});

describe('Tournee: gouden plaat', () => {
  const voorPlaat = (munten: number) => met(speel(), { vak: 22, munten });

  it('met genoeg munten stop je erlangs, ook als je nog stappen over hebt', () => {
    const t = pasToe(voorPlaat(15), { type: 'gooi', worp: 5 });
    expect(t.spelers[0].vak).toBe(24);
    expect(t.fase).toEqual({ soort: 'plaat', rest: 3 });
  });

  it('kopen: 15 munten eraf, een plaat erbij, de plaat verhuist en je loopt door', () => {
    let t = pasToe(voorPlaat(17), { type: 'gooi', worp: 5 });
    const naar = plaatKandidaten(t)[0];
    t = pasToe(t, { type: 'koop', ja: true, naar });
    expect(t.spelers[0]).toMatchObject({ platen: 1, vak: 27 });
    expect(t.spelers[0].munten).toBe(2);
    expect(t.plaatVak).toBe(naar);
    expect(t.beurt).toContainEqual({ soort: 'plaat', prijs: 15, naar });
    expect(t.fase.soort).toBe('geland');
  });

  it('niet kopen: je loopt gewoon door', () => {
    let t = pasToe(voorPlaat(20), { type: 'gooi', worp: 5 });
    t = pasToe(t, { type: 'koop', ja: false });
    expect(t.spelers[0]).toMatchObject({ platen: 0, munten: 20, vak: 27 });
    expect(t.plaatVak).toBe(bord.plaatStart);
  });

  it('landen op de plaat: eerst kopen, dan doet het vak zijn werk', () => {
    let t = pasToe(voorPlaat(15), { type: 'gooi', worp: 2 });
    expect(t.fase).toEqual({ soort: 'plaat', rest: 0 });
    t = pasToe(t, { type: 'koop', ja: true, naar: plaatKandidaten(t)[0] });
    // Het muntvak onder de plaat: 0 + 3.
    expect(t.spelers[0]).toMatchObject({ platen: 1, munten: 3 });
    expect(t.fase.soort).toBe('geland');
  });

  it('met te weinig munten loop je door, met een melding', () => {
    const t = pasToe(voorPlaat(14), { type: 'gooi', worp: 5 });
    expect(t.fase.soort).toBe('geland');
    expect(t.beurt).toContainEqual({ soort: 'teWeinig', prijs: 15 });
  });

  it('de nieuwe plek moet een geldige plek zijn', () => {
    const t = pasToe(voorPlaat(15), { type: 'gooi', worp: 5 });
    expect(pasToe(t, { type: 'koop', ja: true })).toBe(t);
    expect(pasToe(t, { type: 'koop', ja: true, naar: 0 })).toBe(t);
    expect(pasToe(t, { type: 'koop', ja: true, naar: t.plaatVak })).toBe(t);
  });

  it('nooit naar Start, de Platenzaak of een vak met een pion', () => {
    const t = speel();
    const k = plaatKandidaten(t);
    expect(k).not.toContain(0);
    expect(k).not.toContain(11);
    expect(k).not.toContain(t.plaatVak);
    expect(k.length).toBeGreaterThan(30);
  });
});

describe('Tournee: afstand tot de gouden plaat', () => {
  it('telt de stappen, ook via de kortste route', () => {
    expect(afstand('kroeg', 0, 24)).toBe(24);
    expect(afstand('kroeg', 24, 24)).toBe(0);
    // Van vak 13 naar 34: over de dansvloer (7 stappen) in plaats van de hoofdroute.
    expect(afstand('kroeg', 13, 34)).toBe(7);
  });
});

describe('Tournee: rondes en winnaar', () => {
  it('na de laatste speler van de laatste ronde is het spel uit', () => {
    let t = speel();
    for (let i = 0; i < 4; i++) {
      t = pasToe(t, { type: 'gooi', worp: 1 });
      expect(t.fase.soort).toBe('geland');
      t = pasToe(t, { type: 'volgende' });
      if (i === 1) expect(t.ronde).toBe(2);
    }
    expect(t.fase.soort).toBe('einde');
    expect(t.winnaars).toEqual(['p0', 'p1']);
  });

  it('meeste platen wint; gelijk = meeste munten; nog gelijk = gedeeld', () => {
    const s = (id: string, platen: number, munten: number) => ({ id, naam: id, vak: 0, jokers: 0, platen, munten });
    expect(bepaalWinnaars([s('a', 2, 1), s('b', 1, 40)])).toEqual(['a']);
    expect(bepaalWinnaars([s('a', 1, 10), s('b', 1, 12)])).toEqual(['b']);
    expect(bepaalWinnaars([s('a', 1, 10), s('b', 1, 10), s('c', 0, 99)])).toEqual(['a', 'b']);
  });

  it('volgende kan alleen na het landen', () => {
    const t = speel();
    expect(pasToe(t, { type: 'volgende' })).toBe(t);
  });
});

describe('Tournee: ongedaan maken', () => {
  it('dezelfde acties geven altijd hetzelfde spel', () => {
    const acties: Actie[] = [START, { type: 'gooi', worp: 6 }, { type: 'volgende' }, { type: 'gooi', worp: 4 }];
    expect(speelAf(acties)).toEqual(speelAf([...acties]));
    expect(speelAf(acties.slice(0, -1))?.fase.soort).toBe('gooien');
  });

  it('heeft een tekst per actie', () => {
    expect(laatsteActieTekst({ type: 'koop', ja: true, naar: 3 })).toBe('gouden plaat kopen');
    expect(laatsteActieTekst({ type: 'gooi', worp: 3 })).toBe('gooien');
    expect(laatsteActieTekst(START)).toBeNull();
  });
});
