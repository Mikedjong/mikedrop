// Instellingen en de laatst gebruikte spelersnamen, bewaard op het toestel.
// Het lopende spel zelf staat in IndexedDB (zie data/opslag.ts).

export type Instellingen = {
  willekeurigStart: boolean;
  /** De spoilertip is al een keer getoond. */
  spoilertipGezien: boolean;
};

const INSTELLINGEN = 'mikester.instellingen';
const SPELERS = 'mikester.spelers';

const STANDAARD: Instellingen = { willekeurigStart: true, spoilertipGezien: false };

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

/** Het spel van fase 3 (zonder spelers) bestaat niet meer. */
export function ruimOudSpelOp(): void {
  localStorage.removeItem('mikester.spel');
}
