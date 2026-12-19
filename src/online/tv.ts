// Het spel op de tv zonder typen (docs/bouwplan-tv.md). De tv heeft een eigen
// code en luistert op tv/<tv-code> in de database. De telefoon van de host
// onthoudt de tv en zet daar de spelcode neer. Er staat alleen een spelcode en de
// servertijd in; wie de tv-code niet kent, kan er niet bij.
import { lees, schrijf, SERVERTIJD } from './db';
import { leesCode, maakSpelcode } from './protocol';

export const tvPad = (tvCode: string) => `tv/${tvCode}`;

/** Wat de tv leest. `spel` = null: gekoppeld, maar er is niets te tonen. */
export type TvStand = { spel: string | null; tijd: number };

export function leesTvStand(ruw: unknown): TvStand | null {
  if (!ruw || typeof ruw !== 'object') return null;
  const { spel, tijd } = ruw as Record<string, unknown>;
  if (typeof tijd !== 'number') return null;
  return { tijd, spel: typeof spel === 'string' ? leesCode(spel) : null };
}

/**
 * Welk spel de tv nu laat zien. `weg` = de stand waarvan het spel niet (meer) bleek
 * te bestaan; een nieuwe tik op de telefoon (nieuwe tijd) probeert het weer.
 */
export function spelOpTv(stand: TvStand | null, weg: TvStand | null): string | null {
  if (!stand?.spel) return null;
  return weg && weg.spel === stand.spel && weg.tijd === stand.tijd ? null : stand.spel;
}

/** De code van deze tv: uit het adres (bladwijzer), anders uit de opslag, anders een nieuwe. */
export function eigenTvCode(hash: string, bewaard: string | null, maak = maakSpelcode): string {
  return leesCode(hash.replace(/^#\/?/, '')) ?? leesCode(bewaard ?? '') ?? maak();
}

/** De tv-code uit een gescande QR-code of uit wat er getypt is. Andere links van Mike Drop tellen niet. */
export function leesTvCode(tekst: string): string | null {
  const link = /#\/koppel\/([^/?#\s]+)/i.exec(tekst);
  if (link) return leesCode(link[1]);
  return tekst.includes('#') ? null : leesCode(tekst);
}

// ---------- Op de telefoon: welke tv's zijn van mij ----------

export type Tv = { code: string; naam: string };
/** De tv die nu meeloopt met nieuwe spellen, tot 24 uur na de laatste tik. */
export type ActieveTv = { code: string; tot: number };

export const TV_LIJST = 'mikester.tv.lijst';
export const TV_ACTIEF = 'mikester.tv.actief';
export const NAAM_LENGTE = 30;
const VOLGEN_MS = 24 * 60 * 60 * 1000;

/** Meldt wijzigingen aan de schermen die de tv's tonen. */
export const TV_GEWIJZIGD = 'mikester-tv-gewijzigd';
const meld = () => globalThis.dispatchEvent?.(new Event(TV_GEWIJZIGD));

export function leesTvs(ruw: string | null = localStorage.getItem(TV_LIJST)): Tv[] {
  try {
    const lijst = JSON.parse(ruw ?? '[]') as unknown;
    if (!Array.isArray(lijst)) return [];
    return lijst.flatMap((t: Partial<Tv> | null) => {
      const code = typeof t?.code === 'string' ? leesCode(t.code) : null;
      return code ? [{ code, naam: typeof t?.naam === 'string' ? t.naam.slice(0, NAAM_LENGTE) : '' }] : [];
    });
  } catch {
    return [];
  }
}

function bewaarTvs(tvs: Tv[]) {
  localStorage.setItem(TV_LIJST, JSON.stringify(tvs));
  meld();
}

/** "Tv", en bij meer tv's "Tv 2", "Tv 3". */
export function nieuweTvNaam(tvs: Tv[]): string {
  if (!tvs.length) return 'Tv';
  let n = 2;
  while (tvs.some((t) => t.naam === `Tv ${n}`)) n++;
  return `Tv ${n}`;
}

/** Voegt een tv toe, of geeft een bekende tv de nieuwe naam. */
export function bewaarTv(code: string, naam: string) {
  const tvs = leesTvs();
  const tv = { code, naam: naam.slice(0, NAAM_LENGTE) };
  bewaarTvs(tvs.some((t) => t.code === code) ? tvs.map((t) => (t.code === code ? tv : t)) : [...tvs, tv]);
}

export function vergeetTv(code: string) {
  if (leesActieveTv()?.code === code) zetActieveTv(null);
  bewaarTvs(leesTvs().filter((t) => t.code !== code));
}

/** Null als er geen is, hij verlopen is, of de tv intussen losgekoppeld is. */
export function leesActieveTv(
  ruw: string | null = localStorage.getItem(TV_ACTIEF),
  nu = Date.now(),
  tvs: Tv[] = leesTvs(),
): ActieveTv | null {
  try {
    const a = JSON.parse(ruw ?? 'null') as ActieveTv | null;
    return a && typeof a.tot === 'number' && a.tot > nu && tvs.some((t) => t.code === a.code) ? a : null;
  } catch {
    return null;
  }
}

export function zetActieveTv(code: string | null, nu = Date.now()) {
  if (code) localStorage.setItem(TV_ACTIEF, JSON.stringify({ code, tot: nu + VOLGEN_MS }));
  else localStorage.removeItem(TV_ACTIEF);
  meld();
}

// ---------- Schrijven naar de tv ----------

export const toonOpTv = (tvCode: string, spel: string) => schrijf(tvPad(tvCode), { spel, tijd: SERVERTIJD });

/** De tv terug naar "Wachten op een spel". */
export const haalVanTv = (tvCode: string) => schrijf(tvPad(tvCode), { tijd: SERVERTIJD });

/**
 * Koppelen: de tv laten weten dat er een telefoon is. Staat er al een spel op de
 * tv (van iemand anders), dan blijft dat staan.
 */
export async function meldAanTv(tvCode: string) {
  const nu = leesTvStand(await lees(tvPad(tvCode)));
  return nu?.spel ? toonOpTv(tvCode, nu.spel) : haalVanTv(tvCode);
}
