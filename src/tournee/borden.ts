// De tourkaarten van Tournee als gegevens: welke vakken er zijn, waar ze liggen
// en welk vak erna komt. Een splitsing is een vak met twee volgende vakken.
// De posities komen uit het ontwerp (december 2026).
import type { Neon } from '../onderdelen/kleuren';

export type VakSoort =
  | 'start'
  | 'plus'
  | 'min'
  | 'muziek'
  | 'event'
  | 'joker'
  | 'duel'
  | 'mikester'
  | 'winkel'
  | 'plek'
  /** Vliegveld: hier mag je (tegen betaling) een vlucht nemen. */
  | 'vlucht'
  /** Een valstrik van het bord zelf: wie erop landt, betaalt aan de bank. */
  | 'val';

/** Vakken met een eigen regel. De uitleg staat op het bord (zie `plekken` en `gebieden`). */
export type PlekId = 'bar' | 'karaoke' | 'jukebox' | 'biljart' | 'danstent' | 'foodtrucks' | 'camping' | 'theater';
export const PLEKKEN: Record<PlekId, { naam: string; bij: string; kleur: Neon }> = {
  bar: { naam: 'Bar', bij: 'de Bar', kleur: 'oranje' },
  karaoke: { naam: 'Karaoke', bij: 'de Karaoke', kleur: 'roze' },
  jukebox: { naam: 'Jukebox', bij: 'de Jukebox', kleur: 'violet' },
  biljart: { naam: 'Biljart', bij: 'het Biljart', kleur: 'lime' },
  danstent: { naam: 'Danstent', bij: 'de Danstent', kleur: 'violet' },
  foodtrucks: { naam: 'Foodtrucks', bij: 'de Foodtrucks', kleur: 'oranje' },
  camping: { naam: 'Camping', bij: 'de Camping', kleur: 'lime' },
  theater: { naam: 'Theater', bij: 'het Theater', kleur: 'lime' },
};

/**
 * Hoe moeilijk de vraag op een muziekvak is: vóór of na een jaartal, een plek
 * in je tijdlijn, of een plek in je tijdlijn én de artiest.
 */
export type MuziekVraag = 'voorNa' | 'tijdlijn' | 'artiest';

export type Vak = {
  soort: VakSoort;
  x: number;
  y: number;
  /** Het vak of de vakken waar je daarna heen loopt. Twee = splitsing. */
  volgende: number[];
  /** Alleen bij soort "plek". */
  plek?: PlekId;
  /** Alleen bij een Platenzaak: zoveel munten gaan er van elke prijs af. */
  korting?: number;
};

/**
 * Een gebouw op het bord met uitleg (één of meer regels). Met `id` hoort er een
 * vak met een eigen regel naast; zonder `id` is het alleen uitleg (Ingang, Hoofdpodium).
 */
export type Plek = { id?: PlekId; naam: string; uitleg: string[]; kleur: Neon; x: number; y: number; b: number; h: number; klein?: boolean };

/** Een stad: een gekleurd vlak onder de route, met de tekst op (tx, ty). */
export type Gebied = { naam: string; uitleg: string[]; kleur: Neon; x: number; y: number; b: number; h: number; tx: number; ty: number };

export type BordId = 'kroeg' | 'festival' | 'wereld';

export type Bord = {
  id: BordId;
  naam: string;
  moeilijkheid: 'Makkelijk' | 'Gemiddeld' | 'Moeilijk';
  /** 1 (makkelijk) tot 3 (moeilijk). */
  niveau: 1 | 2 | 3;
  kleur: Neon | 'rood';
  uitleg: string;
  /** Het belangrijkste in het kort, bij het kiezen van de tourkaart. */
  kenmerken: string;
  /** SVG-viewBox: x, y, breedte, hoogte. */
  viewBox: [number, number, number, number];
  /** Lijnen van het pad (getekend onder de vakken); `stippel` = kortere route. */
  lijnen: { punten: [number, number][]; stippel?: boolean }[];
  /** Vluchten: gebogen lijnen (SVG-pad). */
  vluchten?: string[];
  /** Bordjes bij een betaalde route. */
  bordjes?: { tekst: string; x: number; y: number }[];
  /** Straal van een vak (standaard 20); kleiner als er veel vakken zijn. */
  straal?: number;
  vakken: Vak[];
  start: number;
  /** Waar de gouden plaat aan het begin ligt. */
  plaatStart: number;
  plaatPrijs: number;
  /** De gouden plaat verhuist ook uit zichzelf, elke zoveel rondes. */
  plaatElke?: number;
  /** Elke zoveel rondes een optreden: iedereen krijgt munten. */
  optredenElke?: number;
  /** Munten als je langs Start komt. */
  tourgeld: number;
  muziekvraag: MuziekVraag;
  /** Munten voor artiest en titel bij de Karaoke. */
  karaoke: number;
  plekken: Plek[];
  gebieden?: Gebied[];
  /** Namen van de routes bij een splitsing: eerste vak van de route → naam. */
  routes: Record<number, string>;
  /** Wat een route kost: eerste vak van de route → munten (ontbreekt = gratis). */
  tol: Record<number, number>;
};

/** Munten op een muntvak (+) en pechvak (−). */
export const MUNTVAK = 3;
export const PECHVAK = 3;
/** Wat een valstrik van het bord zelf kost. */
export const VALVAK = 5;
/** Munten voor iedereen bij een optreden op het Hoofdpodium. */
export const OPTREDEN = 3;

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
    niveau: 1,
    kleur: 'groen',
    uitleg: 'Een rondje door de stamkroeg. Kort en met weinig pech: goed voor een eerste potje.',
    kenmerken: '40 vakken · kortere route over de dansvloer · gouden plaat 15 munten.',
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
    karaoke: 5,
    plekken: [
      { id: 'bar', naam: 'Bar', uitleg: ['Stoppen: 2 munten'], kleur: 'oranje', x: 165, y: 205, b: 235, h: 125 },
      { id: 'karaoke', naam: 'Karaoke', uitleg: ['Stoppen: zing mee voor 5 munten'], kleur: 'roze', x: 165, y: 380, b: 235, h: 175 },
      { id: 'jukebox', naam: 'Jukebox', uitleg: ['Langs lopen: kies het decennium'], kleur: 'violet', x: 495, y: 205, b: 240, h: 125 },
      { id: 'biljart', naam: 'Biljart', uitleg: ['Langs lopen: daag iemand uit'], kleur: 'lime', x: 495, y: 380, b: 265, h: 175 },
    ],
    routes: { 14: 'Hoofdroute', [eerste]: 'Over de dansvloer' },
    tol: {},
  };
}

function maakFestival(): Bord {
  const lus: [number, number][] = [
    [80, 620], [80, 440], [180, 380], [180, 240], [80, 180], [80, 80], [300, 80], [300, 220], [440, 280], [580, 220], [580, 80],
    [820, 80], [820, 300], [700, 360], [820, 440], [820, 620], [560, 620], [560, 500], [410, 450], [260, 500], [260, 620], [80, 620],
  ];
  // Vak 41 is in het ontwerp de gouden plaat; die ligt hier bovenop een muntvak.
  const soorten: VakSoort[] = [
    'start', 'plus', 'muziek', 'plus', 'event', 'plus', 'muziek', 'min', 'plus', 'joker',
    'muziek', 'plus', 'duel', 'plus', 'winkel', 'muziek', 'plus', 'min', 'muziek', 'plus',
    'event', 'plus', 'muziek', 'mikester', 'plus', 'min', 'muziek', 'plus', 'event', 'joker',
    'muziek', 'muziek', 'plus', 'min', 'plus', 'muziek', 'duel', 'muziek', 'plus', 'event',
    'min', 'plus', 'plus', 'winkel', 'muziek', 'plus', 'min', 'joker', 'muziek', 'plus',
    'event', 'muziek', 'min', 'plus', 'muziek', 'plus',
  ];
  const posities = langsLijn(lus, soorten.length);
  const n = soorten.length;
  const vakken: Vak[] = soorten.map((soort, i) => ({ soort, x: posities[i][0], y: posities[i][1], volgende: [(i + 1) % n] }));

  // Backstage: van vak 19 recht naar beneden, naar vak 48. Kort, maar met pech en een duel.
  const [boven, onder] = [vakken[19], vakken[48]];
  const eerste = n;
  (['min', 'duel'] as VakSoort[]).forEach((soort, k) =>
    vakken.push({
      soort,
      x: Math.round(boven.x + ((onder.x - boven.x) * (k + 1)) / 3),
      y: Math.round(boven.y + ((onder.y - boven.y) * (k + 1)) / 3),
      volgende: [k === 1 ? 48 : eerste + 1],
    }),
  );
  boven.volgende = [20, eerste];

  const plekVakken: [number, PlekId][] = [[27, 'danstent'], [34, 'foodtrucks'], [45, 'camping']];
  for (const [vak, plek] of plekVakken) vakken[vak] = { ...vakken[vak], soort: 'plek', plek };

  return {
    id: 'festival',
    naam: 'Festivalterrein',
    moeilijkheid: 'Gemiddeld',
    niveau: 2,
    kleur: 'goud',
    uitleg: 'Van de ingang langs de podia en de camping. Op tijd backstage zijn kost geld.',
    kenmerken: '56 vakken · backstage-route voor 5 munten · 6 plekken met een eigen regel · gouden plaat 20 munten.',
    viewBox: [30, 24, 840, 646],
    lijnen: [{ punten: lus }, { punten: [[boven.x, boven.y], [onder.x, onder.y]], stippel: true }],
    bordjes: [{ tekst: 'Backstage · 5', x: 426, y: 365 }],
    vakken,
    start: 0,
    plaatStart: 41,
    plaatPrijs: 20,
    optredenElke: 5,
    tourgeld: 5,
    muziekvraag: 'tijdlijn',
    karaoke: 5,
    plekken: [
      { naam: 'Platenzaak', uitleg: ['Spullen kopen'], kleur: 'groen', x: 115, y: 110, b: 160, h: 75, klein: true },
      { naam: 'Hoofdpodium', uitleg: ['Elke 5 rondes', 'een optreden:', 'iedereen 3 munten'], kleur: 'roze', x: 215, y: 290, b: 160, h: 135, klein: true },
      { id: 'danstent', naam: 'Danstent', uitleg: ['Langs lopen: kies de', 'volgende minigame'], kleur: 'violet', x: 615, y: 120, b: 170, h: 165, klein: true },
      { id: 'foodtrucks', naam: 'Foodtrucks', uitleg: ['Stoppen: 1 spul gratis'], kleur: 'oranje', x: 480, y: 305, b: 190, h: 130, klein: true },
      { id: 'camping', naam: 'Camping', uitleg: ['Stoppen: 1 beurt overslaan'], kleur: 'lime', x: 292, y: 528, b: 238, h: 78, klein: true },
      { naam: 'Ingang', uitleg: ['Langs Start:', '5 munten'], kleur: 'blauw', x: 105, y: 448, b: 130, h: 144, klein: true },
    ],
    routes: { 20: 'Hoofdroute', [eerste]: 'Backstage' },
    tol: { [eerste]: 5 },
  };
}

function maakWereld(): Bord {
  const lus: [number, number][] = [
    [100, 620], [100, 380], [300, 380], [300, 220], [100, 220], [100, 80], [460, 80], [460, 300], [620, 300], [620, 80],
    [820, 80], [820, 380], [660, 380], [660, 620], [480, 620], [480, 520], [300, 520], [300, 620], [100, 620],
  ];
  const cyclus: VakSoort[] = ['plus', 'muziek', 'min', 'plus', 'event', 'muziek', 'val', 'plus', 'muziek', 'min', 'duel', 'muziek'];
  const soorten = Array.from({ length: 72 }, (_, i) => cyclus[i % 12]);
  // Vak 46 is in het ontwerp de gouden plaat; die ligt hier bovenop een muntvak.
  const anders: Record<number, VakSoort> = {
    0: 'start', 10: 'vlucht', 28: 'vlucht', 46: 'plus', 21: 'winkel', 59: 'winkel', 40: 'mikester', 65: 'mikester',
    5: 'joker', 33: 'joker', 50: 'joker', 69: 'joker',
  };
  for (const [vak, soort] of Object.entries(anders)) soorten[Number(vak)] = soort;
  const posities = langsLijn(lus, soorten.length);
  const n = soorten.length;
  const vakken: Vak[] = soorten.map((soort, i) => ({ soort, x: posities[i][0], y: posities[i][1], volgende: [(i + 1) % n] }));
  // Twee vluchten: vanaf het vliegveld ben je in één stap aan de overkant.
  vakken[10].volgende = [11, 52];
  vakken[28].volgende = [29, 36];
  vakken[21].korting = 2;
  const plekVakken: [number, PlekId][] = [[39, 'theater'], [55, 'karaoke']];
  for (const [vak, plek] of plekVakken) vakken[vak] = { ...vakken[vak], soort: 'plek', plek };
  const boog = (van: Vak, qx: number, qy: number, naar: Vak) => `M${van.x} ${van.y} Q${qx} ${qy} ${naar.x} ${naar.y}`;

  return {
    id: 'wereld',
    naam: 'Wereldtournee',
    moeilijkheid: 'Moeilijk',
    niveau: 3,
    kleur: 'rood',
    uitleg: 'Een lange tour langs vier steden. Meer pech, meer keuzes en een dure gouden plaat.',
    kenmerken:
      '72 vakken in 4 steden · 2 vluchten · 6 valstrikken · op een muziekvak ook de artiest raden · gouden plaat 25 munten, verhuist elke 3 rondes.',
    viewBox: [50, 24, 820, 646],
    lijnen: [{ punten: lus }],
    vluchten: [boog(vakken[10], 480, 330, vakken[52]), boog(vakken[28], 540, 100, vakken[36])],
    bordjes: [
      { tekst: 'Vlucht · 8', x: 480, y: 343 },
      { tekst: 'Vlucht · 5', x: 540, y: 140 },
    ],
    straal: 17,
    vakken,
    start: 0,
    plaatStart: 46,
    plaatPrijs: 25,
    plaatElke: 3,
    tourgeld: 5,
    muziekvraag: 'artiest',
    karaoke: 8,
    plekken: [],
    gebieden: [
      { naam: 'Amsterdam', uitleg: ['Langs Start: 5 munten'], kleur: 'oranje', x: 70, y: 350, b: 260, h: 300, tx: 200, ty: 450 },
      { naam: 'Londen', uitleg: ['Platenzaak: alles', '2 munten goedkoper'], kleur: 'blauw', x: 70, y: 50, b: 420, h: 200, tx: 290, ty: 140 },
      { naam: 'New York', uitleg: ['Theater: extra', 'minigame naar keuze'], kleur: 'lime', x: 590, y: 50, b: 260, h: 355, tx: 720, ty: 140 },
      { naam: 'Tokio', uitleg: ['Karaoke:', '8 munten'], kleur: 'roze', x: 450, y: 412, b: 240, h: 238, tx: 570, ty: 460 },
    ],
    routes: { 11: 'Hoofdroute', 52: 'Vliegen naar Tokio', 29: 'Hoofdroute', 36: 'Vliegen naar New York' },
    tol: { 52: 8, 36: 5 },
  };
}

export const BORDEN: Record<BordId, Bord> = { kroeg: maakKroeg(), festival: maakFestival(), wereld: maakWereld() };
