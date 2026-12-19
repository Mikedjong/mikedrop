// De bonusplaten aan het eind van de tour. Elke bonusplaat is een los object
// (id, naam, uitleg, score), zodat er later makkelijk bonusplaten bij kunnen.
// Staan er meer spelers gelijk bovenaan, dan krijgen ze er allemaal een.
import type { Speler } from './motor';

export type BonusId = 'muziek' | 'munten' | 'minigames';

/** Wat een bonusplaat van een speler moet weten. */
export type BonusSpeler = Pick<Speler, 'id' | 'tijdlijn'> & {
  /** Alle munten die er tijdens de tour bij kwamen. */
  verdiend: number;
  /** Aantal gewonnen minigames. */
  minigames: number;
};

export type Bonus = { id: BonusId; naam: string; uitleg: string; score: (s: BonusSpeler) => number };

export const BONUSSEN: Bonus[] = [
  // Iedereen begint met één open kaart; elke andere kaart is een goed geraden nummer.
  { id: 'muziek', naam: 'Muziekkenner', uitleg: 'Meeste nummers goed', score: (s) => Math.max(0, s.tijdlijn.length - 1) },
  { id: 'munten', naam: 'Muntenkoning', uitleg: 'Meeste munten verdiend', score: (s) => s.verdiend },
  { id: 'minigames', naam: 'Minigamekampioen', uitleg: 'Meeste minigames gewonnen', score: (s) => s.minigames },
];

export type BonusUitslag = { id: BonusId; winnaars: string[]; aantal: number };

/** Wie welke bonusplaat krijgt. Bij score 0 krijgt niemand hem; zonder minigames valt die bonus af. */
export function bepaalBonus(spelers: BonusSpeler[], metMinigames: boolean): BonusUitslag[] {
  return BONUSSEN.filter((b) => metMinigames || b.id !== 'minigames').map((b) => {
    const aantal = Math.max(...spelers.map(b.score));
    return { id: b.id, aantal, winnaars: aantal > 0 ? spelers.filter((s) => b.score(s) === aantal).map((s) => s.id) : [] };
  });
}
