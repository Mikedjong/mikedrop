import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSIE, type KaartSet } from './model';
import { leesSet, naarJson } from './uitwisselen';

const set: KaartSet = {
  schemaVersie: SCHEMA_VERSIE,
  id: 'nlvolk',
  naam: 'Volkszangers',
  categorie: 'Nederlandstalig',
  kleur: '#FF4FB0',
  volgendKaartNr: 3,
  aangemaakt: '2026-12-15T00:00:00.000Z',
  gewijzigd: '2026-12-15T00:00:00.000Z',
  kaarten: [
    {
      id: '001',
      trackId: '4u7EnebtmKWzUH433cf5Qv',
      artiest: 'Queen',
      titel: 'Bohemian Rhapsody - Remastered 2011',
      schoneArtiest: 'Queen',
      schoneTitel: 'Bohemian Rhapsody',
      jaar: 1975,
      jaarGecontroleerd: true,
      verdacht: true,
      jaarVoorstel: null,
      extra: { land: 'VK' },
    },
  ],
};

describe('export en import', () => {
  it('leest een geëxporteerde set ongewijzigd terug', () => {
    const terug = leesSet(naarJson(set));
    expect(terug.kaarten).toEqual(set.kaarten);
    expect(terug.id).toBe('nlvolk');
    expect(terug.volgendKaartNr).toBe(3);
  });

  it('vult ontbrekende velden aan', () => {
    const minimaal = JSON.stringify({
      id: 'mini',
      naam: 'Mini',
      kaarten: [{ trackId: '4u7EnebtmKWzUH433cf5Qv', artiest: 'Queen', titel: 'Song - Live', jaar: 1980 }],
    });
    const s = leesSet(minimaal);
    expect(s.kaarten[0].schoneTitel).toBe('Song');
    expect(s.kaarten[0].id).toBe('001');
    expect(s.volgendKaartNr).toBe(2);
    expect(s.categorie).toBe('Overig');
  });

  it('weigert ongeldige bestanden met een duidelijke melding', () => {
    expect(() => leesSet('geen json')).toThrow('geen geldig JSON');
    expect(() => leesSet('{"naam":"x"}')).toThrow('geen Mike Drop-kaartset');
    expect(() => leesSet('{"id":"x","naam":"X","kaarten":[{"trackId":"kort"}]}')).toThrow('Kaart 1');
    expect(() => leesSet('{"id":"Hoofd Letters","naam":"X","kaarten":[]}')).toThrow('naam of ID');
  });

  it('gooit hoezen van onbekende sites weg', () => {
    const k = { ...set.kaarten[0], hoesUrl: 'https://evil.example/x.png' };
    const s = leesSet(JSON.stringify({ ...set, kaarten: [k] }));
    expect(s.kaarten[0].hoesUrl).toBeUndefined();
  });
});
