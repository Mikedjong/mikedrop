import { beforeEach, describe, expect, it, vi } from 'vitest';
import { koppelLink } from './config';
import { lees, schrijf } from './db';
import {
  bewaarTv,
  eigenTvCode,
  haalVanTv,
  leesActieveTv,
  leesTvCode,
  leesTvs,
  leesTvStand,
  meldAanTv,
  nieuweTvNaam,
  spelOpTv,
  toonOpTv,
  TV_LIJST,
  vergeetTv,
  zetActieveTv,
} from './tv';

vi.mock('./db', () => ({
  SERVERTIJD: { '.sv': 'timestamp' },
  lees: vi.fn(),
  schrijf: vi.fn(async () => null),
}));

const opslag = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => opslag.get(k) ?? null,
  setItem: (k: string, v: string) => void opslag.set(k, v),
  removeItem: (k: string) => void opslag.delete(k),
});
vi.stubGlobal('location', { origin: 'https://mikedjong.github.io' });

const TV = 'ABCDEFGHJKMN';
const TV2 = 'PQRSTUVWXYZ2';
const SPEL = '345678934567';
const SV = { '.sv': 'timestamp' };

beforeEach(() => {
  opslag.clear();
  vi.clearAllMocks();
});

describe('tv-code en links', () => {
  it('neemt de code uit het adres, anders uit de opslag, anders een nieuwe', () => {
    const maak = () => 'NNNNNNNNNNNN';
    expect(eigenTvCode(`#${TV}`, TV2, maak)).toBe(TV);
    expect(eigenTvCode('', TV2, maak)).toBe(TV2);
    expect(eigenTvCode('#onzin', null, maak)).toBe('NNNNNNNNNNNN');
    expect(eigenTvCode('', null)).toMatch(/^[A-HJKMNP-Z2-9]{12}$/);
  });

  it('leest de tv-code uit de QR-code en uit wat er getypt is', () => {
    expect(leesTvCode(koppelLink(TV))).toBe(TV);
    expect(leesTvCode('abcd-efgh-jkmn')).toBe(TV);
  });

  it('ziet andere codes niet aan voor een tv', () => {
    expect(leesTvCode(`https://mikedjong.github.io/mikedrop/#/mee/${TV}`)).toBeNull();
    expect(leesTvCode(`https://mikedjong.github.io/mikedrop/tv#${TV}`)).toBeNull();
    expect(leesTvCode('MK:set1:12')).toBeNull();
    expect(leesTvCode('ABCD')).toBeNull();
  });
});

describe('wat de tv toont', () => {
  it('leest alleen een stand met een tijd en een geldige spelcode', () => {
    expect(leesTvStand(null)).toBeNull();
    expect(leesTvStand({ spel: SPEL })).toBeNull();
    expect(leesTvStand({ tijd: 5 })).toEqual({ tijd: 5, spel: null });
    expect(leesTvStand({ tijd: 5, spel: 'hallo' })).toEqual({ tijd: 5, spel: null });
    expect(leesTvStand({ tijd: 5, spel: SPEL })).toEqual({ tijd: 5, spel: SPEL });
  });

  it('volgt een nieuw spel, en probeert een verdwenen spel pas weer na een nieuwe tik', () => {
    const eerste = { tijd: 1, spel: SPEL };
    expect(spelOpTv(eerste, null)).toBe(SPEL);
    expect(spelOpTv(eerste, eerste)).toBeNull();
    expect(spelOpTv({ tijd: 2, spel: TV2 }, eerste)).toBe(TV2);
    expect(spelOpTv({ tijd: 3, spel: SPEL }, eerste)).toBe(SPEL);
    expect(spelOpTv({ tijd: 4, spel: null }, null)).toBeNull();
  });
});

describe('de tv’s van deze telefoon', () => {
  it('koppelt, geeft een naam en koppelt los', () => {
    expect(nieuweTvNaam(leesTvs())).toBe('Tv');
    bewaarTv(TV, 'Tv');
    bewaarTv(TV2, nieuweTvNaam(leesTvs()));
    bewaarTv(TV, 'Woonkamer');
    expect(leesTvs()).toEqual([
      { code: TV, naam: 'Woonkamer' },
      { code: TV2, naam: 'Tv 2' },
    ]);
    vergeetTv(TV);
    expect(leesTvs()).toEqual([{ code: TV2, naam: 'Tv 2' }]);
  });

  it('gaat niet stuk van kapotte opslag', () => {
    opslag.set(TV_LIJST, 'geen json');
    expect(leesTvs()).toEqual([]);
    opslag.set(TV_LIJST, '[null, {"code": "kort"}]');
    expect(leesTvs()).toEqual([]);
  });

  it('laat de tv 24 uur meelopen, en niet na loskoppelen', () => {
    bewaarTv(TV, 'Tv');
    zetActieveTv(TV, 1000);
    expect(leesActieveTv(undefined, 1000 + 23 * 3600_000)?.code).toBe(TV);
    expect(leesActieveTv(undefined, 1000 + 25 * 3600_000)).toBeNull();
    zetActieveTv(TV);
    vergeetTv(TV);
    bewaarTv(TV, 'Tv');
    expect(leesActieveTv()).toBeNull();
  });
});

describe('schrijven naar de tv', () => {
  it('zet alleen een spelcode en de servertijd neer', async () => {
    await toonOpTv(TV, SPEL);
    await haalVanTv(TV);
    expect(vi.mocked(schrijf).mock.calls).toEqual([
      [`tv/${TV}`, { spel: SPEL, tijd: SV }],
      [`tv/${TV}`, { tijd: SV }],
    ]);
  });

  it('haalt bij het koppelen een spel dat al op de tv staat niet weg', async () => {
    vi.mocked(lees).mockResolvedValueOnce({ tijd: 1, spel: SPEL }).mockResolvedValueOnce(null);
    await meldAanTv(TV);
    await meldAanTv(TV);
    expect(vi.mocked(schrijf).mock.calls).toEqual([
      [`tv/${TV}`, { spel: SPEL, tijd: SV }],
      [`tv/${TV}`, { tijd: SV }],
    ]);
  });
});
