import { beforeEach, describe, expect, it, vi } from 'vitest';
import { spotify, SpotifyFout } from './api';
import { GeenApparaatFout, hervatOpApparaat, speelOpApparaat, wachttijden, type Apparaat } from './speler';

vi.mock('./api', async (origineel) => ({ ...(await origineel<typeof import('./api')>()), spotify: vi.fn() }));

const telefoon = (actief: boolean): Apparaat => ({
  id: 's25',
  name: 'Galaxy S25',
  type: 'Smartphone',
  is_active: actief,
  is_restricted: false,
  supports_volume: true,
  volume_percent: 70,
});

/** Nagebootste Spotify: per verzoek een antwoord of fout, en een logboek. */
function nepSpotify(regels: (pad: string, methode: string) => unknown) {
  const log: string[] = [];
  vi.mocked(spotify).mockImplementation(async (pad: string, init: RequestInit = {}) => {
    const methode = init.method ?? 'GET';
    log.push(`${methode} ${pad.split('?')[0]}`);
    const uit = regels(pad, methode);
    if (uit instanceof Error) throw uit;
    return uit as never;
  });
  return log;
}

const nietGevonden = () => new SpotifyFout(404, 'Niet gevonden bij Spotify.');
const nietBeschikbaar = () => new SpotifyFout(400, 'Spotify begreep het verzoek niet.');

const opslag = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => opslag.get(k) ?? null,
  setItem: (k: string, v: string) => void opslag.set(k, v),
  removeItem: (k: string) => void opslag.delete(k),
  clear: () => opslag.clear(),
});

beforeEach(() => {
  wachttijden.naOverzetten = 0;
  wachttijden.opApparaat = 0;
  vi.mocked(spotify).mockReset();
  localStorage.clear();
});

describe('speelOpApparaat', () => {
  it('actieve telefoon: meteen afspelen, niets overzetten', async () => {
    const log = nepSpotify((pad) => (pad.includes('devices') ? { devices: [telefoon(true)] } : null));
    await expect(speelOpApparaat('abc', 's25')).resolves.toBe('s25');
    expect(log).toEqual(['GET /me/player/devices', 'PUT /me/player/play']);
  });

  it('apparaat nog niet bekend in de app: zoekt het zelf op', async () => {
    nepSpotify((pad) => (pad.includes('devices') ? { devices: [telefoon(true)] } : null));
    await expect(speelOpApparaat('abc', '')).resolves.toBe('s25');
  });

  it('telefoon slaapt (niet actief): eerst overzetten, dan afspelen', async () => {
    const log = nepSpotify((pad) => (pad.includes('devices') ? { devices: [telefoon(false)] } : null));
    await speelOpApparaat('abc', 's25');
    expect(log).toEqual(['GET /me/player/devices', 'PUT /me/player', 'PUT /me/player/play']);
  });

  it('Spotify meldt zich pas na een paar tellen weer aan', async () => {
    let keer = 0;
    nepSpotify((pad) => (pad.includes('devices') ? { devices: ++keer < 3 ? [] : [telefoon(true)] } : null));
    await expect(speelOpApparaat('abc', 's25')).resolves.toBe('s25');
    expect(keer).toBe(3);
  });

  it('eerste keer "niet gevonden": overzetten en opnieuw proberen', async () => {
    let play = 0;
    const log = nepSpotify((pad, methode) => {
      if (pad.includes('devices')) return { devices: [telefoon(true)] };
      if (pad.startsWith('/me/player/play') && methode === 'PUT' && ++play === 1) return nietGevonden();
      return null;
    });
    await expect(speelOpApparaat('abc', 's25')).resolves.toBe('s25');
    expect(log.filter((r) => r === 'PUT /me/player')).toHaveLength(1);
    expect(play).toBe(2);
  });

  it('nergens een apparaat: duidelijke fout', async () => {
    nepSpotify((pad) => (pad.includes('devices') ? { devices: [] } : null));
    await expect(speelOpApparaat('abc', 's25')).rejects.toBeInstanceOf(GeenApparaatFout);
  });

  it('blijft "niet gevonden" en de telefoon is niet actief: geen apparaat', async () => {
    nepSpotify((pad) => {
      if (pad.includes('devices')) return { devices: [telefoon(false)] };
      if (pad.startsWith('/me/player/play')) return nietGevonden();
      return null;
    });
    await expect(speelOpApparaat('abc', 's25')).rejects.toBeInstanceOf(GeenApparaatFout);
  });

  it('nummer niet beschikbaar (400): fout gaat door, zodat er een nieuwe kaart komt', async () => {
    nepSpotify((pad) => {
      if (pad.includes('devices')) return { devices: [telefoon(true)] };
      if (pad.startsWith('/me/player/play')) return nietBeschikbaar();
      return null;
    });
    await expect(speelOpApparaat('abc', 's25')).rejects.toMatchObject({ status: 400 });
  });
});

describe('hervatOpApparaat', () => {
  it('slapende telefoon: overzetten en nog eens hervatten', async () => {
    let play = 0;
    const log = nepSpotify((pad) => (pad.startsWith('/me/player/play') && ++play === 1 ? nietGevonden() : null));
    await hervatOpApparaat('s25');
    expect(log).toEqual(['PUT /me/player/play', 'PUT /me/player', 'PUT /me/player/play']);
  });
});
