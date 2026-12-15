// Instellingen, spelregels en de laatst gebruikte spelersnamen, bewaard op het
// toestel. Het lopende spel zelf staat in IndexedDB (zie data/opslag.ts).
import { STANDAARD_SPELINSTELLINGEN, type SpelInstellingen } from './motor';

export type Instellingen = {
  willekeurigStart: boolean;
  /** De spoilertip is al een keer getoond. */
  spoilertipGezien: boolean;
  /** Hints die uit staan (ids). Nieuwe hints staan dus vanzelf aan. */
  hintsUit: string[];
  /** Extra opties per hint, bijv. { puntjesTitel: { eersteLetter: true } }. */
  hintOpties: Record<string, Record<string, boolean>>;
};

const INSTELLINGEN = 'mikester.instellingen';
const SPELERS = 'mikester.spelers';
const SPELREGELS = 'mikester.spelregels';

const STANDAARD: Instellingen = { willekeurigStart: true, spoilertipGezien: false, hintsUit: [], hintOpties: {} };

function lees<T>(sleutel: string): T | null {
  try {
    const tekst = localStorage.getItem(sleutel);
    return tekst ? (JSON.parse(tekst) as T) : null;
  } catch {
    return null;
  }
}

export function leesInstellingen(): Instellingen {
  return { ...STANDAARD, ...lees<Partial<Instellingen>>(INSTELLINGEN) };
}

export function wijzigInstellingen(wijziging: Partial<Instellingen>): Instellingen {
  const nieuw = { ...leesInstellingen(), ...wijziging };
  localStorage.setItem(INSTELLINGEN, JSON.stringify(nieuw));
  return nieuw;
}

/** Namen van het vorige spel, zodat je ze niet elke keer opnieuw hoeft te typen. */
export function leesSpelersnamen(): string[] {
  const namen = lees<unknown>(SPELERS);
  return Array.isArray(namen) ? namen.filter((n): n is string => typeof n === 'string').slice(0, 8) : [];
}

export function bewaarSpelersnamen(namen: string[]): void {
  localStorage.setItem(SPELERS, JSON.stringify(namen.slice(0, 8)));
}

/** De spelregels van het vorige spel (doelen, open ronde, stelen …). */
export function leesSpelregels(): SpelInstellingen {
  return { ...STANDAARD_SPELINSTELLINGEN, ...lees<Partial<SpelInstellingen>>(SPELREGELS) };
}

export function bewaarSpelregels(regels: SpelInstellingen): void {
  localStorage.setItem(SPELREGELS, JSON.stringify(regels));
}

/** Het spel van fase 3 (zonder spelers) bestaat niet meer. */
export function ruimOudSpelOp(): void {
  localStorage.removeItem('mikester.spel');
}
