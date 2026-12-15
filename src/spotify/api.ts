// Verzoeken naar de Spotify Web API, met nette foutafhandeling.
import { accessToken } from './auth';

const BASIS = 'https://api.spotify.com/v1';

export class SpotifyFout extends Error {
  constructor(
    public status: number,
    bericht: string,
    public reden?: string,
  ) {
    super(bericht);
  }
}

const wacht = (ms: number) => new Promise((r) => setTimeout(r, ms));

function foutBericht(status: number, reden?: string): string {
  if (reden === 'PREMIUM_REQUIRED') return 'Voor afspelen is Spotify Premium nodig.';
  if (reden === 'NO_ACTIVE_DEVICE')
    return 'Geen actief Spotify-apparaat. Open eerst de Spotify-app en speel kort iets af.';
  switch (status) {
    case 400:
      return 'Spotify begreep het verzoek niet.';
    case 403:
      return 'Spotify weigert dit verzoek. Controleer of je Premium hebt en of je account toegang heeft tot de app.';
    case 404:
      return 'Niet gevonden bij Spotify.';
    case 429:
      return 'Het Spotify-quotum van deze app is even op. Probeer het later opnieuw.';
    default:
      return status >= 500
        ? 'Spotify heeft even een storing. Probeer het zo opnieuw.'
        : `Er ging iets mis bij Spotify (fout ${status}).`;
  }
}

/**
 * Doet een verzoek naar de Spotify Web API.
 * - 401: token vernieuwen en één keer opnieuw proberen
 * - 429 zonder reden: wachten (Retry-After) en opnieuw proberen
 * - 429 met reden QUOTA_EXCEEDED: niet opnieuw proberen
 * Geeft null terug als Spotify geen inhoud stuurt (bijv. 204).
 */
export async function spotify<T>(pad: string, init: RequestInit = {}): Promise<T | null> {
  let tokenVernieuwd = false;
  let forceerVernieuwen = false;
  for (let poging = 0; poging < 4; poging++) {
    const token = await accessToken(forceerVernieuwen);
    forceerVernieuwen = false;
    let res: Response;
    try {
      res = await fetch(BASIS + pad, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...init.headers,
        },
      });
    } catch {
      throw new SpotifyFout(0, 'Geen verbinding met Spotify. Controleer je internet.');
    }

    if (res.status === 401 && !tokenVernieuwd) {
      tokenVernieuwd = true;
      forceerVernieuwen = true;
      continue;
    }

    const tekst = await res.text();
    let data: unknown = null;
    try {
      data = tekst ? JSON.parse(tekst) : null;
    } catch {
      data = null;
    }

    if (res.ok) return data as T | null;

    const fout = (data as { error?: { reason?: string; message?: string } } | null)?.error;
    const reden = fout?.reason;

    if (res.status === 429 && reden !== 'QUOTA_EXCEEDED' && poging < 3) {
      const seconden = Number(res.headers.get('Retry-After') ?? '2');
      if (seconden <= 30) {
        await wacht((seconden || 2) * 1000);
        continue;
      }
    }
    throw new SpotifyFout(res.status, foutBericht(res.status, reden), reden);
  }
  throw new SpotifyFout(0, 'Spotify reageert niet. Probeer het later opnieuw.');
}

/** Haalt het Spotify-ID uit een link, URI of los ID. */
export function spotifyId(invoer: string, soort: 'track' | 'playlist'): string | null {
  const tekst = invoer.trim();
  const link = tekst.match(new RegExp(`open\\.spotify\\.com/(?:[a-z-]+/)?${soort}/([A-Za-z0-9]{22})`));
  if (link) return link[1];
  const uri = tekst.match(new RegExp(`^spotify:${soort}:([A-Za-z0-9]{22})$`));
  if (uri) return uri[1];
  if (/^[A-Za-z0-9]{22}$/.test(tekst)) return tekst;
  return null;
}
