// De spullen uit de Platenzaak. Elk spul is een los object (id, naam, uitleg,
// prijs), zodat er later makkelijk spullen bij kunnen. Wat een spul doet, staat
// in de spelmotor (motor.ts, actie "gebruik"); de prijzen komen uit het ontwerp.

export type SpulId = 'dubbel' | 'hint' | 'valstrik' | 'tourbus' | 'roof';

export type Spul = { id: SpulId; naam: string; uitleg: string; prijs: number };

/** Zoveel spullen passen er in je rugzak. */
export const MAX_SPULLEN = 3;
/** Wat je betaalt als je op de valstrik van een ander landt. */
export const VALSTRIK = 5;

export const SPULLEN: Spul[] = [
  { id: 'hint', naam: 'Hint-joker', uitleg: 'Een hint bij een nummer, ook bij een duel of minigame.', prijs: 5 },
  {
    id: 'valstrik',
    naam: 'Valstrik',
    uitleg: `Wie erop landt, betaalt jou ${VALSTRIK} munten. Blijft liggen.`,
    prijs: 6,
  },
  { id: 'dubbel', naam: 'Dubbele dobbelsteen', uitleg: 'Gooi één keer met twee dobbelstenen.', prijs: 8 },
  { id: 'tourbus', naam: 'Tourbus', uitleg: 'Rij tot vlak voor de gouden plaat, en gooi dan.', prijs: 12 },
  { id: 'roof', naam: 'Platenroof', uitleg: 'Steel een gouden plaat van een andere speler.', prijs: 30 },
];

export const zoekSpul = (id: string) => SPULLEN.find((s) => s.id === id);

/** Het goedkoopste spul: met minder munten heeft stoppen geen zin. */
export const GOEDKOOPSTE = Math.min(...SPULLEN.map((s) => s.prijs));

/** Bij de Foodtrucks kies je een van deze spullen gratis. Geen platenroof: die is daarvoor te sterk. */
export const GRATIS_SPULLEN: SpulId[] = SPULLEN.filter((s) => s.id !== 'roof').map((s) => s.id);
