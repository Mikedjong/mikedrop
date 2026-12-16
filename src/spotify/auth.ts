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
  localStorage.setItem(PKCE_SLEUTEL, JSON.stringify({ verifier, state, gestart: Date.now() }));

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

type Pkce = { verifier: string; state: string; gestart?: number };

function leesPkce(): Pkce | null {
  try {
    const p = JSON.parse(localStorage.getItem(PKCE_SLEUTEL) ?? 'null') as Pkce | null;
    return p?.verifier && p.state ? p : null;
  } catch {
    return null;
  }
}

/** Een inlogcode van Spotify is ongeveer 10 minuten geldig. */
const LOGIN_GELDIG_MS = 10 * 60_000;
const INLOGCODE_PREFIX = 'mikester-login';

/**
 * De terugkeer na het inloggen kwam in een venster zonder de inlogsleutel van de app.
 * Dat gebeurt op de iPhone: een Mike Drop op het beginscherm opent Spotify in een apart
 * Safari-venster met een eigen opslag. De code moet dan met de hand terug naar de app.
 */
export class InlogEldersFout extends Error {
  constructor(public inlogcode: string) {
    super('Het inloggen is in een apart venster terechtgekomen.');
  }
}

/** Is er een login gestart (in deze app) die nog afgerond kan worden? */
export function lopendeLogin(): boolean {
  const p = leesPkce();
  return !!p && Date.now() - (p.gestart ?? 0) < LOGIN_GELDIG_MS;
}

async function wisselCodeIn(code: string, verifier: string) {
  bewaarTokens(
    await tokenVerzoek({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }),
  );
}

/** Verwerkt de terugkeer van Spotify na het inloggen. */
export async function verwerkCallback(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const pkce = leesPkce();
  // Haal de code uit de adresbalk, ook als er iets misgaat.
  history.replaceState(null, '', import.meta.env.BASE_URL);

  const fout = params.get('error');
  if (fout) localStorage.removeItem(PKCE_SLEUTEL);
  if (fout === 'access_denied') throw new Error('Inloggen is geannuleerd.');
  if (fout) throw new Error(`Spotify gaf een fout bij het inloggen: ${fout}.`);

  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) throw new Error('Het inloggen is onderbroken. Probeer het opnieuw.');
  // Geen (of een andere) inlogsleutel in dit venster: de login is elders gestart.
  if (!pkce || pkce.state !== state) throw new InlogEldersFout(`${INLOGCODE_PREFIX}:${state}:${code}`);

  localStorage.removeItem(PKCE_SLEUTEL);
  await wisselCodeIn(code, pkce.verifier);
}

/**
 * Rondt een login af met een inlogcode die uit een ander venster is gekopieerd.
 * De state moet kloppen met de login die deze app zelf startte.
 */
export async function rondLoginAf(tekst: string): Promise<void> {
  const delen = /^\s*mikester-login:([A-Za-z0-9_-]+):([A-Za-z0-9_.~-]+)\s*$/.exec(tekst);
  if (!delen) throw new Error('Dit is geen inlogcode van Mike Drop. Kopieer hem opnieuw in het andere venster.');
  const pkce = leesPkce();
  if (!pkce || !lopendeLogin()) {
    throw new Error('Deze login is verlopen. Tik op "Inloggen met Spotify" en probeer het opnieuw.');
  }
  if (pkce.state !== delen[1]) {
    throw new Error('Deze inlogcode hoort bij een andere login. Tik op "Inloggen met Spotify" en probeer het opnieuw.');
  }
  localStorage.removeItem(PKCE_SLEUTEL);
  await wisselCodeIn(delen[2], pkce.verifier);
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
