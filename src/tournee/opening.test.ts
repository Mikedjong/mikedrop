// De opening van een minigame: welke uitleg erbij hoort, de eerste keer of niet,
// wie er op Start mag tikken, en niets over het nummer vóór "Start!".
import { describe, expect, it } from 'vitest';
import { publiekeTour, tourMag, type TourExtra } from '../online/tourneeProtocol';
import { BORDEN } from './borden';
import { speelAf, type Actie, type KaartInfo, type Toestand } from './motor';
import { alGezien, leesOpening, openingInhoud, openingSoort, wachtOpStart, type Opening } from './opening';

const kaart = (s: string, jaar: number): KaartInfo => ({ sleutel: s, jaar, titel: `T${s}`, artiest: `A${s}` });
const start: Actie = { type: 'start', bord: 'kroeg', namen: ['Anna', 'Bram', 'Chris'], rondes: 10, setIds: ['x'], minigames: true, winkel: true, finale: true, startKaarten: [kaart('a', 1980), kaart('b', 1990), kaart('c', 2000)] };
const t = speelAf([start])!;
const met = (fase: Toestand['fase']): Toestand => ({ ...t, fase });
const duel = met({ soort: 'duel', tegen: 'p1', gokken: {}, hints: [], kaart: null, startMs: 0 });
const opening: Opening = { soort: 'duel', moment: 'uitleg', tel: 3, kort: false, decennium: null };
const extra: TourExtra = {
  koppelingen: {}, afgehandeld: {}, hintOpties: {}, hintsUit: [], hintKeuze: [], tekst: '', nieuws: [], volgende: '',
  speelt: false, bezig: true, opening, rolt: 0, tempo: 'rustig', decennia: [], keuzes: [], fragment: 0, geantwoord: [], gebuzzd: null,
};

describe('opening', () => {
  it('hoort bij een muziekonderdeel zonder nummer', () => {
    expect(openingSoort(t)).toBeNull();
    expect(openingSoort(met({ soort: 'karaoke', hints: [], kaart: null, startMs: 0 }))).toBe('karaoke');
    expect(openingSoort(met({ soort: 'karaoke', hints: [], kaart: kaart('z', 1999), startMs: 0 }))).toBeNull();
    expect(openingSoort(duel)).toBe('duel');
    expect(openingSoort(met({ soort: 'duel', tegen: '', gokken: {}, hints: [], kaart: null, startMs: 0 }))).toBeNull();
    expect(openingSoort(met({ soort: 'muziek', vraag: { soort: 'tijdlijn' }, hints: [], kaart: null, startMs: 0 }))).toBe('tijdlijn');
    expect(openingSoort(met({ soort: 'minigame', id: 'sprint', kaarten: [], startMs: [], hints: [], antwoorden: null, munten: null, extra: false }))).toBe('sprint');
  });

  it('neemt de bedragen uit de code', () => {
    const g = { bordId: 'kroeg' as const, naam: 'Anna' };
    expect(openingInhoud('karaoke', g).plaatjes[2].tekst).toBe(`+${BORDEN.kroeg.karaoke} munten`);
    expect(openingInhoud('voorNa', { ...g, refJaar: 1980 }).plaatjes[1].tekst).toBe('Vóór of na 1980?');
    expect(openingInhoud('duel', { ...g, tegen: 'Bram' }).onder).toBe('Anna VS Bram');
  });

  it('weet of de uitleg al eens geweest is', () => {
    expect(alGezien([start], 'duel')).toBe(false);
    expect(alGezien([start], 'voorNa')).toBe(false);
    const gehad: Actie[] = [start, { type: 'gooi', worp: 3 }, { type: 'trek', kaart: kaart('d', 1970), startMs: 0 }];
    expect(speelAf(gehad)!.fase).toMatchObject({ soort: 'muziek' });
    // Elk soort muziekvak telt als dezelfde uitleg.
    expect(alGezien(gehad, 'artiest')).toBe(true);
    expect(alGezien(gehad, 'karaoke')).toBe(false);
  });

  it('wacht op Start bij een duel en de groepsminigames', () => {
    expect(['duel', 'dichtst', 'snelste', 'sprint'].every((s) => wachtOpStart(s as Opening['soort']))).toBe(true);
    expect(wachtOpStart('karaoke')).toBe(false);
    expect(wachtOpStart('voorNa')).toBe(false);
  });

  it('tijdens de opening kan alleen Start, bij een duel voor de twee duellisten', () => {
    const s = publiekeTour(duel, extra);
    expect(tourMag(s, 'p0', 'openingStart')).toBe(true);
    expect(tourMag(s, 'p1', 'openingStart')).toBe(true);
    expect(tourMag(s, 'p2', 'openingStart')).toBe(false);
    expect(tourMag(s, 'p0', 'trek')).toBe(false);
    expect(tourMag(publiekeTour(duel, { ...extra, opening: { ...opening, moment: 'tel' } }), 'p0', 'openingStart')).toBe(false);
  });

  it('gaat heel over de lijn en zegt niets over het nummer', () => {
    expect(leesOpening(JSON.parse(JSON.stringify(opening)))).toEqual(opening);
    expect(leesOpening(undefined)).toBeNull();
    expect(leesOpening({ soort: 'hack', moment: 'uitleg' })).toBeNull();
    expect(publiekeTour(duel, extra).fase).toMatchObject({ soort: 'duel', getrokken: false });
  });
});
