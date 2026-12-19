import { describe, expect, it } from 'vitest';
import {
  aantalJokers,
  laatsteActieTekst,
  pasToe,
  speelAf,
  vakVoorPlaat,
  valstrikKandidaten,
  waaromNiet,
  type Actie,
  type KaartInfo,
  type Speler,
  type Toestand,
} from './motor';
import { GOEDKOOPSTE, MAX_SPULLEN, SPULLEN, VALSTRIK, type SpulId } from './spullen';

const kaart = (sleutel: string, jaar: number): KaartInfo => ({ sleutel, jaar, titel: `Titel ${sleutel}`, artiest: `Artiest ${sleutel}` });
const START: Actie = {
  type: 'start',
  bord: 'kroeg',
  namen: ['Anna', 'Bram', 'Chris'],
  rondes: 5,
  setIds: ['nl'],
  startKaarten: [kaart('s:a', 1980), kaart('s:b', 1995), kaart('s:c', 2005)],
  minigames: true,
  winkel: true,
};
const begin = () => speelAf([START])!;

/** Past een speler aan (standaard wie aan de beurt is; alleen voor tests). */
const met = (t: Toestand, wijzig: Partial<Speler>, i = t.aanBeurt): Toestand => ({
  ...t,
  spelers: t.spelers.map((s, j) => (j === i ? { ...s, ...wijzig } : s)),
});
const alle = (t: Toestand, ...acties: Actie[]) => acties.reduce(pasToe, t);
const munten = (t: Toestand) => t.spelers.map((s) => s.munten);
/** De Platenzaken van De Kroeg liggen op vak 11 en 36. */
const WINKEL = 11;

describe('Platenzaak', () => {
  it('stopt als je erlangs loopt; daarna loop je verder', () => {
    const t = pasToe(met(begin(), { vak: 9, munten: 20 }), { type: 'gooi', worp: 3 });
    expect(t.fase).toEqual({ soort: 'winkel', rest: 1 });
    expect(t.spelers[0].vak).toBe(WINKEL);
    const n = pasToe(t, { type: 'winkelUit' });
    expect(n.spelers[0].vak).toBe(12);
    expect(n.fase.soort).toBe('geland');
  });

  it('landen op de Platenzaak: eerst winkelen, dan is je beurt klaar', () => {
    const t = pasToe(met(begin(), { vak: 10, munten: 20 }), { type: 'gooi', worp: 1 });
    expect(t.fase).toEqual({ soort: 'winkel', rest: 0 });
    expect(pasToe(t, { type: 'volgende' })).toBe(t);
    expect(pasToe(t, { type: 'winkelUit' }).fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'winkel' } });
  });

  it('kopen kost de prijs en vult je rugzak, hooguit drie spullen', () => {
    let t = pasToe(met(begin(), { vak: 10, munten: 50 }), { type: 'gooi', worp: 1 });
    t = alle(t, { type: 'winkelKoop', spul: 'tourbus' }, { type: 'winkelKoop', spul: 'hint' }, { type: 'winkelKoop', spul: 'hint' });
    expect(t.spelers[0]).toMatchObject({ munten: 50 - 12 - 5 - 5, spullen: ['tourbus', 'hint', 'hint'] });
    expect(MAX_SPULLEN).toBe(3);
    expect(pasToe(t, { type: 'winkelKoop', spul: 'hint' })).toBe(t);
  });

  it('te weinig munten voor een spul, een onbekend spul of buiten de winkel: niets', () => {
    const t = pasToe(met(begin(), { vak: 10, munten: 7 }), { type: 'gooi', worp: 1 });
    expect(pasToe(t, { type: 'winkelKoop', spul: 'dubbel' })).toBe(t);
    expect(pasToe(t, { type: 'winkelKoop', spul: 'iets' as SpulId })).toBe(t);
    const buiten = met(begin(), { munten: 50 });
    expect(pasToe(buiten, { type: 'winkelKoop', spul: 'hint' })).toBe(buiten);
    expect(pasToe(buiten, { type: 'winkelUit' })).toBe(buiten);
  });

  it('valt er niets te kopen, dan loop je door met een melding', () => {
    const arm = pasToe(met(begin(), { vak: 9, munten: GOEDKOOPSTE - 1 }), { type: 'gooi', worp: 2 });
    expect(arm.fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'winkel' } });
    expect(arm.beurt).toContainEqual({ soort: 'winkelVoorbij', reden: 'munten' });
    const vol = pasToe(met(begin(), { vak: 9, munten: 50, spullen: ['roof', 'roof', 'roof'] }), { type: 'gooi', worp: 2 });
    expect(vol.beurt).toContainEqual({ soort: 'winkelVoorbij', reden: 'vol' });
  });

  it('de prijzen uit het ontwerp', () => {
    expect(Object.fromEntries(SPULLEN.map((s) => [s.id, s.prijs]))).toEqual({ dubbel: 8, hint: 5, valstrik: 6, tourbus: 12, roof: 30 });
  });

  it('in een tour van vóór T5 blijft de Platenzaak dicht', () => {
    const oud = speelAf([{ ...START, winkel: undefined }])!;
    expect(pasToe(met(oud, { vak: 9, munten: 50 }), { type: 'gooi', worp: 2 }).fase).toMatchObject({ soort: 'geland', uitkomst: { soort: 'later' } });
  });
});

describe('Spullen gebruiken', () => {
  it('alleen vóór het gooien en alleen wat je hebt', () => {
    const t = begin();
    expect(pasToe(t, { type: 'gebruik', spul: 'dubbel' })).toBe(t);
    const na = pasToe(met(t, { spullen: ['dubbel'] }), { type: 'gooi', worp: 1 });
    expect(pasToe(na, { type: 'gebruik', spul: 'dubbel' })).toBe(na);
  });

  it('dubbele dobbelsteen: één worp met twee stenen', () => {
    const t = pasToe(met(begin(), { spullen: ['dubbel', 'dubbel'] }), { type: 'gebruik', spul: 'dubbel' });
    expect(t.dubbel).toBe(true);
    expect(t.spelers[0].spullen).toEqual(['dubbel']);
    expect(pasToe(t, { type: 'gebruik', spul: 'dubbel' })).toBe(t); // niet twee keer in één beurt
    expect(pasToe(t, { type: 'gooi', worp: 4 })).toBe(t);
    expect(pasToe(t, { type: 'gooi', worp: 8, stenen: [6, 1] })).toBe(t);
    expect(pasToe(t, { type: 'gooi', worp: 8, stenen: [7, 1] })).toBe(t);
    const n = pasToe(t, { type: 'gooi', worp: 8, stenen: [6, 2] });
    expect(n).toMatchObject({ worp: 8, stenen: [6, 2], dubbel: false });
    expect(n.spelers[0].vak).toBe(8);
  });

  it('zonder dubbele dobbelsteen tellen twee stenen niet', () => {
    const t = begin();
    expect(pasToe(t, { type: 'gooi', worp: 8, stenen: [6, 2] })).toBe(t);
  });

  it('tourbus: naar het vak vóór de gouden plaat, en daarna gewoon gooien', () => {
    const t = pasToe(met(begin(), { vak: 30, spullen: ['tourbus'], munten: 15 }), { type: 'gebruik', spul: 'tourbus' });
    expect(t.spelers[0]).toMatchObject({ vak: 23, spullen: [], munten: 15 });
    expect(t.fase.soort).toBe('gooien');
    expect(pasToe(t, { type: 'gooi', worp: 1 }).fase.soort).toBe('plaat');
  });

  it('tourbus: op een vak met twee wegen ernaartoe de dichtstbijzijnde; er al staan = niet gebruiken', () => {
    const t = { ...met(begin(), { vak: 41, spullen: ['tourbus'] }), plaatVak: 34 };
    expect(vakVoorPlaat(t)).toBe(45);
    expect(vakVoorPlaat(met(t, { vak: 20 }))).toBe(33);
    const er = met(t, { vak: 33 });
    expect(waaromNiet(er, 'tourbus')).not.toBeNull();
    expect(pasToe(er, { type: 'gebruik', spul: 'tourbus' })).toBe(er);
  });

  it('platenroof: een gouden plaat van een ander, alleen als die er een heeft', () => {
    const t = met(begin(), { spullen: ['roof'] });
    expect(waaromNiet(t, 'roof')).not.toBeNull();
    const rijk = met(t, { platen: 2 }, 1);
    expect(pasToe(rijk, { type: 'gebruik', spul: 'roof' })).toBe(rijk);
    expect(pasToe(rijk, { type: 'gebruik', spul: 'roof', van: 'p0' })).toBe(rijk);
    expect(pasToe(rijk, { type: 'gebruik', spul: 'roof', van: 'p2' })).toBe(rijk);
    const n = pasToe(rijk, { type: 'gebruik', spul: 'roof', van: 'p1' });
    expect(n.spelers.map((s) => s.platen)).toEqual([1, 1, 0]);
    expect(n.spelers[0].spullen).toEqual([]);
  });
});

describe('Valstrik', () => {
  const gelegd = (vak = 1) => pasToe(met(begin(), { spullen: ['valstrik'] }), { type: 'gebruik', spul: 'valstrik', vak });

  it('op een gewoon vak, één per vak', () => {
    const t = met(gelegd(), { spullen: ['valstrik'] });
    expect(t.valstrikken).toEqual([{ vak: 1, van: 'p0' }]);
    for (const vak of [0, 1, 2, WINKEL, 99]) expect(pasToe(t, { type: 'gebruik', spul: 'valstrik', vak })).toBe(t);
    expect(pasToe(t, { type: 'gebruik', spul: 'valstrik' })).toBe(t);
    expect(valstrikKandidaten(t)).not.toContain(1);
  });

  it('wie erop landt, betaalt de eigenaar; daarna gebeurt het gewone vak, en hij blijft liggen', () => {
    let t = { ...met(gelegd(), { munten: 10 }, 1), aanBeurt: 1 };
    t = pasToe(t, { type: 'gooi', worp: 1 });
    expect(munten(t)).toEqual([VALSTRIK, 10 - VALSTRIK + 3, 0]);
    expect(t.beurt).toContainEqual({ soort: 'valstrik', van: 'p0', bedrag: VALSTRIK });
    expect(t.valstrikken).toHaveLength(1);
  });

  it('hooguit wat je hebt; je eigen valstrik en erlangs lopen kosten niets', () => {
    const arm = pasToe({ ...met(gelegd(), { munten: 2 }, 1), aanBeurt: 1 }, { type: 'gooi', worp: 1 });
    expect(munten(arm)).toEqual([2, 3, 0]);
    expect(munten(pasToe(met(gelegd(), { munten: 10 }), { type: 'gooi', worp: 1 }))[0]).toBe(13);
    const langs = pasToe({ ...met(gelegd(), { munten: 10 }, 1), aanBeurt: 1 }, { type: 'gooi', worp: 4 });
    expect(munten(langs)).toEqual([0, 10, 0]);
  });
});

describe('Hint-joker', () => {
  it('telt als joker; de hint-joker uit de rugzak gaat eerst op', () => {
    let t = pasToe(met(begin(), { vak: 2, jokers: 1, spullen: ['hint', 'roof'] }), { type: 'gooi', worp: 1 });
    expect(aantalJokers(t.spelers[0])).toBe(2);
    t = alle(t, { type: 'trek', kaart: kaart('x', 1990), startMs: 0 }, { type: 'joker', hint: 'puntjesTitel' });
    expect(t.spelers[0]).toMatchObject({ jokers: 1, spullen: ['roof'] });
    t = pasToe(t, { type: 'joker', hint: 'puntjesArtiest' });
    expect(aantalJokers(t.spelers[0])).toBe(0);
    expect(pasToe(t, { type: 'joker', hint: 'eersteLetterTitel' })).toBe(t);
  });

  it('duel: allebei met een eigen joker, zolang je nog niet geraden hebt', () => {
    let t = pasToe(met(met(begin(), { vak: 26, jokers: 1 }), { spullen: ['hint', 'hint'] }, 1), { type: 'gooi', worp: 1 });
    t = alle(t, { type: 'uitdagen', tegen: 'p1' }, { type: 'trek', kaart: kaart('x', 1990), startMs: 0 });
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel' })).toBe(t); // zonder speler
    expect(pasToe(met(t, { jokers: 1 }, 2), { type: 'joker', hint: 'puntjesTitel', speler: 'p2' }).fase).toEqual(t.fase);
    t = alle(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p0' }, { type: 'gok', speler: 'p0', jaar: 1985 });
    expect(pasToe(met(t, { jokers: 1 }), { type: 'joker', hint: 'puntjesArtiest', speler: 'p0' }).fase).toEqual(t.fase);
    t = pasToe(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p1' });
    expect(t.fase).toMatchObject({
      hints: [
        { speler: 'p0', hint: 'puntjesTitel', nr: 0 },
        { speler: 'p1', hint: 'puntjesTitel', nr: 0 },
      ],
    });
    expect(t.spelers.map(aantalJokers)).toEqual([0, 1, 0]);
  });

  it('minigame: per fragment een hint, tot het onthullen', () => {
    const ronde: Actie[] = [0, 1, 2].flatMap((): Actie[] => [{ type: 'gooi', worp: 1 }, { type: 'volgende' }]);
    let t = met(alle(begin(), ...ronde, { type: 'minigame', id: 'sprint' }), { spullen: ['hint', 'hint', 'hint'] }, 1);
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p1', nr: 0 })).toBe(t); // nog geen nummers
    t = pasToe(t, { type: 'mgKaarten', kaarten: [kaart('x', 1990), kaart('y', 1970), kaart('z', 2010)], startMs: [0, 0, 0] });
    t = pasToe(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p1', nr: 2 });
    expect(t.fase).toMatchObject({ hints: [{ speler: 'p1', hint: 'puntjesTitel', nr: 2 }] });
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p1', nr: 2 })).toBe(t);
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p1', nr: 3 })).toBe(t);
    t = pasToe(t, { type: 'mgOnthul', antwoorden: { p0: 0, p1: 2, p2: 0 } });
    expect(pasToe(t, { type: 'joker', hint: 'puntjesTitel', speler: 'p1', nr: 0 })).toBe(t);
  });
});

describe('Ongedaan maken', () => {
  it('elk spul wordt netjes teruggedraaid (opnieuw afspelen zonder de laatste actie)', () => {
    // Anna legt een valstrik op vak 14 en loopt verder; alles via echte acties vanaf de start.
    const acties: Actie[] = [START];
    const doe = (a: Actie) => {
      const oud = speelAf(acties)!;
      acties.push(a);
      const nieuw = speelAf(acties)!;
      expect(nieuw, JSON.stringify(a)).not.toEqual(oud);
      expect(speelAf(acties.slice(0, -1))).toEqual(oud);
      return nieuw;
    };
    // Ronde 1 en 2: iedereen een muntvak; Anna wint twee minigames (10 + 10 munten).
    const anderen = (worp: number): Actie[] => [0, 1].flatMap((): Actie[] => [{ type: 'gooi', worp }, { type: 'volgende' }]);
    const minigame = (nr: string): Actie[] => [
      { type: 'minigame', id: 'dichtst' },
      { type: 'mgKaarten', kaarten: [kaart(nr, 1990)], startMs: [0] },
      { type: 'mgOnthul', antwoorden: { p0: 1990, p1: 1980, p2: 1970 } },
      { type: 'volgende' },
    ];
    for (const a of [{ type: 'gooi', worp: 1 }, { type: 'volgende' }, ...anderen(1), ...minigame('m1')] as Actie[]) doe(a);
    // Ronde 2: Anna van 1 naar 7 (muntvak), de anderen van 1 naar 7.
    for (const a of [{ type: 'gooi', worp: 6 }, { type: 'volgende' }, ...anderen(6), ...minigame('m2')] as Actie[]) doe(a);
    // Ronde 3: Anna van 7 langs de Platenzaak (11).
    doe({ type: 'gooi', worp: 5 });
    const winkel = speelAf(acties)!;
    expect(winkel.fase).toEqual({ soort: 'winkel', rest: 1 });
    const voor = winkel.spelers[0].munten;
    doe({ type: 'winkelKoop', spul: 'valstrik' });
    doe({ type: 'winkelKoop', spul: 'tourbus' });
    expect(speelAf(acties)!.spelers[0].munten).toBe(voor - 18);
    doe({ type: 'winkelUit' });
    expect(speelAf(acties)!.spelers[0].vak).toBe(12);
    for (const a of [{ type: 'volgende' }, ...anderen(2), ...minigame('m3')] as Actie[]) doe(a);
    // Ronde 4: de valstrik leggen en met de tourbus naar vak 23, vlak voor de gouden plaat.
    doe({ type: 'gebruik', spul: 'valstrik', vak: 14 });
    expect(speelAf(acties)!.valstrikken).toEqual([{ vak: 14, van: 'p0' }]);
    expect(doe({ type: 'gebruik', spul: 'tourbus' }).spelers[0]).toMatchObject({ vak: 23, spullen: [] });
  });

  it('heeft een tekst per actie', () => {
    expect(laatsteActieTekst({ type: 'gebruik', spul: 'tourbus' })).toBe('Tourbus gebruiken');
    expect(laatsteActieTekst({ type: 'winkelKoop', spul: 'hint' })).toBe('Hint-joker kopen');
    expect(laatsteActieTekst({ type: 'winkelUit' })).toBe('Platenzaak uit');
  });
});
