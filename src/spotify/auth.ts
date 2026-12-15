// Spotify-login met de Authorization Code Flow + PKCE.
// Er wordt nooit een client secret gebruikt of opgeslagen.
import { codeChallenge, willekeurigeTekst } from './pkce';

const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
];

const TOKEN_SLEUTEL = 'mikester.spotify.token';
const PKCE_SLEUTEL = 'mikester.spotify.pkce';
const WIJZIGING = 'mikester-auth';

type Tokens = {
  accessToken: string;
  refreshToken: string;
  verlooptOp: number; // ms sinds 1970
};

export class NietIngelogdFout extends Error {
  constructor(bericht = 'Je bent niet (meer) ingelogd bij Spotify. Log opnieuw in.') {
    super(bericht);
  }
}

export function redirectUri(): string {
  return `${location.origin}${import.meta.env.BASE_URL}callback/`;
}

export function isCallbackPagina(): boolean {
  return location.pathname.replace(/\/$/, '').endsWith('/callback');
}

function leesTokens(): Tokens | null {
  try {
    const tekst = localStorage.getItem(TOKEN_SLEUTEL);
    return tekst ? (JSON.parse(tekst) as Tokens) : null;
  } catch {
    return null;
  }
}

function bewaarTokens(t: Tokens | null) {
  if (t) localStorage.setItem(TOKEN_SLEUTEL, JSON.stringify(t));
  else localStorage.removeItem(TOKEN_SLEUTEL);
  window.dispatchEvent(new Event(WIJZIGING));
}

export function isIngelogd(): boolean {
  return leesTokens() !== null;
}

export function bijWijziging(fn: () => void): () => void {
  window.addEventListener(WIJZIGING, fn);
  window.addEventListener('storage', fn);
  return () => {
    window.removeEventListener(WIJZIGING, fn);
    window.removeEventListener('storage', fn);
  };
}

export async function startLogin(): Promise<void> {
  if (!CLIENT_ID) {
    throw new Error('Er is geen Spotify Client ID ingesteld (VITE_SPOTIFY_CLIENT_ID in .env).');
  }
  const verifier = willekeurigeTekst(64);
  const state = willekeurigeTekst(24);
  // localStorage (niet sessionStorage): op telefoons komt de terugkeer
  // na het inloggen soms in een ander tabblad terecht.
  localStorage.setItem(PKCE_SLEUTEL, JSON.stringify({ verifier, state }));

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    scope: SCOPES.join(' '),
    redirect_uri: redirectUri(),
    state,
    code_challenge_method: 'S256',
    code_challenge: await codeChallenge(verifier),
  });
  location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

async function tokenVerzoek(body: Record<string, string>): Promise<Tokens> {
  let res: Response;
  try {
    res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
    });
  } catch {
    throw new Error('Geen verbinding met Spotify. Controleer je internet.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.error === 'invalid_grant') throw new NietIngelogdFout();
    throw new Error(
      `Inloggen bij Spotify mislukt (${data.error_description ?? data.error ?? res.status}).`,
    );
  }
  return {
    accessToken: data.access_token,
    // Spotify stuurt niet altijd een nieuwe refresh token mee.
    refreshToken: data.refresh_token ?? body.refresh_token,
    verlooptOp: Date.now() + data.expires_in * 1000,
  };
}

/** Verwerkt de terugkeer van Spotify na het inloggen. */
export async function verwerkCallback(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const opgeslagen = localStorage.getItem(PKCE_SLEUTEL);
  localStorage.removeItem(PKCE_SLEUTEL);
  // Haal de code uit de adresbalk, ook als er iets misgaat.
  history.replaceState(null, '', import.meta.env.BASE_URL);

  const fout = params.get('error');
  if (fout === 'access_denied') throw new Error('Inloggen is geannuleerd.');
  if (fout) throw new Error(`Spotify gaf een fout bij het inloggen: ${fout}.`);

  const code = params.get('code');
  if (!code || !opgeslagen) {
    throw new Error('Het inloggen is onderbroken. Probeer het opnieuw.');
  }
  const { verifier, state } = JSON.parse(opgeslagen) as { verifier: string; state: string };
  if (params.get('state') !== state) {
    throw new Error('De login klopt niet (state komt niet overeen). Probeer het opnieuw.');
  }

  bewaarTokens(
    await tokenVerzoek({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }),
  );
}

let lopendeVernieuwing: Promise<Tokens> | null = null;

async function vernieuw(t: Tokens): Promise<Tokens> {
  // Eén vernieuwing tegelijk, ook als meerdere verzoeken tegelijk een token willen.
  lopendeVernieuwing ??= tokenVerzoek({
    grant_type: 'refresh_token',
    refresh_token: t.refreshToken,
  })
    .then((nieuw) => {
      bewaarTokens(nieuw);
      return nieuw;
    })
    .catch((e) => {
      if (e instanceof NietIngelogdFout) bewaarTokens(null);
      throw e;
    })
    .finally(() => {
      lopendeVernieuwing = null;
    });
  return lopendeVernieuwing;
}

/** Geeft een geldige access token; vernieuwt die zo nodig automatisch. */
export async function accessToken(forceerVernieuwen = false): Promise<string> {
  const t = leesTokens();
  if (!t) throw new NietIngelogdFout();
  if (forceerVernieuwen || Date.now() > t.verlooptOp - 60_000) {
    return (await vernieuw(t)).accessToken;
  }
  return t.accessToken;
}

/** Wist alle Spotify-gegevens van dit toestel: tokens, inlogstatus en het gekozen apparaat. */
export function uitloggen(): void {
  localStorage.removeItem(PKCE_SLEUTEL);
  localStorage.removeItem('mikester.apparaat');
  bewaarTokens(null);
}
