// Tournee online: geen spoilers in wat er verstuurd wordt, en wie wat mag.
import { describe, expect, it } from 'vitest';
import { pasToe, speelAf, type Actie, type KaartInfo, type Toestand } from '../tournee/motor';
import { leesTour, leesTourVerzoeken, publiekeTour, tourMag, tourOpen, type TourExtra, type TourStaat } from './tourneeProtocol';

// Herkenbare geheimen: die mogen vóór het onthullen nergens in het bericht staan.
const geheim: KaartInfo = { sleutel: 'GEHEIMSLEUTEL', jaar: 1937, titel: 'GEHEIMTITEL', artiest: 'GEHEIMARTIEST' };
const open = (s: string, jaar: number): KaartInfo => ({ sleutel: s, jaar, titel: `T${s}`, artiest: `A${s}` });
const extra: TourExtra = {
  koppelingen: { u1: { spelerId: 'p0' }, u2: { spelerId: 'p1' } },
  afgehandeld: {},
  hintOpties: {},
  hintsUit: [],
  hintKeuze: [],
  tekst: '',
  nieuws: [],
  volgende: '',
  speelt: false,
  bezig: false,
  opening: null,
  rolt: 0,
  tempo: 'rustig',
  decennia: [1980],
  keuzes: ['dichtst', 'snelste', 'sprint'],
  fragment: 0,
  geantwoord: [],
  gebuzzd: null,
};
const begin = (acties: Actie[] = []) =>
  speelAf([
    { type: 'start', bord: 'kroeg', namen: ['Anna', 'Bram', 'Chris'], rondes: 10, setIds: ['x'], minigames: true, winkel: true, finale: true, startKaarten: [open('a', 1980), open('b', 1990), open('c', 2000)] },
    ...acties,
  ])!;
const zet = (t: Toestand, fase: Toestand['fase'], aanBeurt = t.aanBeurt): Toestand => ({ ...t, fase, aanBeurt });
/** Wat er echt over de lijn gaat: Firebase laat null en lege lijsten weg. */
const overDeLijn = (s: TourStaat) =>
  leesTour(JSON.parse(JSON.stringify(s, (_k, v) => (v === null || (typeof v === 'object' && v && !Object.keys(v).length) ? undefined : v))))!;
const stuur = (t: Toestand, e: Partial<TourExtra> = {}) => publiekeTour(t, { ...extra, ...e });
const zonderGeheim = (s: TourStaat) => expect(JSON.stringify(s)).not.toContain('GEHEIM');

const muziek = zet(begin(), { soort: 'muziek', vraag: { soort: 'tijdlijn' }, hints: [], kaart: geheim, startMs: 12345 });
const duel = zet(begin(), { soort: 'duel', tegen: 'p1', gokken: { p0: 1955 }, hints: [], kaart: geheim, startMs: 0 });
const mg = zet(begin(), { soort: 'minigame', id: 'dichtst', kaarten: [geheim], startMs: [0], hints: [], antwoorden: null, munten: null, extra: false });

describe('geen spoilers', () => {
  it('muziek, karaoke, duel en minigame: niets over het nummer vóór het onthullen', () => {
    zonderGeheim(stuur(muziek));
    zonderGeheim(stuur(zet(begin(), { soort: 'karaoke', hints: [], kaart: geheim, startMs: 0 })));
    zonderGeheim(stuur(duel));
    zonderGeheim(stuur(mg));
    zonderGeheim(stuur(zet(begin(), { soort: 'minigame', id: 'sprint', kaarten: [geheim, geheim, geheim], startMs: [0, 0, 0], hints: [], antwoorden: null, munten: null, extra: false })));
  });

  it('bij een duel zie je wie er geraden heeft, niet welk jaartal', () => {
    const f = stuur(duel).fase;
    expect(f).toMatchObject({ soort: 'duel', gegokt: ['p0'], getrokken: true });
    expect(JSON.stringify(f)).not.toContain('1955');
  });

  it('na het onthullen gaan jaar, titel en artiest mee, nooit de kaartsleutel', () => {
    const t = pasToe(muziek, { type: 'leg', plek: 0 });
    const s = stuur(t);
    expect(s.fase).toMatchObject({ soort: 'muziekUitslag', kaart: { jaar: 1937, titel: 'GEHEIMTITEL' } });
    expect(JSON.stringify(s)).not.toContain('GEHEIMSLEUTEL');
  });

  it('een gekozen hint gaat mee als puntjes, niet als tekst', () => {
    const t = zet(begin(), { soort: 'muziek', vraag: { soort: 'tijdlijn' }, hints: ['puntjesTitel'], kaart: geheim, startMs: 0 });
    const s = stuur(t);
    zonderGeheim(s);
  });
});

describe('over de lijn', () => {
  it('lege lijsten en null komen er weer heel uit', () => {
    const s = overDeLijn(stuur(begin()));
    expect(s).toMatchObject({ bordId: 'kroeg', fase: { soort: 'gooien' }, valstrikken: [], pad: [], worp: null, winnaars: [], nieuws: [] });
    expect(s.spelers[0].spullen).toEqual([]);
    expect(s.spelers[0].tijdlijn).toHaveLength(1);
  });

  it('een minigame zonder winnaar is wel klaar', () => {
    const t = pasToe(pasToe(zet(begin(), { soort: 'minigame', id: 'snelste', kaarten: [geheim], startMs: [0], hints: [], antwoorden: null, munten: null, extra: false }), { type: 'mgOnthul', antwoorden: {} }), { type: 'mgWinnaar', speler: null });
    const f = overDeLijn(stuur(t)).fase;
    expect(f).toMatchObject({ soort: 'minigame', onthuld: { klaar: true, munten: {} } });
  });

  it('het gewone spel en onbekende staten worden niet als tour gelezen', () => {
    expect(leesTour({ schema: 1, spelers: [] })).toBeNull();
    expect(leesTour(null)).toBeNull();
  });
});

describe('wie wat mag', () => {
  it('alleen wie aan de beurt is gooit; tijdens de animatie even niemand', () => {
    const s = stuur(begin());
    expect(tourMag(s, 'p0', 'gooi')).toBe(true);
    expect(tourMag(s, 'p1', 'gooi')).toBe(false);
    expect(tourMag(s, 'p0', 'volgende')).toBe(false);
    expect(tourMag(stuur(begin(), { bezig: true }), 'p0', 'gooi')).toBe(false);
  });

  it('muziekvak: eerst trekken, dan pas neerleggen en jokers', () => {
    const leeg = stuur(zet(begin(), { soort: 'muziek', vraag: { soort: 'tijdlijn' }, hints: [], kaart: null, startMs: 0 }));
    expect(tourMag(leeg, 'p0', 'trek')).toBe(true);
    expect(tourMag(leeg, 'p0', 'leg')).toBe(false);
    const vol = stuur(muziek);
    expect(tourMag(vol, 'p0', 'leg')).toBe(true);
    expect(tourMag(vol, 'p0', 'joker')).toBe(false); // geen jokers
    expect(tourMag(vol, 'p1', 'leg')).toBe(false);
  });

  it('duel: allebei raden één keer, een derde niet', () => {
    const s = stuur(duel);
    expect(tourMag(s, 'p0', 'gok')).toBe(false);
    expect(tourMag(s, 'p1', 'gok')).toBe(true);
    expect(tourMag(s, 'p2', 'gok')).toBe(false);
  });

  it('minigame: iedereen antwoordt één keer; volgende pas na de uitslag', () => {
    const s = stuur(mg, { geantwoord: ['p1'] });
    expect(tourMag(s, 'p0', 'mgAntwoord')).toBe(true);
    expect(tourMag(s, 'p1', 'mgAntwoord')).toBe(false);
    expect(tourMag(s, 'p2', 'mgBuzz')).toBe(false);
    expect(tourMag(s, 'p2', 'volgende')).toBe(false);
    const klaar = stuur(pasToe(mg, { type: 'mgOnthul', antwoorden: { p0: 1950, p1: 1960, p2: 1970 } }));
    expect(tourMag(klaar, 'p2', 'volgende')).toBe(true);
  });

  it('verzoeken van een andere beurt, al afgehandeld of zonder speler vallen af', () => {
    const s = stuur(begin());
    const v = leesTourVerzoeken({
      u1: { soort: 'tour', actie: 'gooi', id: 'x1', beurt: s.beurtNr, tijd: 2 },
      u2: { soort: 'tour', actie: 'gooi', id: 'x2', beurt: s.beurtNr + 1, tijd: 1 },
      u3: { soort: 'tour', actie: 'gooi', id: 'x3', beurt: s.beurtNr, tijd: 1 },
      u4: { soort: 'trek', id: 'x4', beurt: s.beurtNr },
      u5: { soort: 'tour', actie: 'hack', id: 'x5', beurt: s.beurtNr },
    });
    expect(v.map((x) => x.uid)).toEqual(['u1', 'u2', 'u3']);
    expect(tourOpen(s, v, s.koppelingen, {}).map((x) => x.id)).toEqual(['x1']);
    expect(tourOpen(s, v, s.koppelingen, { u1: 'x1' })).toEqual([]);
  });
});
