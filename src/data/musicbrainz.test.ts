import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrukFout, naamQuery, vroegsteJaar, zoekJaar, type MbOpname } from './musicbrainz';
import type { Kaart } from './model';

describe('naamQuery', () => {
  it('zoekt op titel en artiest, optioneel t/m een jaar', () => {
    expect(naamQuery('Song "2"', 'Queen')).toBe('recording:"Song \\"2\\"" AND artist:"Queen"');
    expect(naamQuery('Song', 'Queen', 1978)).toBe(
      'recording:"Song" AND artist:"Queen" AND firstreleasedate:[* TO 1978-12-31]',
    );
  });
});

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

describe('zoekJaar', () => {
  const kaart = (jaar: number, isrc?: string) =>
    ({
      id: '001', trackId: 'x', artiest: 'Queen', titel: 'Song', schoneArtiest: 'Queen', schoneTitel: 'Song',
      jaar, jaarGecontroleerd: false, verdacht: false, isrc,
    }) as Kaart;
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function draai(k: Kaart, antwoorden: Response[]) {
    const fetchMock = vi.fn(async (_url: string) => antwoorden.shift() ?? json({ recordings: [], count: 0 }));
    vi.stubGlobal('fetch', fetchMock);
    const wachten: number[] = [];
    const uitkomst = zoekJaar(k, { bijWachten: (s) => s && wachten.push(s) });
    await vi.runAllTimersAsync();
    return { jaar: await uitkomst, fetchMock, wachten };
  }

  it('zoekt alleen t/m het Spotify-jaar en negeert latere jaren', async () => {
    const { jaar, fetchMock } = await draai(kaart(1982, 'NLA108200001'), [
      json({ recordings: [{ title: 'Song', 'first-release-date': '1997-01-01' }] }), // ISRC: heruitgave
      json({ recordings: [], count: 0 }),
    ]);
    expect(jaar).toBeNull();
    expect(decodeURIComponent(String(fetchMock.mock.calls[1][0]))).toContain('firstreleasedate:[* TO 1982-12-31]');
  });

  it('vindt een eerder jaar en probeert opnieuw als MusicBrainz druk is', async () => {
    const opname = { title: 'Song', score: 100, 'first-release-date': '1975-10-31', 'artist-credit': [{ name: 'Queen' }] };
    const { jaar, wachten } = await draai(kaart(2011), [
      new Response(null, { status: 503 }),
      json({ recordings: [opname], count: 1 }),
    ]);
    expect(jaar).toBe(1975);
    expect(wachten).toEqual([2]);
  });

  it('geeft na herhaald "druk" een duidelijke fout', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    const uitkomst = zoekJaar(kaart(2011)).catch((e) => e);
    await vi.runAllTimersAsync();
    expect(await uitkomst).toBeInstanceOf(DrukFout);
  });
});
