// "Jaar opzoeken": zoekt via MusicBrainz (open muziekdatabase) het vroegste
// releasejaar van een nummer. Alleen op verzoek; er gaan alleen artiest, titel
// en ISRC naar MusicBrainz.
//
// Hun regel: gemiddeld max. 1 verzoek per seconde per IP-adres. Daarboven
// weigeren ze ALLE verzoeken (503) tot het tempo weer zakt. Let op: alle
// toestellen op hetzelfde wifi delen één IP-adres. Daarom:
// - rustig tempo (1 verzoek per 1,5 s),
// - zo weinig mogelijk verzoeken per kaart,
// - bij "druk" opnieuw proberen met oplopende pauzes.
// Als hun server overbelast is, weigeren ze een deel van ALLE verzoeken
// willekeurig (503 met Retry-After: 1). Dan helpt kort wachten en opnieuw
// proberen; pas als het blijft mislukken wachten we langer.
import type { Kaart } from './model';
import { normaliseer, schoneTitel } from './opschonen';

const BASIS = 'https://musicbrainz.org/ws/2';
const TEMPO_MS = 1500;
const WACHTTIJDEN_S = [2, 3, 5, 8, 10, 15, 20, 30];

export type MbOpname = {
  title?: string;
  score?: number;
  'first-release-date'?: string;
  'artist-credit'?: { name?: string; artist?: { name?: string } }[];
};

export type ZoekOpties = {
  /** Afbreken (knop "Stoppen" of scherm verlaten). */
  signaal?: AbortSignal;
  /** Melding dat MusicBrainz druk is en hoeveel seconden we wachten. */
  bijWachten?: (seconden: number) => void;
};

export class DrukFout extends Error {
  constructor() {
    super('MusicBrainz is nu erg druk. Probeer het over een paar minuten opnieuw.');
  }
}

export class AfgebrokenFout extends Error {
  constructor() {
    super('Gestopt.');
  }
}

let volgendeToegestaan = 0;

function wacht(ms: number, signaal?: AbortSignal): Promise<void> {
  return new Promise((ok, fout) => {
    if (signaal?.aborted) return fout(new AfgebrokenFout());
    const t = setTimeout(() => {
      signaal?.removeEventListener('abort', bijAfbreken);
      ok();
    }, ms);
    function bijAfbreken() {
      clearTimeout(t);
      fout(new AfgebrokenFout());
    }
    signaal?.addEventListener('abort', bijAfbreken, { once: true });
  });
}

/** Eén verzoek, in het afgesproken tempo, met steeds langer wachten bij "druk". */
async function haal<T>(pad: string, opties: ZoekOpties): Promise<T> {
  const { signaal, bijWachten } = opties;
  for (let poging = 0; ; poging++) {
    const nu = Date.now();
    const start = Math.max(nu, volgendeToegestaan);
    volgendeToegestaan = start + TEMPO_MS;
    if (start > nu) await wacht(start - nu, signaal);

    let res: Response;
    try {
      res = await fetch(`${BASIS}/${pad}`, { headers: { Accept: 'application/json' }, signal: signaal });
    } catch {
      if (signaal?.aborted) throw new AfgebrokenFout();
      if (!navigator.onLine) throw new Error('Geen internet. Controleer je verbinding.');
      // Een geweigerd verzoek komt soms zonder CORS-kop terug en lijkt dan een netwerkfout.
      res = new Response(null, { status: 503 });
    }

    if (res.status === 503 || res.status === 429) {
      if (poging >= WACHTTIJDEN_S.length) throw new DrukFout();
      const seconden = WACHTTIJDEN_S[poging];
      bijWachten?.(seconden);
      volgendeToegestaan = Date.now() + seconden * 1000;
      continue;
    }
    if (!res.ok) throw new Error(`MusicBrainz gaf een fout (${res.status}).`);
    bijWachten?.(0);
    return (await res.json()) as T;
  }
}

const citaat = (s: string) => `"${s.replace(/["\\]/g, '\\$&')}"`;

function jaarVan(o: MbOpname): number | null {
  const j = parseInt(o['first-release-date']?.slice(0, 4) ?? '', 10);
  return j > 1800 ? j : null;
}

function artiestKlopt(o: MbOpname, artiest: string): boolean {
  const gezocht = normaliseer(artiest);
  const namen = normaliseer(
    (o['artist-credit'] ?? []).map((c) => c.name ?? c.artist?.name ?? '').join(' '),
  );
  return !!gezocht && (namen.includes(gezocht) || gezocht.includes(namen));
}

/**
 * Het vroegste jaar uit de zoekresultaten. Bij zoeken op naam tellen alleen
 * opnames mee waarvan titel en artiest kloppen (geen covers van anderen).
 */
export function vroegsteJaar(
  opnames: MbOpname[],
  titel: string,
  artiest: string,
  controleerNaam = true,
): number | null {
  const gezochtTitel = normaliseer(schoneTitel(titel));
  const jaren = opnames
    .filter(
      (o) =>
        !controleerNaam ||
        ((o.score ?? 100) >= 80 &&
          normaliseer(schoneTitel(o.title ?? '')) === gezochtTitel &&
          artiestKlopt(o, artiest)),
    )
    .map(jaarVan)
    .filter((j): j is number => j !== null);
  return jaren.length ? Math.min(...jaren) : null;
}

/** De zoekopdracht op artiest + titel, optioneel alleen opnames uitgebracht t/m `totJaar`. */
export function naamQuery(titel: string, artiest: string, totJaar?: number): string {
  const basis = `recording:${citaat(titel)} AND artist:${citaat(artiest)}`;
  return totJaar ? `${basis} AND firstreleasedate:[* TO ${totJaar}-12-31]` : basis;
}

async function zoekOpNaam(query: string, kaart: Kaart, opties: ZoekOpties, maxPaginas: number) {
  const opnames: MbOpname[] = [];
  for (let pagina = 0; pagina < maxPaginas; pagina++) {
    const offset = pagina * 100;
    const data = await haal<{ recordings?: MbOpname[]; count?: number }>(
      `recording?query=${encodeURIComponent(query)}&fmt=json&limit=100&offset=${offset}`,
      opties,
    );
    opnames.push(...(data.recordings ?? []));
    if (offset + 100 >= (data.count ?? 0) || !data.recordings?.length) break;
  }
  return vroegsteJaar(opnames, kaart.schoneTitel, kaart.schoneArtiest);
}

/**
 * Zoekt het vroegste jaar voor een kaart. Meestal 2 verzoeken:
 * 1. ISRC opzoeken (snel, geen zoekmachine nodig);
 * 2. zoeken op artiest + titel, alleen opnames t/m het bekende jaar.
 * We zoeken het origineel, dus het vroegste jaar. Een later jaar dan Spotify
 * noemt (heruitgave, live-versie, verzamelalbum) zegt daarover niets en telt
 * niet mee; latere opnames laten we ook in de zoekopdracht al weg.
 */
export async function zoekJaar(kaart: Kaart, opties: ZoekOpties = {}): Promise<number | null> {
  let grens = kaart.jaar > 0 ? kaart.jaar : Infinity;
  const jaren: number[] = [];
  const voegToe = (j: number | null) => {
    if (j && j <= grens) {
      jaren.push(j);
      grens = j;
    }
  };

  if (kaart.isrc && /^[A-Z0-9]{12}$/i.test(kaart.isrc)) {
    try {
      const data = await haal<{ recordings?: MbOpname[] }>(
        `isrc/${encodeURIComponent(kaart.isrc.toUpperCase())}?fmt=json`,
        opties,
      );
      voegToe(vroegsteJaar(data.recordings ?? [], kaart.schoneTitel, kaart.schoneArtiest, false));
    } catch (e) {
      // Onbekende ISRC geeft 404: geen probleem, dan zoeken we op naam.
      if (!(e instanceof Error && e.message.includes('(404)'))) throw e;
    }
  }

  if (kaart.schoneTitel && kaart.schoneArtiest) {
    const query = naamQuery(kaart.schoneTitel, kaart.schoneArtiest, Number.isFinite(grens) ? grens : undefined);
    voegToe(await zoekOpNaam(query, kaart, opties, 2));
  }
  return jaren.length ? Math.min(...jaren) : null;
}
