// Het lopende spel (zonder kaarten) en de instellingen, bewaard op het toestel.
// Zo gaat er niets verloren als de app per ongeluk sluit.
// Fase 4 vervangt het spel door de spelmotor (met spelers en tijdlijnen).

export type DigitaalSpel = {
  setIds: string[];
  /** Sleutels ("setId:kaartId") van kaarten die al getrokken zijn, in volgorde. */
  gespeeld: string[];
  /** De kaart die nu op tafel ligt (ook in `gespeeld`). */
  huidig: string | null;
  onthuld: boolean;
  /** Startpunt van het huidige nummer, voor "Opnieuw". */
  startMs: number;
  gestart: string;
};

export type Instellingen = {
  willekeurigStart: boolean;
  /** De spoilertip is al een keer getoond. */
  spoilertipGezien: boolean;
};

const SPEL = 'mikester.spel';
const INSTELLINGEN = 'mikester.instellingen';

const STANDAARD: Instellingen = { willekeurigStart: true, spoilertipGezien: false };

function lees<T>(sleutel: string): T | null {
  try {
    const tekst = localStorage.getItem(sleutel);
    return tekst ? (JSON.parse(tekst) as T) : null;
  } catch {
    return null;
  }
}

export function leesSpel(): DigitaalSpel | null {
  const s = lees<DigitaalSpel>(SPEL);
  return s && Array.isArray(s.setIds) && Array.isArray(s.gespeeld) ? s : null;
}

export function bewaarSpel(spel: DigitaalSpel | null): void {
  if (spel) localStorage.setItem(SPEL, JSON.stringify(spel));
  else localStorage.removeItem(SPEL);
}

export function nieuwSpel(setIds: string[]): DigitaalSpel {
  const spel: DigitaalSpel = {
    setIds,
    gespeeld: [],
    huidig: null,
    onthuld: false,
    startMs: 0,
    gestart: new Date().toISOString(),
  };
  bewaarSpel(spel);
  return spel;
}

export function leesInstellingen(): Instellingen {
  return { ...STANDAARD, ...lees<Partial<Instellingen>>(INSTELLINGEN) };
}

export function wijzigInstellingen(wijziging: Partial<Instellingen>): Instellingen {
  const nieuw = { ...leesInstellingen(), ...wijziging };
  localStorage.setItem(INSTELLINGEN, JSON.stringify(nieuw));
  return nieuw;
}
