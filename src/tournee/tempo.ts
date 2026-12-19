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
};

export const TIJDEN: Record<Tempo, Tijden> = {
  rustig: { naam: 1000, rollen: 1100, rust: 800, stap: 450, landen: 500 },
  normaal: { naam: 800, rollen: 800, rust: 500, stap: 340, landen: 300 },
  vlot: { naam: 600, rollen: 600, rust: 250, stap: 280, landen: 120 },
};

export const TEMPO_NAMEN: Record<Tempo, string> = { rustig: 'Rustig', normaal: 'Normaal', vlot: 'Vlot' };

export const leesTempo = (x: unknown): Tempo => (x === 'normaal' || x === 'vlot' ? x : 'rustig');
