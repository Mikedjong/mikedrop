import { describe, expect, it } from 'vitest';
import { BORDEN } from './borden';
import {
  afstand,
  bepaalWinnaars,
  BAR,
  DUEL,
  KARAOKE,
  laatsteActieTekst,
  leider,
  MIKESTER,
  MUZIEK_GOED,
  MUZIEK_TITEL,
  pasToe,
  plaatKandidaten,
  plekKlopt,
  referentie,
  speelAf,
  type Actie,
  type KaartInfo,
  type Toestand,
} from './motor';

const bord = BORDEN.kroeg;
const kaart = (sleutel: string, jaar: number): KaartInfo => ({ sleutel, jaar, titel: `Titel ${sleutel}`, artiest: `Artiest ${sleutel}` });
const START: Actie = {
  type: 'start',
  bord: 'kroeg',
  namen: ['Anna', 'Bram'],
  rondes: 2,
  setIds: ['nl'],
  startKaarten: [kaart('s:a', 1980), kaart('s:b', 1995)],
};

function speel(...acties: Actie[]): Toestand {
  const t = speelAf([START, ...acties]);
  if (!t) throw new Error('geen spel');
  return t;
}

/** Past de speler aan de beurt aan (alleen voor tests). */
function met(t: Toestand, wijzig: Partial<Toestand['spelers'][number]>, i = t.aanBeurt): Toestand {
  return { ...t, spelers: t.spelers.map((s, j) => (j === i ? { ...s, ...wijzig } : s)) };
}

/** Zet de speler aan de beurt op `van` en gooit. */
const gooiVanaf = (t: Toestand, van: number, worp = 1, extra: Partial<Toestand['spelers'][number]> = {}) =>
  pasToe(met(t, { vak: van, ...extra }), { type: 'gooi', worp });

const alle = (t: Toestand, ...acties: Actie[]) => acties.reduce(pasToe, t);

describe('Tournee: beginnen', () => {
  it('iedereen staat op Start met één open kaart, de plaat ligt op zijn beginplek', () => {
    const t = speel();
    expect(t.spelers.map((s) => [s.naam, s.vak, s.munten, s.platen, s.tijdlijn.length])).toEqual([
      ['Anna', 0, 0, 0, 1],
      ['Bram', 0, 0, 0, 1],
    ]);
    expect(t.gespeeld).toEqual(['s:a', 's:b']);
    expect(t.setIds).toEqual(['nl']);
    expect(t.plaatVak).toBe(bord.plaatStart);
    expect(t.fase.soort).toBe('gooien');
  });

  it('weigert te weinig of te veel spelers, rare rondes en een verkeerd aantal startkaarten', () => {
    expect(speelAf([{ ...START, namen: ['Anna', ' '] } as Actie])).toBeNull();
    expect(speelAf([{ ...START, namen: Array.from({ length: 9 }, (_, i) => `S${i}`) } as Actie])).toBeNull();
    expect(speelAf([{ ...START, rondes: 0 } as Actie])).toBeNull();
    expect(speelAf([{ ...START, startKaarten: [kaart('x', 1990)] } as Actie])).toBeNull();
    expect(speelAf([{ type: 'gooi', worp: 3 }])).toBeNull();
  });

  it('een tour van vóór T2 (zonder sets) begint met lege tijdlijnen', () => {
    const t = speelAf([{ type: 'start', bord: 'kroeg', namen: ['A', 'B'], rondes: 10 }])!;
    expect(t.spelers[0].tijdlijn).toEqual([]);
    expect(t.setIds).toEqual([]);
  });
});

describe('Tournee: lopen en eenvoudige vakken', () => {
  it('muntvak: 3 munten', () => {
    const t = gooiVanaf(speel(), 0);
    expect(t.spelers[0].vak).toBe(1);
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'munten', bedrag: 3 } });
    expect(t.spelers[0].munten).toBe(3);
  });

  it('jokervak geeft een joker', () => {
    expect(gooiVanaf(speel(), 3).spelers[0].jokers).toBe(1);
  });

  it('pechvak kost 3 munten, maar nooit meer dan je hebt', () => {
    expect(gooiVanaf(speel(), 16, 1, { munten: 10 }).spelers[0].munten).toBe(7);
    expect(gooiVanaf(speel(), 16, 1, { munten: 2 }).spelers[0].munten).toBe(0);
  });

  it('langs Start: 5 munten tourgeld', () => {
    const t = gooiVanaf(speel(), 39, 2);
    expect(t.beurt).toContainEqual({ soort: 'tourgeld', bedrag: 5 });
    expect(t.spelers[0].munten).toBe(5 + 3);
  });

  it('een tour van vóór T5: de Platenzaak doet niets', () => {
    expect(gooiVanaf(speel(), 10).fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'later', vakSoort: 'winkel' } });
  });

  it('een worp buiten 1–6 of op het verkeerde moment telt niet', () => {
    const t = speel();
    expect(pasToe(t, { type: 'gooi', worp: 7 })).toBe(t);
    const na = pasToe(t, { type: 'gooi', worp: 1 });
    expect(pasToe(na, { type: 'gooi', worp: 2 })).toBe(na);
  });
});

describe('Tournee: splitsing', () => {
  it('stopt bij de splitsing en laat de route kiezen', () => {
    const t = gooiVanaf(speel(), 12, 3);
    expect(t.fase).toEqual({ soort: 'route', rest: 2, opties: [14, 40] });
    expect(pasToe(t, { type: 'route', naar: 99 })).toBe(t);
  });

  it('over de dansvloer of over de hoofdroute', () => {
    const t = gooiVanaf(speel(), 12, 3);
    expect(pasToe(t, { type: 'route', naar: 40 }).spelers[0].vak).toBe(41);
    expect(pasToe(t, { type: 'route', naar: 14 }).spelers[0].vak).toBe(15);
  });

  it('na de dansvloer ga je verder onderaan', () => {
    expect(gooiVanaf(speel(), 45).spelers[0].vak).toBe(34);
  });

  it('de dansvloer is korter', () => {
    expect(afstand('kroeg', 13, 34)).toBeLessThan(21);
  });
});

describe('Tournee: gouden plaat', () => {
  it('kopen: 15 munten eraf, een plaat erbij, de plaat verhuist en je loopt door', () => {
    let t = gooiVanaf(speel(), 23, 2, { munten: 20 });
    expect(t.fase).toEqual({ soort: 'plaat', rest: 1 });
    const naar = plaatKandidaten(t)[0];
    t = pasToe(t, { type: 'koop', ja: true, naar });
    expect(t.spelers[0]).toMatchObject({ platen: 1, munten: 5, vak: 25 });
    expect(t.plaatVak).toBe(naar);
  });

  it('niet kopen: je loopt gewoon door', () => {
    const t = pasToe(gooiVanaf(speel(), 23, 2, { munten: 20 }), { type: 'koop', ja: false });
    expect(t.spelers[0]).toMatchObject({ platen: 0, munten: 20, vak: 25 });
  });

  it('met te weinig munten loop je door, met een melding', () => {
    const t = gooiVanaf(speel(), 23, 2, { munten: 3 });
    expect(t.beurt).toContainEqual({ soort: 'teWeinig', prijs: 15 });
    expect(t.spelers[0].vak).toBe(25);
  });

  it('de nieuwe plek: nooit Start, de Platenzaak, een plek of een vak met een pion', () => {
    const t = gooiVanaf(speel(), 23, 2, { munten: 20 });
    const k = plaatKandidaten(t);
    expect(k).not.toContain(0);
    expect(k).not.toContain(11);
    expect(k).not.toContain(22);
    expect(k).not.toContain(24);
    expect(k).not.toContain(t.spelers[0].vak);
    expect(pasToe(t, { type: 'koop', ja: true, naar: 0 })).toBe(t);
  });
});

describe('Tournee: muziekvak', () => {
  // Vak 3 is een muziekvak; De Kroeg vraagt "vóór of na" een kaart uit je tijdlijn.
  const opMuziek = () => gooiVanaf(speel(), 2);

  it('vraagt vóór of na de middelste kaart van je tijdlijn', () => {
    const t = opMuziek();
    expect(t.fase).toMatchObject({ soort: 'muziek', vraag: { soort: 'voorNa', ref: { sleutel: 's:a' } }, kaart: null });
    expect(referentie([kaart('1', 1970), kaart('2', 1980), kaart('3', 1990)])?.sleutel).toBe('2');
  });

  it('eerst een nummer, dan pas antwoorden; een gespeelde kaart kan niet nog eens', () => {
    const t = opMuziek();
    expect(pasToe(t, { type: 'leg', plek: 0 })).toBe(t);
    expect(pasToe(t, { type: 'trek', kaart: kaart('s:a', 1980), startMs: 0 })).toBe(t);
    const n = pasToe(t, { type: 'trek', kaart: kaart('x', 1975), startMs: 30_000 });
    expect(n.fase).toMatchObject({ kaart: { sleutel: 'x' }, startMs: 30_000 });
    expect(n.gespeeld).toContain('x');
  });

  it('goed: kaart in je tijdlijn en 5 munten; artiest + titel erbij: 2 extra', () => {
    let t = alle(opMuziek(), { type: 'trek', kaart: kaart('x', 1975), startMs: 0 }, { type: 'leg', plek: 0 });
    expect(t.fase).toMatchObject({ soort: 'muziekUitslag', goed: true });
    expect(t.spelers[0].tijdlijn.map((k) => k.sleutel)).toEqual(['x', 's:a']);
    expect(t.spelers[0].munten).toBe(MUZIEK_GOED);
    t = pasToe(t, { type: 'titel', ja: true });
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'muziek', goed: true, titel: true, bedrag: MUZIEK_GOED + MUZIEK_TITEL } });
    expect(t.spelers[0].munten).toBe(MUZIEK_GOED + MUZIEK_TITEL);
  });

  it('fout: geen kaart en geen munten, maar artiest + titel levert wel 2 op', () => {
    let t = alle(opMuziek(), { type: 'trek', kaart: kaart('x', 1975), startMs: 0 }, { type: 'leg', plek: 1 });
    expect(t.fase).toMatchObject({ soort: 'muziekUitslag', goed: false });
    expect(t.spelers[0].tijdlijn).toHaveLength(1);
    t = pasToe(t, { type: 'titel', ja: true });
    expect(t.spelers[0].munten).toBe(MUZIEK_TITEL);
  });

  it('een gelijk jaartal is goed, aan beide kanten', () => {
    const t = pasToe(opMuziek(), { type: 'trek', kaart: kaart('x', 1980), startMs: 0 });
    expect(pasToe(t, { type: 'leg', plek: 0 }).fase).toMatchObject({ goed: true });
    expect(pasToe(t, { type: 'leg', plek: 1 }).fase).toMatchObject({ goed: true });
    expect(pasToe(t, { type: 'leg', plek: 2 })).toBe(t);
  });

  it('zonder kaart in je tijdlijn: een plek in de (lege) tijdlijn', () => {
    const t = gooiVanaf(speel(), 2, 1, { tijdlijn: [] });
    expect(t.fase).toMatchObject({ vraag: { soort: 'tijdlijn' } });
    const n = alle(t, { type: 'trek', kaart: kaart('x', 1975), startMs: 0 }, { type: 'leg', plek: 0 });
    expect(n.fase).toMatchObject({ goed: true });
  });

  it('plekKlopt kijkt naar de buren', () => {
    const tl = [kaart('1', 1970), kaart('2', 1990)];
    expect(plekKlopt(tl, 1, 1980)).toBe(true);
    expect(plekKlopt(tl, 0, 1980)).toBe(false);
    expect(plekKlopt(tl, 2, 1990)).toBe(true);
  });

  it('joker: een hint, de joker is op; dezelfde hint niet twee keer', () => {
    let t = gooiVanaf(speel(), 2, 1, { jokers: 2 });
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel' })).toBe(t);
    t = alle(t, { type: 'trek', kaart: kaart('x', 1975), startMs: 0 }, { type: 'joker', hint: 'puntjesTitel' });
    expect(t.spelers[0].jokers).toBe(1);
    expect(t.fase).toMatchObject({ hints: ['puntjesTitel'] });
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel' })).toBe(t);
  });

  it('geen nummers meer: overslaan, maar alleen vóór het afspelen', () => {
    const t = opMuziek();
    expect(pasToe(t, { type: 'overslaan' }).fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'geenMuziek' } });
    const n = pasToe(t, { type: 'trek', kaart: kaart('x', 1975), startMs: 0 });
    expect(pasToe(n, { type: 'overslaan' })).toBe(n);
  });
});

describe('Tournee: plekken van De Kroeg', () => {
  it('Bar: stoppen levert 2 munten op', () => {
    expect(gooiVanaf(speel(), 4).fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'munten', bedrag: BAR, plek: 'bar' } });
  });

  it('Karaoke: luisteren, onthullen en artiest + titel goed = 5 munten', () => {
    let t = gooiVanaf(speel(), 1);
    expect(t.fase.soort).toBe('karaoke');
    expect(pasToe(t, { type: 'onthul' })).toBe(t);
    t = alle(t, { type: 'trek', kaart: kaart('x', 1975), startMs: 0 }, { type: 'onthul' }, { type: 'titel', ja: true });
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'karaoke', titel: true, bedrag: KARAOKE } });
    expect(t.spelers[0].munten).toBe(KARAOKE);
  });

  it('Jukebox (langs lopen): kies het decennium van het volgende nummer', () => {
    let t = gooiVanaf(speel(), 21, 3);
    expect(t.fase).toEqual({ soort: 'jukebox', rest: 2 });
    expect(pasToe(t, { type: 'decennium', decennium: 1985 })).toBe(t);
    t = pasToe(t, { type: 'decennium', decennium: 1980 });
    expect(t.jukebox).toBe(1980);
    expect(t.spelers[0].vak).toBe(24);
  });

  it('Jukebox: het decennium geldt voor één nummer', () => {
    const t = { ...gooiVanaf(speel(), 2), jukebox: 1980 };
    expect(pasToe(t, { type: 'trek', kaart: kaart('x', 1984), startMs: 0 }).jukebox).toBeNull();
  });

  it('Biljart (langs lopen): wie je uitdaagt, duelleert na het landen', () => {
    let t = gooiVanaf(speel(), 25, 1);
    expect(t.fase).toEqual({ soort: 'biljart', rest: 0 });
    expect(pasToe(t, { type: 'uitdagen', tegen: 'p0' })).toBe(t);
    t = pasToe(t, { type: 'uitdagen', tegen: 'p1' });
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'niets', plek: 'biljart' } });
    t = pasToe(t, { type: 'volgende' });
    expect(t.fase).toMatchObject({ soort: 'duel', tegen: 'p1' });
    expect(t.aanBeurt).toBe(0);
  });

  it('Biljart: overslaan mag', () => {
    const t = pasToe(gooiVanaf(speel(), 25, 1), { type: 'uitdagen', tegen: null });
    expect(t.duelTegen).toBeNull();
    expect(pasToe(t, { type: 'volgende' }).aanBeurt).toBe(1);
  });
});

describe('Tournee: duel', () => {
  const opDuel = () => gooiVanaf(speel(), 26);

  it('kies een tegenstander, dan pas een nummer', () => {
    let t = opDuel();
    expect(t.fase).toMatchObject({ soort: 'duel', tegen: '' });
    expect(pasToe(t, { type: 'trek', kaart: kaart('x', 1983), startMs: 0 })).toBe(t);
    expect(pasToe(t, { type: 'uitdagen', tegen: 'p0' })).toBe(t);
    t = pasToe(t, { type: 'uitdagen', tegen: 'p1' });
    expect(t.fase).toMatchObject({ tegen: 'p1' });
  });

  it('wie het dichtst bij het jaartal zit, krijgt 5 munten van de ander', () => {
    let t = met(alle(opDuel(), { type: 'uitdagen', tegen: 'p1' }, { type: 'trek', kaart: kaart('x', 1983), startMs: 0 }), { munten: 9 }, 1);
    t = pasToe(t, { type: 'gok', speler: 'p0', jaar: 1980 });
    expect(pasToe(t, { type: 'gok', speler: 'p0', jaar: 1990 })).toBe(t);
    t = pasToe(t, { type: 'gok', speler: 'p1', jaar: 1990 });
    expect(t.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'duel', winnaar: 'p0', bedrag: DUEL } });
    expect(t.spelers.map((s) => s.munten)).toEqual([DUEL, 4]);
  });

  it('nooit meer dan de verliezer heeft; gelijk = niemand', () => {
    const basis = met(alle(opDuel(), { type: 'uitdagen', tegen: 'p1' }, { type: 'trek', kaart: kaart('x', 1983), startMs: 0 }), { munten: 2 }, 1);
    const t = alle(basis, { type: 'gok', speler: 'p0', jaar: 1983 }, { type: 'gok', speler: 'p1', jaar: 1970 });
    expect(t.spelers.map((s) => s.munten)).toEqual([2, 0]);
    const gelijk = alle(basis, { type: 'gok', speler: 'p0', jaar: 1980 }, { type: 'gok', speler: 'p1', jaar: 1986 });
    expect(gelijk.fase).toMatchObject({ uitkomst: { winnaar: null, bedrag: 0 } });
  });

  it('alleen de twee duellisten raden', () => {
    const t3 = speelAf([{ ...START, namen: ['A', 'B', 'C'], startKaarten: undefined }])!;
    const t = alle(gooiVanaf(t3, 26), { type: 'uitdagen', tegen: 'p1' }, { type: 'trek', kaart: kaart('x', 1983), startMs: 0 });
    expect(pasToe(t, { type: 'gok', speler: 'p2', jaar: 1983 })).toBe(t);
  });
});

describe('Tournee: Mikester!-vak en verrassingen', () => {
  it('Mikester!: steel 5 munten van iemand (of wat die heeft)', () => {
    const t = met(gooiVanaf(speel(), 34), { munten: 8 }, 1);
    expect(t.fase.soort).toBe('mikester');
    expect(pasToe(t, { type: 'steel', van: 'p0' })).toBe(t);
    const n = pasToe(t, { type: 'steel', van: 'p1' });
    expect(n.spelers.map((s) => s.munten)).toEqual([MIKESTER, 3]);
    expect(pasToe(t, { type: 'steel', van: null }).fase).toMatchObject({ uitkomst: { soort: 'mikester', van: null } });
  });

  const opVerrassing = (t = speel()) => gooiVanaf(t, 7);

  it('verrassingsvak: wacht op de getrokken kaart', () => {
    const t = opVerrassing();
    expect(t.fase.soort).toBe('verrassing');
    expect(pasToe(t, { type: 'verrassing', id: 'bestaatniet' as never })).toBe(t);
  });

  it('Radiohit: iedereen 2 munten; Gitaar kapot: 4 eraf (hooguit wat je hebt)', () => {
    expect(pasToe(opVerrassing(), { type: 'verrassing', id: 'radiohit' }).spelers.map((s) => s.munten)).toEqual([2, 2]);
    const t = met(opVerrassing(), { munten: 3 });
    expect(pasToe(t, { type: 'verrassing', id: 'gitaar' }).spelers[0].munten).toBe(0);
  });

  it('Royalty’s: 1 munt per kaart in je tijdlijn; Feestje: iedereen met munten betaalt 1', () => {
    expect(pasToe(opVerrassing(), { type: 'verrassing', id: 'royalty' }).spelers[0].munten).toBe(1);
    const t = met(opVerrassing(), { munten: 4 }, 1);
    expect(pasToe(t, { type: 'verrassing', id: 'feest' }).spelers.map((s) => s.munten)).toEqual([1, 3]);
  });

  it('Verkeerde tourbus: ruil van plek met de leider', () => {
    const t = met(opVerrassing(), { platen: 1, vak: 30 }, 1);
    expect(leider(t)).toBe('p1');
    const n = pasToe(t, { type: 'verrassing', id: 'ruil' });
    expect(n.spelers.map((s) => s.vak)).toEqual([30, 8]);
    // Ben je zelf de leider (of is er geen), dan gebeurt er niets.
    const zelf = met(opVerrassing(), { platen: 1 });
    expect(pasToe(zelf, { type: 'verrassing', id: 'ruil' }).spelers.map((s) => s.vak)).toEqual([8, 0]);
  });
});

describe('Tournee: rondes en winnaar', () => {
  it('na de laatste speler van de laatste ronde is het spel uit', () => {
    let t = speelAf([{ ...START, rondes: 1 }])!;
    t = alle(t, { type: 'gooi', worp: 1 }, { type: 'volgende' });
    expect(t.aanBeurt).toBe(1);
    t = alle(t, { type: 'gooi', worp: 1 }, { type: 'volgende' });
    expect(t.fase.soort).toBe('einde');
    expect(t.winnaars).toEqual(['p0', 'p1']);
  });

  it('meeste platen wint; gelijk = meeste munten; nog gelijk = gedeeld', () => {
    const s = (id: string, platen: number, munten: number) => ({ id, naam: id, vak: 0, jokers: 0, platen, munten, spullen: [], tijdlijn: [], verdiend: 0, minigames: 0, slaapt: false });
    expect(bepaalWinnaars([s('a', 2, 1), s('b', 1, 40)])).toEqual(['a']);
    expect(bepaalWinnaars([s('a', 1, 10), s('b', 1, 12)])).toEqual(['b']);
    expect(bepaalWinnaars([s('a', 1, 10), s('b', 1, 10), s('c', 0, 99)])).toEqual(['a', 'b']);
  });

  it('volgende kan alleen na het landen', () => {
    const t = speel();
    expect(pasToe(t, { type: 'volgende' })).toBe(t);
    const m = gooiVanaf(speel(), 2);
    expect(pasToe(m, { type: 'volgende' })).toBe(m);
  });
});

describe('Tournee: ongedaan maken', () => {
  it('dezelfde acties geven altijd hetzelfde spel', () => {
    const acties: Actie[] = [
      { type: 'gooi', worp: 3 },
      { type: 'trek', kaart: kaart('x', 1975), startMs: 0 },
      { type: 'leg', plek: 0 },
      { type: 'titel', ja: false },
      { type: 'volgende' },
      { type: 'gooi', worp: 1 },
    ];
    expect(speel(...acties)).toEqual(speel(...acties));
    expect(speel(...acties).spelers[0].munten).toBe(MUZIEK_GOED);
  });

  it('heeft een tekst per actie', () => {
    expect(laatsteActieTekst({ type: 'gooi', worp: 3 })).toBe('gooien');
    expect(laatsteActieTekst({ type: 'koop', ja: true, naar: 3 })).toBe('gouden plaat kopen');
    expect(laatsteActieTekst({ type: 'leg', plek: 0 })).toBe('antwoord');
    expect(laatsteActieTekst({ type: 'steel', van: 'p1' })).toBe('Mikester!');
    expect(laatsteActieTekst(undefined)).toBeNull();
  });
});
