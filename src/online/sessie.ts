// Anonieme login bij Firebase via de REST-API: geen naam, e-mail of wachtwoord.
// Elk toestel krijgt een willekeurige gebruikers-ID (uid). Daarmee weten de
// beveiligingsregels wie de host is en welke buzzer van wie is.
import { firebaseConfig } from './config';

const SLEUTEL = 'mikester.firebase.sessie';

export type Sessie = { uid: string; idToken: string; refreshToken: string; verlooptOp: number };

export class OnlineFout extends Error {}

function leesSessie(): Sessie | null {
  try {
    const s = JSON.parse(localStorage.getItem(SLEUTEL) ?? 'null') as Sessie | null;
    return s?.uid && s.refreshToken ? s : null;
  } catch {
    return null;
  }
}

function bewaar(s: Sessie): Sessie {
  localStorage.setItem(SLEUTEL, JSON.stringify(s));
  return s;
}

export function wisSessie() {
  localStorage.removeItem(SLEUTEL);
}

function config() {
  const c = firebaseConfig();
  if (!c) throw new OnlineFout('Meespelen op eigen telefoon is nog niet ingesteld.');
  return c;
}

async function vraag(url: string, init: RequestInit): Promise<Record<string, string>> {
  let antwoord: Response;
  try {
    antwoord = await fetch(url, init);
  } catch {
    throw new OnlineFout('Geen verbinding met internet.');
  }
  const data = (await antwoord.json().catch(() => ({}))) as Record<string, unknown>;
  if (!antwoord.ok) {
    const melding = String((data.error as { message?: string } | undefined)?.message ?? antwoord.status);
    if (melding.startsWith('OPERATION_NOT_ALLOWED') || melding.startsWith('ADMIN_ONLY_OPERATION')) {
      throw new OnlineFout('Anoniem inloggen staat nog niet aan in Firebase (Authentication → Anoniem).');
    }
    throw new OnlineFout(`Firebase weigerde het inloggen (${melding}).`);
  }
  return data as Record<string, string>;
}

let bezig: Promise<Sessie> | null = null;

async function nieuweSessie(): Promise<Sessie> {
  const { apiKey } = config();
  const d = await vraag(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  return bewaar({
    uid: d.localId,
    idToken: d.idToken,
    refreshToken: d.refreshToken,
    verlooptOp: Date.now() + Number(d.expiresIn) * 1000,
  });
}

async function vernieuw(s: Sessie): Promise<Sessie> {
  const { apiKey } = config();
  try {
    const d = await vraag(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refreshToken }),
    });
    return bewaar({
      uid: d.user_id,
      idToken: d.id_token,
      refreshToken: d.refresh_token,
      verlooptOp: Date.now() + Number(d.expires_in) * 1000,
    });
  } catch (e) {
    // Een verlopen of verwijderd anoniem account: begin opnieuw (andere uid).
    if (e instanceof OnlineFout && /TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN/.test(e.message)) {
      wisSessie();
      return nieuweSessie();
    }
    throw e;
  }
}

/** Een geldige sessie: de bewaarde, zo nodig vernieuwd, of een nieuwe. */
export function sessie(forceer = false): Promise<Sessie> {
  if (bezig) return bezig;
  const huidig = leesSessie();
  if (huidig && !forceer && huidig.verlooptOp - Date.now() > 2 * 60_000) return Promise.resolve(huidig);
  bezig = (huidig ? vernieuw(huidig) : nieuweSessie()).finally(() => {
    bezig = null;
  });
  return bezig;
}

/** De uid van dit toestel, als er al een sessie is (zonder in te loggen). */
export function bekendeUid(): string | null {
  return leesSessie()?.uid ?? null;
}
