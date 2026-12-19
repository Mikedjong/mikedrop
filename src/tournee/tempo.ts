// Alle tijden van de animaties in Tournee op één plek (ms). De host kiest het
// tempo; het gaat mee in de openbare stand, zodat de tv en de telefoons van
// gasten gelijk lopen.
export type Tempo = 'rustig' | 'normaal' | 'vlot';

export type Tijden = {
  /** Zo lang staat de naam groot in beeld bij een nieuwe beurt. */
  naam: number;
  /** De dobbelsteen rolt. */
  rollen: number;
  /** De uitkomst blijft stil liggen. */
  rust: number;
  /** Eén stap van de pion. */
  stap: number;
  /** Het vak licht op waar de pion landt. */
  landen: number;
  /** Opening van een minigame: aankomst (korte bij een muziekvak vanaf de tweede keer). */
  aankomst: number;
  aankomstKort: number;
  /** Uitleg, de eerste keer in de tour en daarna. */
  uitleg: number;
  uitlegKort: number;
  /** Eén tel van 3-2-1. */
  tel: number;
  /** "Start!" blijft minstens zo lang staan. */
  startFlits: number;
};

export const TIJDEN: Record<Tempo, Tijden> = {
  rustig: { naam: 1000, rollen: 1100, rust: 800, stap: 450, landen: 500, aankomst: 1500, aankomstKort: 1000, uitleg: 4000, uitlegKort: 2000, tel: 800, startFlits: 600 },
  normaal: { naam: 800, rollen: 800, rust: 500, stap: 340, landen: 300, aankomst: 1200, aankomstKort: 800, uitleg: 3000, uitlegKort: 1500, tel: 700, startFlits: 500 },
  vlot: { naam: 600, rollen: 600, rust: 250, stap: 280, landen: 120, aankomst: 800, aankomstKort: 600, uitleg: 2000, uitlegKort: 800, tel: 500, startFlits: 400 },
};

export const TEMPO_NAMEN: Record<Tempo, string> = { rustig: 'Rustig', normaal: 'Normaal', vlot: 'Vlot' };

export const leesTempo = (x: unknown): Tempo => (x === 'normaal' || x === 'vlot' ? x : 'rustig');
