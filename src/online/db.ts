// Lezen, schrijven en live volgen in de Firebase Realtime Database, via de
// REST-API (fetch) en Server-Sent Events (EventSource). Geen Firebase-bibliotheek.
import { firebaseConfig } from './config';
import { OnlineFout, sessie } from './sessie';

/** De regels van de database staan dit niet toe. */
export class GeenToegang extends OnlineFout {}

/** Waarde die de server vervangt door zijn eigen tijd (voor eerlijke buzzers). */
export const SERVERTIJD = { '.sv': 'timestamp' } as const;

function url(pad: string, token: string): string {
  const c = firebaseConfig();
  if (!c) throw new OnlineFout('Meespelen op eigen telefoon is nog niet ingesteld.');
  const schoon = pad.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  return `${c.databaseUrl}/${schoon}.json?auth=${encodeURIComponent(token)}`;
}

async function verzoek(methode: 'GET' | 'PUT' | 'PATCH' | 'DELETE', pad: string, waarde?: unknown): Promise<unknown> {
  for (let poging = 0; poging < 2; poging++) {
    const { idToken } = await sessie(poging > 0);
    let antwoord: Response;
    try {
      antwoord = await fetch(url(pad, idToken), {
        method: methode,
        headers: waarde === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: waarde === undefined ? undefined : JSON.stringify(waarde),
      });
    } catch {
      throw new OnlineFout('Geen verbinding met internet.');
    }
    if (antwoord.status === 401 && poging === 0) continue; // token verlopen: vernieuwen en opnieuw
    if (antwoord.status === 401 || antwoord.status === 403) {
      throw new GeenToegang('Geen toegang tot dit spel. Klopt de spelcode, en is het spel nog bezig?');
    }
    if (!antwoord.ok) throw new OnlineFout(`De verbinding met de telefoons lukte niet (${antwoord.status}).`);
    return antwoord.json().catch(() => null);
  }
  throw new OnlineFout('Geen toegang tot dit spel.');
}

export const lees = (pad: string) => verzoek('GET', pad);
export const schrijf = (pad: string, waarde: unknown) => verzoek('PUT', pad, waarde);
export const wijzig = (pad: string, waarde: Record<string, unknown>) => verzoek('PATCH', pad, waarde);
export const verwijder = (pad: string) => verzoek('DELETE', pad);

/** Zet een waarde op een plek in een boom (onveranderlijk). Null verwijdert. */
export function zetOp(boom: unknown, delen: string[], waarde: unknown): unknown {
  if (!delen.length) return waarde ?? null;
  const [eerste, ...rest] = delen;
  const obj = boom && typeof boom === 'object' && !Array.isArray(boom) ? { ...(boom as Record<string, unknown>) } : {};
  const nieuw = zetOp(obj[eerste], rest, waarde);
  if (nieuw === null || nieuw === undefined) delete obj[eerste];
  else obj[eerste] = nieuw;
  return Object.keys(obj).length ? obj : null;
}

/** Verwerkt een put- of patch-bericht van de stroom. */
export function verwerkBericht(boom: unknown, soort: 'put' | 'patch', bericht: { path: string; data: unknown }): unknown {
  const delen = bericht.path.split('/').filter(Boolean);
  if (soort === 'put') return zetOp(boom, delen, bericht.data);
  let resultaat = boom;
  for (const [sleutel, waarde] of Object.entries((bericht.data ?? {}) as Record<string, unknown>)) {
    resultaat = zetOp(resultaat, [...delen, ...sleutel.split('/').filter(Boolean)], waarde);
  }
  return resultaat;
}

export type Verbinding = 'verbinden' | 'verbonden' | 'weg' | 'geweigerd';

/**
 * Volgt een plek in de database live. `bij` krijgt steeds de hele waarde.
 * Geeft een functie terug om te stoppen.
 */
export function volg(pad: string, bij: (waarde: unknown) => void, bijVerbinding: (v: Verbinding) => void): () => void {
  let bron: EventSource | null = null;
  let boom: unknown = null;
  let gestopt = false;
  let pogingen = 0;
  let wacht: ReturnType<typeof setTimeout> | undefined;

  function opnieuw(nieuwToken: boolean) {
    bron?.close();
    bron = null;
    if (gestopt) return;
    bijVerbinding('weg');
    const vertraging = Math.min(30_000, 1000 * 2 ** pogingen++);
    wacht = setTimeout(() => void open(nieuwToken), vertraging);
  }

  async function open(nieuwToken = false) {
    if (gestopt) return;
    bijVerbinding('verbinden');
    let token: string;
    try {
      token = (await sessie(nieuwToken)).idToken;
    } catch {
      return opnieuw(false);
    }
    if (gestopt) return;
    const b = new EventSource(url(pad, token));
    bron = b;
    const verwerk = (soort: 'put' | 'patch') => (e: MessageEvent<string>) => {
      try {
        boom = verwerkBericht(boom, soort, JSON.parse(e.data));
      } catch {
        return;
      }
      pogingen = 0;
      bijVerbinding('verbonden');
      bij(boom);
    };
    b.addEventListener('put', verwerk('put'));
    b.addEventListener('patch', verwerk('patch'));
    // De token is verlopen: met een nieuwe opnieuw verbinden.
    b.addEventListener('auth_revoked', () => opnieuw(true));
    // De regels staan lezen niet (meer) toe: spel weg, ouder dan 24 uur, of verkeerde code.
    b.addEventListener('cancel', weiger);
    b.onerror = () => {
      // Bij netwerkproblemen probeert EventSource het zelf opnieuw; is hij dicht, dan wij.
      if (b.readyState !== EventSource.CLOSED) return bijVerbinding('weg');
      b.close();
      // Dicht door een foutcode? Dan weigeren de regels het lezen meestal (spel bestaat
      // niet of is ouder dan 24 uur). EventSource ziet de code niet: vraag het na.
      void bestaatToegang().then((ok) => (ok === false ? weiger() : opnieuw(true)));
    };
  }

  function weiger() {
    bron?.close();
    bron = null;
    if (!gestopt) bijVerbinding('geweigerd');
  }

  /** False als lezen hier niet mag (ook met een nieuwe token), null als het niet te zeggen is. */
  async function bestaatToegang(): Promise<boolean | null> {
    try {
      for (const nieuw of [false, true]) {
        const { idToken } = await sessie(nieuw);
        const r = await fetch(`${url(pad, idToken)}&shallow=true`);
        if (r.ok) return true;
        if (r.status !== 401 && r.status !== 403) return null;
        const fout = String(((await r.json().catch(() => ({}))) as { error?: string }).error ?? '');
        // Een verlopen token: nog één keer met een nieuwe. Anders weigeren de regels het.
        if (!/expired|token/i.test(fout)) return false;
      }
      return false;
    } catch {
      return null;
    }
  }

  void open();
  return () => {
    gestopt = true;
    clearTimeout(wacht);
    bron?.close();
  };
}
