// Minigames van Tournee: na elke ronde speelt de hele groep er een. Elke
// minigame is een los object (id, naam, uitleg, hoeveel nummers), zodat er
// later makkelijk minigames bij kunnen. De uitslag rekenen pure functies uit.
import type { KaartInfo } from '../spel/motor';

export type MinigameId = 'dichtst' | 'snelste' | 'sprint';

export type Minigame = {
  id: MinigameId;
  naam: string;
  /** Uitleg op het scherm, voordat de muziek begint. */
  uitleg: string;
  /** Hoeveel nummers de minigame gebruikt. */
  nummers: number;
};

/** Wie zit het dichtst bij: de eerste, tweede en derde plaats. */
export const DICHTST_PRIJZEN = [10, 5, 2];
export const SNELSTE = 8;
export const SPRINT = 8;

export const MINIGAMES: Minigame[] = [
  {
    id: 'dichtst',
    naam: 'Wie zit het dichtst bij?',
    uitleg: `Iedereen raadt het jaartal. Wie het dichtst bij zit, krijgt ${DICHTST_PRIJZEN[0]} munten, de tweede ${DICHTST_PRIJZEN[1]} en de derde ${DICHTST_PRIJZEN[2]}.`,
    nummers: 1,
  },
  {
    id: 'snelste',
    naam: 'Snelste vinger',
    uitleg: `Weet je het? Roep het meteen en zeg artiest en titel hardop. Wie het als eerste goed heeft, krijgt ${SNELSTE} munten.`,
    nummers: 1,
  },
  {
    id: 'sprint',
    naam: 'Tijdlijn-sprint',
    uitleg: `Drie fragmenten: A, B en C. Zet ze op volgorde van jaartal, het oudste eerst. Alles goed: ${SPRINT} munten.`,
    nummers: 3,
  },
];

export const zoekMinigame = (id: string) => MINIGAMES.find((m) => m.id === id);

/** De zes mogelijke volgordes van drie fragmenten (0 = A, 1 = B, 2 = C). */
export const VOLGORDES: [number, number, number][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

export const volgordeTekst = (i: number) => VOLGORDES[i].map((k) => 'ABC'[k]).join(' → ');

/** Klopt de volgorde (oudste eerst)? Gelijke jaartallen mogen in elke volgorde. */
export function volgordeKlopt(kaarten: KaartInfo[], volgorde: number): boolean {
  const v = VOLGORDES[volgorde];
  return !!v && v.every((k, i) => i === 0 || kaarten[v[i - 1]].jaar <= kaarten[k].jaar);
}

/** De volgorde die zeker goed is (voor de uitslag). */
export function juisteVolgorde(kaarten: KaartInfo[]): number {
  return VOLGORDES.findIndex((_, i) => volgordeKlopt(kaarten, i));
}

/**
 * Wie zit het dichtst bij: plaats 1, 2 en 3 krijgen munten. Wie even dicht
 * bij zit, deelt de plaats (twee keer plaats 1, dan plaats 3).
 */
export function dichtstMunten(jaar: number, gokken: Record<string, number>): Record<string, number> {
  const afstanden = Object.entries(gokken).map(([id, gok]) => ({ id, af: Math.abs(gok - jaar) }));
  const uit: Record<string, number> = {};
  for (const { id, af } of afstanden) {
    const plaats = afstanden.filter((x) => x.af < af).length;
    const prijs = DICHTST_PRIJZEN[plaats] ?? 0;
    if (prijs) uit[id] = prijs;
  }
  return uit;
}

/** Tijdlijn-sprint: iedereen met de goede volgorde krijgt munten. */
export function sprintMunten(kaarten: KaartInfo[], volgordes: Record<string, number>): Record<string, number> {
  const uit: Record<string, number> = {};
  for (const [id, v] of Object.entries(volgordes)) if (volgordeKlopt(kaarten, v)) uit[id] = SPRINT;
  return uit;
}
