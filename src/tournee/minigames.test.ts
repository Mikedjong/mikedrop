import { describe, expect, it } from 'vitest';
import { dichtstMunten, juisteVolgorde, sprintMunten, volgordeKlopt, volgordeTekst, DICHTST_PRIJZEN, SNELSTE, SPRINT } from './minigames';
import { laatsteActieTekst, pasToe, speelAf, type Actie, type KaartInfo, type Toestand } from './motor';

const kaart = (sleutel: string, jaar: number): KaartInfo => ({ sleutel, jaar, titel: `Titel ${sleutel}`, artiest: `Artiest ${sleutel}` });
const START: Actie = {
  type: 'start',
  bord: 'kroeg',
  namen: ['Anna', 'Bram', 'Chris'],
  rondes: 2,
  setIds: ['nl'],
  startKaarten: [kaart('s:a', 1980), kaart('s:b', 1995), kaart('s:c', 2005)],
  minigames: true,
};

/** Speelt een hele ronde: iedereen gooit 1 (op De Kroeg een muntvak) en tikt Volgende. */
const RONDE: Actie[] = [0, 1, 2].flatMap((): Actie[] => [{ type: 'gooi', worp: 1 }, { type: 'volgende' }]);
/** Tweede ronde: vak 2 is een muziekvak, dat zonder nummer wordt overgeslagen. */
const RONDE2: Actie[] = [0, 1, 2].flatMap((): Actie[] => [{ type: 'gooi', worp: 1 }, { type: 'overslaan' }, { type: 'volgende' }]);

function speel(...acties: Actie[]): Toestand {
  const t = speelAf([START, ...acties]);
  if (!t) throw new Error('geen spel');
  return t;
}

const munten = (t: Toestand) => t.spelers.map((s) => s.munten);

describe('Minigames: uitslag', () => {
  it('dichtst bij: 10, 5 en 2 munten voor de eerste drie', () => {
    expect(dichtstMunten(1985, { a: 1984, b: 1988, c: 1979, d: 1995 })).toEqual({ a: 10, b: 5, c: 2 });
    expect(DICHTST_PRIJZEN).toEqual([10, 5, 2]);
  });

  it('dichtst bij: even dichtbij deelt de plaats', () => {
    // Twee keer plaats 1 (10), dan plaats 3 (2).
    expect(dichtstMunten(1990, { a: 1989, b: 1991, c: 1980 })).toEqual({ a: 10, b: 10, c: 2 });
    // Iedereen precies even ver: allemaal 10.
    expect(dichtstMunten(1990, { a: 1990, b: 1990 })).toEqual({ a: 10, b: 10 });
  });

  it('sprint: de volgorde van oud naar nieuw, gelijke jaartallen in elke volgorde', () => {
    const k = [kaart('x', 1990), kaart('y', 1970), kaart('z', 2010)];
    expect(volgordeTekst(juisteVolgorde(k))).toBe('B → A → C');
    expect(volgordeKlopt(k, juisteVolgorde(k))).toBe(true);
    expect(volgordeKlopt(k, 0)).toBe(false);
    const gelijk = [kaart('x', 1990), kaart('y', 1990), kaart('z', 2000)];
    expect(volgordeKlopt(gelijk, 0)).toBe(true);
    expect(volgordeKlopt(gelijk, 2)).toBe(true);
    expect(sprintMunten(k, { a: juisteVolgorde(k), b: 0 })).toEqual({ a: SPRINT });
  });
});

describe('Minigames in de tour', () => {
  it('na de laatste speler van een ronde komt de minigame, daarna de volgende ronde', () => {
    const t = speel(...RONDE);
    expect(t.fase).toMatchObject({ soort: 'minigame', id: null });
    expect(t.ronde).toBe(1);
    const n = speel(...RONDE, { type: 'minigame', id: 'dichtst' }, { type: 'overslaan' }, { type: 'volgende' });
    expect(n.fase.soort).toBe('gooien');
    expect(n.ronde).toBe(2);
    expect(n.aanBeurt).toBe(0);
  });

  it('zonder minigames gaat de tour meteen door (ook oude tours)', () => {
    const t = speelAf([{ ...START, minigames: undefined } as Actie, ...RONDE]);
    expect(t?.fase.soort).toBe('gooien');
    expect(t?.ronde).toBe(2);
  });

  it('wie zit het dichtst bij: munten voor de besten, het nummer is gespeeld', () => {
    const t0 = speel(...RONDE, { type: 'minigame', id: 'dichtst' });
    const voor = munten(t0);
    const t = speel(
      ...RONDE,
      { type: 'minigame', id: 'dichtst' },
      { type: 'mgKaarten', kaarten: [kaart('m:1', 1985)], startMs: [0] },
      { type: 'mgOnthul', antwoorden: { p0: 1984, p1: 1988, p2: 1979 } },
    );
    expect(t.fase).toMatchObject({ soort: 'minigame', munten: { p0: 10, p1: 5, p2: 2 } });
    expect(munten(t)).toEqual([voor[0] + 10, voor[1] + 5, voor[2] + 2]);
    expect(t.gespeeld).toContain('m:1');
  });

  it('onthullen kan pas als iedereen een geldig antwoord heeft', () => {
    const t = speel(...RONDE, { type: 'minigame', id: 'dichtst' }, { type: 'mgKaarten', kaarten: [kaart('m:1', 1985)], startMs: [0] });
    expect(pasToe(t, { type: 'mgOnthul', antwoorden: { p0: 1984, p1: 1988 } })).toBe(t);
    expect(pasToe(t, { type: 'mgOnthul', antwoorden: { p0: 1984, p1: 1988, p2: 85 } })).toBe(t);
    expect(pasToe(t, { type: 'mgOnthul', antwoorden: { p0: 1984, p1: 1988, p2: 1979, p9: 1990 } })).toBe(t);
  });

  it('snelste vinger: de host kiest wie het eerst goed had', () => {
    const t = speel(
      ...RONDE,
      { type: 'minigame', id: 'snelste' },
      { type: 'mgKaarten', kaarten: [kaart('m:1', 1985)], startMs: [0] },
      { type: 'mgOnthul', antwoorden: {} },
    );
    expect(t.fase).toMatchObject({ soort: 'minigame', munten: null });
    expect(pasToe(t, { type: 'volgende' })).toBe(t);
    const n = pasToe(t, { type: 'mgWinnaar', speler: 'p1' });
    expect(munten(n)[1]).toBe(munten(t)[1] + SNELSTE);
    const niemand = pasToe(t, { type: 'mgWinnaar', speler: null });
    expect(munten(niemand)).toEqual(munten(t));
  });

  it('tijdlijn-sprint: drie verschillende nummers, munten voor de goede volgorde', () => {
    const k = [kaart('m:1', 1990), kaart('m:2', 1970), kaart('m:3', 2010)];
    const t0 = speel(...RONDE, { type: 'minigame', id: 'sprint' });
    expect(pasToe(t0, { type: 'mgKaarten', kaarten: k.slice(0, 2), startMs: [0, 0] })).toBe(t0);
    expect(pasToe(t0, { type: 'mgKaarten', kaarten: [k[0], k[0], k[1]], startMs: [0, 0, 0] })).toBe(t0);
    const t = pasToe(pasToe(t0, { type: 'mgKaarten', kaarten: k, startMs: [0, 0, 0] }), {
      type: 'mgOnthul',
      antwoorden: { p0: juisteVolgorde(k), p1: 0, p2: juisteVolgorde(k) },
    });
    expect(t.fase).toMatchObject({ munten: { p0: SPRINT, p2: SPRINT } });
  });

  it('na de laatste ronde: eerst de minigame, dan de uitslag', () => {
    const t = speel(...RONDE, { type: 'minigame', id: 'dichtst' }, { type: 'overslaan' }, { type: 'volgende' }, ...RONDE2);
    expect(t.fase.soort).toBe('minigame');
    const eind = pasToe(pasToe(pasToe(t, { type: 'minigame', id: 'snelste' }), { type: 'overslaan' }), { type: 'volgende' });
    expect(eind.fase.soort).toBe('einde');
  });

  it('een gespeeld nummer kan niet nog een keer, en ongedaan maken heeft een tekst', () => {
    const t = speel(...RONDE, { type: 'minigame', id: 'dichtst' });
    expect(pasToe(t, { type: 'mgKaarten', kaarten: [kaart('s:a', 1980)], startMs: [0] })).toBe(t);
    expect(laatsteActieTekst({ type: 'mgOnthul', antwoorden: {} })).toBe('onthullen');
    expect(laatsteActieTekst({ type: 'minigame', id: 'sprint' })).toBe('minigame kiezen');
  });
});
