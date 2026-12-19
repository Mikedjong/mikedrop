// Regels van het Festivalterrein en de Wereldtournee, de finale en de bonusplaten.
import { describe, expect, it } from 'vitest';
import { bepaalBonus } from './bonus';
import { BORDEN, OPTREDEN, VALVAK, type BordId } from './borden';
import { afstand, isFinale, pasToe, plaatKandidaten, speelAf, spulPrijs, vakVoorPlaat, valstrikKandidaten, type Actie, type KaartInfo, type Speler, type Toestand } from './motor';
import { GRATIS_SPULLEN } from './spullen';

const kaart = (sleutel: string, jaar: number): KaartInfo => ({ sleutel, jaar, titel: sleutel, artiest: sleutel });
const begin = (bord: BordId, extra: Partial<Extract<Actie, { type: 'start' }>> = {}) =>
  speelAf([
    {
      type: 'start', bord, namen: ['Anna', 'Bram', 'Chris'], rondes: 10, setIds: ['nl'], minigames: true, winkel: true, finale: true,
      startKaarten: [kaart('a', 1980), kaart('b', 1990), kaart('c', 2000)], ...extra,
    },
  ])!;
const met = (t: Toestand, w: Partial<Speler>, i = t.aanBeurt): Toestand => ({ ...t, spelers: t.spelers.map((s, j) => (j === i ? { ...s, ...w } : s)) });
const doe = (t: Toestand, ...a: Actie[]) => a.reduce(pasToe, t);
const vanaf = (t: Toestand, vak: number, worp = 1, w: Partial<Speler> = {}) => doe(met(t, { vak, ...w }), { type: 'gooi', worp });
const munten = (t: Toestand) => t.spelers.map((s) => s.munten);
const vakVan = (bord: BordId, plek: string) => BORDEN[bord].vakken.findIndex((v) => v.plek === plek);
/** Alsof de laatste speler van de ronde net geland is. */
const rondeKlaar = (t: Toestand, ronde: number): Toestand => ({ ...t, ronde, aanBeurt: 2, fase: { soort: 'geland', vak: 0, uitkomst: { soort: 'start' } } });

describe('Festivalterrein', () => {
  it('backstage kost 5 munten en brengt je snel naar de overkant', () => {
    const t = vanaf(begin('festival'), 19, 4, { munten: 12 });
    expect(t.fase).toEqual({ soort: 'route', rest: 4, opties: [20, 56] });
    const n = doe(t, { type: 'route', naar: 56 });
    expect(n.beurt).toContainEqual({ soort: 'tol', naar: 56, bedrag: 5 });
    expect(n.spelers[0].vak).toBe(49);
    expect(n.spelers[0].munten).toBe(12 - 5 + 3);
  });

  it('te weinig munten voor backstage: gewoon verder, met een melding', () => {
    const t = vanaf(begin('festival'), 19, 2, { munten: 4 });
    expect(t.beurt).toContainEqual({ soort: 'routeTeDuur', naar: 56, prijs: 5 });
    expect(t.spelers[0].vak).toBe(21);
    expect(afstand('festival', 19, 48)).toBe(3);
    expect(afstand('festival', 19, 48, 4)).toBe(29);
  });

  it('Danstent: langs lopen en de minigame na deze ronde kiezen', () => {
    const d = vakVan('festival', 'danstent');
    let t = vanaf(begin('festival'), d - 1, 2);
    expect(t.fase).toEqual({ soort: 'danstent', rest: 1 });
    t = doe(t, { type: 'kiesMinigame', id: 'sprint' });
    expect(t.gekozenMinigame).toBe('sprint');
    const n = doe(rondeKlaar(t, 1), { type: 'volgende' });
    expect(n.fase).toMatchObject({ soort: 'minigame', id: 'sprint', extra: false });
    expect(n).toMatchObject({ gekozenMinigame: null, vorigeMinigame: 'sprint' });
    expect(vanaf(begin('festival', { minigames: false }), d - 1, 2).fase.soort).not.toBe('danstent');
  });

  it('Foodtrucks: een gratis spul, maar geen platenroof; met een volle rugzak niets', () => {
    const v = vakVan('festival', 'foodtrucks');
    const t = vanaf(begin('festival'), v - 1);
    expect(t.fase.soort).toBe('foodtrucks');
    expect(doe(t, { type: 'gratis', spul: 'roof' })).toBe(t);
    expect(GRATIS_SPULLEN).not.toContain('roof');
    const n = doe(t, { type: 'gratis', spul: 'tourbus' });
    expect(n.spelers[0]).toMatchObject({ spullen: ['tourbus'], munten: 0 });
    expect(n.fase.soort).toBe('geland');
    expect(vanaf(begin('festival'), v - 1, 1, { spullen: ['hint', 'hint', 'hint'] }).fase).toMatchObject({ uitkomst: { soort: 'niets' } });
  });

  it('Camping: de volgende beurt gaat voorbij, daarna doe je weer mee', () => {
    const t = vanaf(begin('festival'), vakVan('festival', 'camping') - 1);
    expect(t.spelers[0].slaapt).toBe(true);
    let n = doe(t, { type: 'volgende' });
    expect(n.aanBeurt).toBe(1);
    n = doe(rondeKlaar(n, 1), { type: 'volgende' }, { type: 'overslaan' }, { type: 'volgende' });
    expect(n).toMatchObject({ ronde: 2, aanBeurt: 1, nieuws: [{ soort: 'slaapt', wie: 'p0' }] });
    expect(n.spelers[0].slaapt).toBe(false);
  });

  it('slaapt iedereen, dan gaat de ronde voorbij', () => {
    let t = begin('festival', { minigames: false });
    t = { ...rondeKlaar(t, 1), spelers: t.spelers.map((s) => ({ ...s, slaapt: true })) };
    expect(doe(t, { type: 'volgende' })).toMatchObject({ ronde: 3, aanBeurt: 0, fase: { soort: 'gooien' } });
  });

  it('Hoofdpodium: na elke 5 rondes krijgt iedereen munten', () => {
    const t = begin('festival', { minigames: false });
    expect(munten(doe(rondeKlaar(t, 4), { type: 'volgende' }))).toEqual([0, 0, 0]);
    const n = doe(rondeKlaar(t, 5), { type: 'volgende' });
    expect(munten(n)).toEqual([OPTREDEN, OPTREDEN, OPTREDEN]);
    expect(n.nieuws.map((x) => x.soort)).toEqual(['optreden', 'finale']);
  });
});

describe('Wereldtournee', () => {
  it('vluchten: in één stap naar de andere stad', () => {
    const t = vanaf(begin('wereld'), 10, 1, { munten: 9 });
    expect(t.fase).toMatchObject({ soort: 'route', opties: [11, 52] });
    expect(doe(t, { type: 'route', naar: 52 }).spelers[0]).toMatchObject({ vak: 52, munten: 1 });
    expect(vanaf(begin('wereld'), 9).fase).toMatchObject({ uitkomst: { soort: 'vliegveld' } });
  });

  it('valstrikken van het bord kosten 5 munten (hooguit wat je hebt)', () => {
    expect(vanaf(begin('wereld'), 5, 1, { munten: 9 }).spelers[0].munten).toBe(9 - VALVAK);
    expect(vanaf(begin('wereld'), 5, 1, { munten: 2 }).fase).toMatchObject({ uitkomst: { soort: 'valvak', bedrag: 2 } });
  });

  it('Londen: alles 2 munten goedkoper, in Tokio de gewone prijs', () => {
    const t = vanaf(begin('wereld'), 20, 1, { munten: 3 });
    expect(t.fase.soort).toBe('winkel');
    expect(doe(t, { type: 'winkelKoop', spul: 'hint' }).spelers[0]).toMatchObject({ munten: 0, spullen: ['hint'] });
    expect(spulPrijs(met(begin('wereld'), { vak: 59 }), 'hint')).toBe(5);
  });

  it('muziekvak: kaart en munten alleen als plek én artiest goed zijn', () => {
    const t = doe(vanaf(begin('wereld'), 0, 1), { type: 'trek', kaart: kaart('x', 1985), startMs: 0 }, { type: 'leg', plek: 1 });
    expect(t.fase).toMatchObject({ soort: 'muziekUitslag', goed: true });
    expect(t.spelers[0]).toMatchObject({ munten: 0 });
    const fout = doe(t, { type: 'titel', ja: false });
    expect(fout.fase).toMatchObject({ uitkomst: { goed: false, artiestFout: true, bedrag: 0 } });
    expect(fout.spelers[0].tijdlijn).toHaveLength(1);
    const artiest = doe(t, { type: 'titel', ja: false, artiest: true }).spelers[0];
    expect([artiest.munten, artiest.tijdlijn.length]).toEqual([5, 2]);
    expect(doe(t, { type: 'titel', ja: true }).spelers[0].munten).toBe(7);
  });

  it('Theater: een extra minigame naar keuze, daarna de volgende speler', () => {
    let t = vanaf(begin('wereld'), vakVan('wereld', 'theater') - 1);
    expect(t.fase).toMatchObject({ soort: 'minigame', id: null, extra: true });
    t = doe(t, { type: 'minigame', id: 'snelste' }, { type: 'mgKaarten', kaarten: [kaart('m', 1970)], startMs: [0] }, { type: 'mgOnthul', antwoorden: {} }, { type: 'mgWinnaar', speler: 'p2' });
    expect(t.spelers[2]).toMatchObject({ munten: 8, minigames: 1 });
    expect(doe(t, { type: 'volgende' })).toMatchObject({ ronde: 1, aanBeurt: 1, fase: { soort: 'gooien' } });
  });

  it('Karaoke in Tokio levert 8 munten op', () => {
    const t = doe(vanaf(begin('wereld'), vakVan('wereld', 'karaoke') - 1), { type: 'trek', kaart: kaart('k', 1999), startMs: 0 }, { type: 'onthul' }, { type: 'titel', ja: true });
    expect(t.spelers[0].munten).toBe(8);
  });

  it('de gouden plaat verhuist na elke 3 rondes, naar een gewoon vak', () => {
    const t = begin('wereld', { minigames: false });
    const naar = plaatKandidaten(t)[4];
    expect(doe(rondeKlaar(t, 2), { type: 'volgende', plaatNaar: naar }).plaatVak).toBe(46);
    const n = doe(rondeKlaar(t, 3), { type: 'volgende', plaatNaar: naar });
    expect(n).toMatchObject({ plaatVak: naar, nieuws: [{ soort: 'plaatVerhuist' }] });
    expect(doe(rondeKlaar(t, 3), { type: 'volgende', plaatNaar: 10 }).plaatVak).toBe(46);
    for (const k of [...plaatKandidaten(t), ...valstrikKandidaten(t)]) expect(['val', 'vlucht', 'plek', 'start', 'winkel']).not.toContain(BORDEN.wereld.vakken[k].soort);
  });

  it('de tourbus stopt niet voor een betaalde vlucht', () => {
    expect(vakVoorPlaat(met({ ...begin('wereld'), plaatVak: 52 }, { vak: 5 }))).toBe(51);
  });
});

describe('finale en bonusplaten', () => {
  it('in de laatste 5 rondes tellen munt- en pechvakken dubbel', () => {
    const t = begin('kroeg');
    expect(isFinale({ ...t, ronde: 5 })).toBe(false);
    expect(vanaf({ ...t, ronde: 6 }, 0).fase).toMatchObject({ uitkomst: { bedrag: 6, dubbel: true } });
    expect(vanaf({ ...t, ronde: 6 }, 16, 1, { munten: 10 }).spelers[0].munten).toBe(4);
    expect(vanaf({ ...begin('kroeg', { finale: undefined }), ronde: 10 }, 0).spelers[0].munten).toBe(3);
  });

  it('telt verdiende munten, ook als je ze weer uitgeeft', () => {
    const t = vanaf(begin('kroeg'), 39, 2, { munten: 0 });
    expect(t.spelers[0].verdiend).toBe(8);
    expect(met(t, { munten: 0 }).spelers[0].verdiend).toBe(8);
  });

  it('gelijk = allebei een plaat, niets gescoord = niemand, zonder minigames geen kampioen', () => {
    const s = begin('kroeg').spelers.map((x, i) => ({ ...x, verdiend: [9, 9, 4][i] }));
    expect(bepaalBonus(s, true)).toEqual([
      { id: 'muziek', aantal: 0, winnaars: [] },
      { id: 'munten', aantal: 9, winnaars: ['p0', 'p1'] },
      { id: 'minigames', aantal: 0, winnaars: [] },
    ]);
    expect(bepaalBonus(s, false).map((b) => b.id)).toEqual(['muziek', 'munten']);
  });

  it('na de laatste ronde eerst de bonusplaten, dan de winnaar', () => {
    const basis = met(begin('kroeg', { minigames: false }), { verdiend: 30 }, 1);
    const t = doe(rondeKlaar(basis, 10), { type: 'volgende' });
    expect(t.fase.soort).toBe('bonus');
    expect(t.spelers.map((s) => s.platen)).toEqual([0, 1, 0]);
    expect(doe(t, { type: 'volgende' })).toMatchObject({ fase: { soort: 'einde' }, winnaars: ['p1'] });
  });

  it('een oude tour (zonder finale) gaat meteen naar de winnaar', () => {
    expect(doe(rondeKlaar(begin('kroeg', { minigames: false, finale: undefined }), 10), { type: 'volgende' }).fase.soort).toBe('einde');
  });
});
