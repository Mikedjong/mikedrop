import { describe, expect, it } from 'vitest';
import type { Kaart, KaartSet } from '../data/model';
import { kaartSleutel, maakStapel, naarKaartInfo, trekKaart, trekKaarten, willekeurigStart } from './stapel';

const kaart = (id: string, trackId: string, artiest: string, titel: string, jaar = 1980): Kaart => ({
  id,
  trackId,
  artiest,
  titel,
  schoneArtiest: artiest,
  schoneTitel: titel,
  jaar,
  jaarGecontroleerd: true,
  verdacht: false,
});

const set = (id: string, kaarten: Kaart[]): KaartSet => ({
  schemaVersie: 1,
  id,
  naam: id.toUpperCase(),
  categorie: 'Test',
  volgendKaartNr: kaarten.length + 1,
  kaarten,
  aangemaakt: '',
  gewijzigd: '',
});

const a = set('a', [
  kaart('001', 'T1', 'Queen', 'Bohemian Rhapsody', 1975),
  kaart('002', 'T2', 'Doe Maar', 'Pa', 1983),
  kaart('003', 'T3', 'Onbekend', 'Zonder jaar', 0),
]);
const b = set('b', [
  kaart('001', 'T1', 'Queen', 'Bohemian Rhapsody', 1975), // zelfde track-ID
  kaart('002', 'T9', 'Doe Maar', 'Pa - Remastered', 1983), // ander ID, zelfde nummer
  kaart('003', 'T4', 'André Hazes', 'Een beetje verliefd', 1982),
]);

describe('maakStapel', () => {
  it('neemt alleen gekozen sets mee', () => {
    const s = maakStapel([a, b], ['b']);
    expect(s.kaarten.map(kaartSleutel)).toEqual(['b:001', 'b:002', 'b:003']);
  });

  it('ontdubbelt op track-ID én op artiest + titel', () => {
    const s = maakStapel([a, b], ['a', 'b']);
    expect(s.kaarten.map(kaartSleutel)).toEqual(['a:001', 'a:002', 'b:003']);
    expect(s.dubbel).toBe(2);
  });

  it('slaat kaarten zonder jaartal over', () => {
    expect(maakStapel([a], ['a']).zonderJaar).toBe(1);
  });
});

describe('trekKaart', () => {
  const stapel = maakStapel([a, b], ['a', 'b']).kaarten;

  it('trekt alleen kaarten die nog niet gespeeld zijn', () => {
    const getrokken = trekKaart(stapel, ['a:001', 'a:002'], () => 0.99);
    expect(getrokken && kaartSleutel(getrokken)).toBe('b:003');
  });

  it('gebruikt de toevalsgenerator', () => {
    expect(kaartSleutel(trekKaart(stapel, [], () => 0)!)).toBe('a:001');
    expect(kaartSleutel(trekKaart(stapel, [], () => 0.5)!)).toBe('a:002');
  });

  it('geeft null als alles gespeeld is', () => {
    expect(trekKaart(stapel, stapel.map(kaartSleutel))).toBeNull();
  });
});

describe('trekKaarten', () => {
  const stapel = maakStapel([a, b], ['a', 'b']).kaarten;
  it('trekt verschillende kaarten', () => {
    const k = trekKaarten(stapel, [], 3, () => 0)!;
    expect(k.map(kaartSleutel)).toEqual(['a:001', 'a:002', 'b:003']);
  });
  it('geeft null als er te weinig kaarten zijn', () => {
    expect(trekKaarten(stapel, ['a:001'], 3)).toBeNull();
  });
  it('zet een kaart om voor de spelmotor', () => {
    expect(naarKaartInfo(stapel[0])).toEqual({ sleutel: 'a:001', jaar: 1975, titel: 'Bohemian Rhapsody', artiest: 'Queen' });
  });
});

describe('willekeurigStart', () => {
  it('ligt tussen de grenzen', () => {
    expect(willekeurigStart(30, 60, () => 0)).toBe(30_000);
    expect(willekeurigStart(30, 60, () => 0.5)).toBe(45_000);
  });
});
