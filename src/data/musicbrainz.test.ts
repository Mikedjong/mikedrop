import { describe, expect, it } from 'vitest';
import { vroegsteJaar, type MbOpname } from './musicbrainz';

const opname = (title: string, artiest: string, datum: string, score = 100): MbOpname => ({
  title,
  score,
  'first-release-date': datum,
  'artist-credit': [{ name: artiest }],
});

describe('vroegsteJaar', () => {
  it('kiest het vroegste jaar van het juiste nummer', () => {
    const lijst = [
      opname('Bohemian Rhapsody', 'Queen', '1975-10-31'),
      opname('Bohemian Rhapsody (live)', 'Queen', '1986-07-12'),
      opname('Bohemian Rhapsody', 'Queen', '2011-03-14'),
    ];
    expect(vroegsteJaar(lijst, 'Bohemian Rhapsody', 'Queen')).toBe(1975);
  });

  it('negeert covers van andere artiesten en zwakke treffers', () => {
    const lijst = [
      opname('Bohemian Rhapsody', 'Panic! at the Disco', '1960-01-01'),
      opname('Bohemian Rhapsody', 'Queen', '1970', 40),
      opname('Bohemian Rhapsody', 'Queen', '1975'),
    ];
    expect(vroegsteJaar(lijst, 'Bohemian Rhapsody', 'Queen')).toBe(1975);
  });

  it('geeft null als er niets bruikbaars is', () => {
    expect(vroegsteJaar([opname('Iets anders', 'Queen', '1975')], 'Song', 'Queen')).toBeNull();
    expect(vroegsteJaar([opname('Song', 'Queen', '')], 'Song', 'Queen')).toBeNull();
  });

  it('controleert de naam niet bij zoeken op ISRC', () => {
    expect(vroegsteJaar([opname('Andere titel', 'X', '1981')], 'Song', 'Queen', false)).toBe(1981);
  });
});
