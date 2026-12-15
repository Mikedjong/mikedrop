// "Jaar opzoeken": zoekt via MusicBrainz (open muziekdatabase) het vroegste
// releasejaar van een nummer. Alleen op verzoek; er gaan alleen artiest, titel
// en ISRC naar MusicBrainz. Maximaal 1 verzoek per seconde (hun regel).
import type { Kaart } from './model';
import { normaliseer, schoneTitel } from './opschonen';

const BASIS = 'https://musicbrainz.org/ws/2/recording';

export type MbOpname = {
  title?: string;
  score?: number;
  'first-release-date'?: string;
  'artist-credit'?: { name?: string; artist?: { name?: string } }[];
};

let volgendeToegestaan = 0;
const wacht = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function zoek(query: string, offset = 0): Promise<{ opnames: MbOpname[]; aantal: number }> {
  for (let poging = 0; poging < 3; poging++) {
    const nu = Date.now();
    const start = Math.max(nu, volgendeToegestaan);
    volgendeToegestaan = start + 1100;
    if (start > nu) await wacht(start - nu);

    let res: Response;
    try {
      res = await fetch(`${BASIS}?query=${encodeURIComponent(query)}&fmt=json&limit=100&offset=${offset}`, {
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new Error('MusicBrainz is niet bereikbaar. Controleer je internet.');
    }
    if (res.status === 503 || res.status === 429) {
      volgendeToegestaan = Date.now() + 3000; // even rustig aan
      continue;
    }
    if (!res.ok) throw new Error(`MusicBrainz gaf een fout (${res.status}).`);
    const data = (await res.json()) as { recordings?: MbOpname[]; count?: number };
    return { opnames: data.recordings ?? [], aantal: data.count ?? 0 };
  }
  throw new Error('MusicBrainz is even te druk. Probeer het later opnieuw.');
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

/** Zoekt het vroegste jaar voor een kaart (eerst via ISRC, daarna via artiest + titel). */
export async function zoekJaar(kaart: Kaart): Promise<number | null> {
  const jaren: number[] = [];
  if (kaart.isrc && /^[A-Z0-9]{12}$/i.test(kaart.isrc)) {
    const { opnames } = await zoek(`isrc:${kaart.isrc}`);
    const j = vroegsteJaar(opnames, kaart.schoneTitel, kaart.schoneArtiest, false);
    if (j) jaren.push(j);
  }
  if (kaart.schoneTitel && kaart.schoneArtiest) {
    // Bekende nummers hebben vaak tientallen opnames (live, verzamelalbums...).
    // De originele staat niet altijd bovenaan, dus we bekijken er tot 300.
    const query = `recording:${citaat(kaart.schoneTitel)} AND artist:${citaat(kaart.schoneArtiest)}`;
    const opnames: MbOpname[] = [];
    for (let offset = 0; offset < 300; offset += 100) {
      const pagina = await zoek(query, offset);
      opnames.push(...pagina.opnames);
      if (offset + 100 >= pagina.aantal || pagina.opnames.length === 0) break;
    }
    const j = vroegsteJaar(opnames, kaart.schoneTitel, kaart.schoneArtiest);
    if (j) jaren.push(j);
  }
  return jaren.length ? Math.min(...jaren) : null;
}
