// De tourkaarten van Tournee als gegevens: welke vakken er zijn, waar ze liggen
// en welk vak erna komt. Een splitsing is een vak met twee volgende vakken.
// De posities komen uit het ontwerp (december 2026).
import type { Neon } from '../onderdelen/kleuren';

export type VakSoort = 'start' | 'plus' | 'min' | 'muziek' | 'event' | 'joker' | 'duel' | 'mikester' | 'winkel' | 'plek';

/** Plekken met een eigen regel. "stop" = als je erop landt, "langs" = ook als je erlangs loopt. */
export type PlekId = 'bar' | 'karaoke' | 'jukebox' | 'biljart';
export const PLEK_REGEL: Record<PlekId, 'stop' | 'langs'> = { bar: 'stop', karaoke: 'stop', jukebox: 'langs', biljart: 'langs' };

/** Hoe moeilijk de vraag op een muziekvak is. */
export type MuziekVraag = 'voorNa' | 'tijdlijn';

export type Vak = {
  soort: VakSoort;
  x: number;
  y: number;
  /** Het vak of de vakken waar je daarna heen loopt. Twee = splitsing. */
  volgende: number[];
  /** Alleen bij soort "plek". */
  plek?: PlekId;
};

/** Een plek op het bord met een eigen regel; het vak ernaast (soort "plek") hoort erbij. */
export type Plek = { id: PlekId; naam: string; uitleg: string; kleur: Neon; x: number; y: number; b: number; h: number };

export type BordId = 'kroeg';

export type Bord = {
  id: BordId;
  naam: string;
  moeilijkheid: 'Makkelijk' | 'Gemiddeld' | 'Moeilijk';
  uitleg: string;
  /** SVG-viewBox: x, y, breedte, hoogte. */
  viewBox: [number, number, number, number];
  /** Lijnen van het pad (getekend onder de vakken); `stippel` = kortere route. */
  lijnen: { punten: [number, number][]; stippel?: boolean }[];
  vakken: Vak[];
  start: number;
  /** Waar de gouden plaat aan het begin ligt. */
  plaatStart: number;
  plaatPrijs: number;
  /** Munten als je langs Start komt. */
  tourgeld: number;
  muziekvraag: MuziekVraag;
  plekken: Plek[];
  /** Namen van de routes bij een splitsing: eerste vak van de route → naam. */
  routes: Record<number, string>;
};

/** Munten op een muntvak (+) en pechvak (−). */
export const MUNTVAK = 3;
export const PECHVAK = 3;

/** Legt `aantal` vakken op gelijke afstand langs een gesloten lijn. */
function langsLijn(punten: [number, number][], aantal: number): [number, number][] {
  const stukken: { a: [number, number]; b: [number, number]; lengte: number; begin: number }[] = [];
  let totaal = 0;
  for (let i = 0; i < punten.length - 1; i++) {
    const a = punten[i];
    const b = punten[i + 1];
    const lengte = Math.hypot(b[0] - a[0], b[1] - a[1]);
    stukken.push({ a, b, lengte, begin: totaal });
    totaal += lengte;
  }
  const stap = totaal / aantal;
  return Array.from({ length: aantal }, (_, k) => {
    const afstand = k * stap;
    const s = stukken.find((x) => afstand <= x.begin + x.lengte) ?? stukken[0];
    const f = (afstand - s.begin) / s.lengte;
    return [Math.round(s.a[0] + (s.b[0] - s.a[0]) * f), Math.round(s.a[1] + (s.b[1] - s.a[1]) * f)];
  });
}

function maakKroeg(): Bord {
  const lus: [number, number][] = [
    [110, 560], [110, 220], [190, 120], [380, 120], [450, 190], [520, 120], [710, 120],
    [790, 220], [790, 560], [700, 630], [200, 630], [110, 560],
  ];
  // Vak 24 is in het ontwerp de gouden plaat; die ligt hier bovenop een muntvak.
  const soorten: VakSoort[] = [
    'start', 'plus', 'plus', 'muziek', 'joker', 'plus', 'muziek', 'plus', 'event', 'plus',
    'muziek', 'winkel', 'plus', 'muziek', 'plus', 'plus', 'muziek', 'min', 'plus', 'joker',
    'muziek', 'plus', 'plus', 'event', 'plus', 'muziek', 'plus', 'duel', 'muziek', 'plus',
    'min', 'muziek', 'plus', 'event', 'muziek', 'mikester', 'winkel', 'muziek', 'min', 'plus',
  ];
  const posities = langsLijn(lus, soorten.length);
  const n = soorten.length;
  const vakken: Vak[] = soorten.map((soort, i) => ({ soort, x: posities[i][0], y: posities[i][1], volgende: [(i + 1) % n] }));

  // Kortere route over de dansvloer: van vak 13 (bovenin de knik) recht naar
  // beneden, en dan verder op vak 34 (onderaan). Gratis.
  const dansvloer: VakSoort[] = ['plus', 'muziek', 'plus', 'muziek', 'plus', 'muziek'];
  const eerste = vakken.length;
  dansvloer.forEach((soort, k) =>
    vakken.push({
      soort,
      x: 450,
      y: Math.round(190 + ((k + 1) * 440) / 7),
      volgende: [k === dansvloer.length - 1 ? 34 : eerste + k + 1],
    }),
  );
  vakken[13].volgende = [14, eerste];

  // De vakken naast de plekken (2, 5, 22 en 26 zijn hierboven "plus" als opvulling).
  const plekVakken: [number, PlekId][] = [[5, 'bar'], [2, 'karaoke'], [22, 'jukebox'], [26, 'biljart']];
  for (const [vak, plek] of plekVakken) vakken[vak] = { ...vakken[vak], soort: 'plek', plek };

  return {
    id: 'kroeg',
    naam: 'De Kroeg',
    moeilijkheid: 'Makkelijk',
    uitleg: 'Een rondje door de stamkroeg. Kort en met weinig pech: goed voor een eerste potje.',
    viewBox: [40, 60, 820, 630],
    lijnen: [
      { punten: lus },
      { punten: [[430, 170], [450, 190], [450, 630]], stippel: true },
    ],
    vakken,
    start: 0,
    plaatStart: 24,
    plaatPrijs: 15,
    tourgeld: 5,
    muziekvraag: 'voorNa',
    plekken: [
      { id: 'bar', naam: 'Bar', uitleg: 'Stoppen: 2 munten', kleur: 'oranje', x: 165, y: 205, b: 235, h: 125 },
      { id: 'karaoke', naam: 'Karaoke', uitleg: 'Stoppen: zing mee voor 5 munten', kleur: 'roze', x: 165, y: 380, b: 235, h: 175 },
      { id: 'jukebox', naam: 'Jukebox', uitleg: 'Langs lopen: kies het decennium', kleur: 'violet', x: 495, y: 205, b: 240, h: 125 },
      { id: 'biljart', naam: 'Biljart', uitleg: 'Langs lopen: daag iemand uit', kleur: 'lime', x: 495, y: 380, b: 265, h: 175 },
    ],
    routes: { 14: 'Hoofdroute', [eerste]: 'Over de dansvloer' },
  };
}

export const BORDEN: Record<BordId, Bord> = { kroeg: maakKroeg() };
