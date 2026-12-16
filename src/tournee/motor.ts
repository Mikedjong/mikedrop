// Spelmotor van Tournee: pure functies (toestand + actie → nieuwe toestand),
// los van de schermen. Het toeval (worp, nieuwe plek van de gouden plaat) wordt
// buiten de motor geloot en staat in de actie zelf. Zo geeft het opnieuw
// afspelen van de acties altijd hetzelfde spel (ongedaan maken, herstellen).
import { BORDEN, MUNTVAK, PECHVAK, type BordId, type VakSoort } from './borden';

export const MIN_SPELERS = 2;
export const MAX_SPELERS = 8;
export const RONDE_KEUZES = [10, 15, 20] as const;

export type Speler = {
  id: string;
  naam: string;
  vak: number;
  munten: number;
  platen: number;
  jokers: number;
};

/** Wat er tijdens een beurt gebeurt, op volgorde (voor animaties en uitleg). */
export type Gebeurtenis =
  | { soort: 'stap'; vak: number }
  | { soort: 'tourgeld'; bedrag: number }
  | { soort: 'plaat'; prijs: number; naar: number }
  | { soort: 'teWeinig'; prijs: number }
  | { soort: 'nietGekocht' };

/** Wat het vak doet waarop je landt. */
export type Uitkomst =
  | { soort: 'munten'; bedrag: number }
  | { soort: 'joker' }
  | { soort: 'start' }
  /** Vak waarvan de regel in een latere stap komt (muziek, verrassing, duel, Platenzaak). */
  | { soort: 'later'; vakSoort: VakSoort };

export type Fase =
  | { soort: 'gooien' }
  | { soort: 'route'; rest: number; opties: number[] }
  | { soort: 'plaat'; rest: number }
  | { soort: 'geland'; vak: number; uitkomst: Uitkomst }
  | { soort: 'einde' };

export type Toestand = {
  bordId: BordId;
  spelers: Speler[];
  aanBeurt: number;
  /** 1 tot en met `rondes`. */
  ronde: number;
  rondes: number;
  plaatVak: number;
  fase: Fase;
  worp: number | null;
  /** Gebeurtenissen van de huidige beurt. */
  beurt: Gebeurtenis[];
  /** Ids; meer dan één bij een gedeelde winst. */
  winnaars: string[];
};

export type Actie =
  | { type: 'start'; bord: BordId; namen: string[]; rondes: number }
  | { type: 'gooi'; worp: number }
  | { type: 'route'; naar: number }
  /** `naar` = de nieuwe plek van de gouden plaat (alleen bij kopen). */
  | { type: 'koop'; ja: boolean; naar?: number }
  | { type: 'volgende' };

export function begin(a: Extract<Actie, { type: 'start' }>): Toestand | null {
  const bord = BORDEN[a.bord];
  const namen = a.namen.map((n) => n.trim()).filter(Boolean);
  if (!bord || namen.length < MIN_SPELERS || namen.length > MAX_SPELERS) return null;
  if (!Number.isInteger(a.rondes) || a.rondes < 1 || a.rondes > 30) return null;
  return {
    bordId: a.bord,
    spelers: namen.map((naam, i) => ({ id: `p${i}`, naam, vak: bord.start, munten: 0, platen: 0, jokers: 0 })),
    aanBeurt: 0,
    ronde: 1,
    rondes: a.rondes,
    plaatVak: bord.plaatStart,
    fase: { soort: 'gooien' },
    worp: null,
    beurt: [],
    winnaars: [],
  };
}

/** Vakken waar de gouden plaat heen mag verhuizen: gewone vakken waar niemand staat. */
export function plaatKandidaten(t: Toestand): number[] {
  const bord = BORDEN[t.bordId];
  const bezet = new Set(t.spelers.map((s) => s.vak));
  return bord.vakken
    .map((v, i) => ({ v, i }))
    .filter(({ v, i }) => v.soort !== 'start' && v.soort !== 'winkel' && i !== t.plaatVak && !bezet.has(i))
    .map(({ i }) => i);
}

function metSpeler(t: Toestand, wijzig: (s: Speler) => Speler): Toestand {
  return { ...t, spelers: t.spelers.map((s, i) => (i === t.aanBeurt ? wijzig(s) : s)) };
}

/** Zet de speler aan de beurt op vak `naar`: tourgeld bij Start, stoppen bij de gouden plaat. */
function stap(t: Toestand, naar: number, rest: number): Toestand {
  const bord = BORDEN[t.bordId];
  let n = metSpeler(t, (s) => ({ ...s, vak: naar }));
  n = { ...n, beurt: [...n.beurt, { soort: 'stap', vak: naar }] };
  if (naar === bord.start) {
    n = metSpeler(n, (s) => ({ ...s, munten: s.munten + bord.tourgeld }));
    n = { ...n, beurt: [...n.beurt, { soort: 'tourgeld', bedrag: bord.tourgeld }] };
  }
  if (naar === n.plaatVak) {
    if (n.spelers[n.aanBeurt].munten >= bord.plaatPrijs) return { ...n, fase: { soort: 'plaat', rest } };
    n = { ...n, beurt: [...n.beurt, { soort: 'teWeinig', prijs: bord.plaatPrijs }] };
  }
  return loop(n, rest);
}

/** Loopt verder tot de stappen op zijn of er iets te kiezen is. */
function loop(t: Toestand, rest: number): Toestand {
  if (t.fase.soort === 'plaat') return t;
  const bord = BORDEN[t.bordId];
  if (rest <= 0) return land(t);
  const opties = bord.vakken[t.spelers[t.aanBeurt].vak].volgende;
  if (opties.length > 1) return { ...t, fase: { soort: 'route', rest, opties } };
  return stap({ ...t, fase: { soort: 'gooien' } }, opties[0], rest - 1);
}

function land(t: Toestand): Toestand {
  const vak = t.spelers[t.aanBeurt].vak;
  const soort = BORDEN[t.bordId].vakken[vak].soort;
  let uitkomst: Uitkomst;
  let n = t;
  if (soort === 'plus') {
    uitkomst = { soort: 'munten', bedrag: MUNTVAK };
    n = metSpeler(t, (s) => ({ ...s, munten: s.munten + MUNTVAK }));
  } else if (soort === 'min') {
    const kwijt = Math.min(PECHVAK, t.spelers[t.aanBeurt].munten);
    uitkomst = { soort: 'munten', bedrag: -kwijt };
    n = metSpeler(t, (s) => ({ ...s, munten: s.munten - kwijt }));
  } else if (soort === 'joker') {
    uitkomst = { soort: 'joker' };
    n = metSpeler(t, (s) => ({ ...s, jokers: s.jokers + 1 }));
  } else if (soort === 'start') {
    uitkomst = { soort: 'start' };
  } else {
    uitkomst = { soort: 'later', vakSoort: soort };
  }
  return { ...n, fase: { soort: 'geland', vak, uitkomst } };
}

/** Kleinste aantal stappen van vak `van` naar vak `naar` (over elke route). */
export function afstand(bordId: BordId, van: number, naar: number): number {
  const vakken = BORDEN[bordId].vakken;
  const gezien = new Map([[van, 0]]);
  const rij = [van];
  while (rij.length) {
    const vak = rij.shift()!;
    if (vak === naar) return gezien.get(vak)!;
    for (const n of vakken[vak].volgende)
      if (!gezien.has(n)) {
        gezien.set(n, gezien.get(vak)! + 1);
        rij.push(n);
      }
  }
  return Infinity;
}

/** Meeste gouden platen; bij gelijkspel de meeste munten. Daarna gedeeld. */
export function bepaalWinnaars(spelers: Speler[]): string[] {
  const beste = Math.max(...spelers.map((s) => s.platen));
  const kandidaten = spelers.filter((s) => s.platen === beste);
  const meesteMunten = Math.max(...kandidaten.map((s) => s.munten));
  return kandidaten.filter((s) => s.munten === meesteMunten).map((s) => s.id);
}

export function pasToe(t: Toestand, a: Actie): Toestand {
  const bord = BORDEN[t.bordId];
  switch (a.type) {
    case 'gooi': {
      if (t.fase.soort !== 'gooien' || !Number.isInteger(a.worp) || a.worp < 1 || a.worp > 6) return t;
      return loop({ ...t, worp: a.worp, beurt: [] }, a.worp);
    }
    case 'route': {
      if (t.fase.soort !== 'route' || !t.fase.opties.includes(a.naar)) return t;
      return stap({ ...t, fase: { soort: 'gooien' } }, a.naar, t.fase.rest - 1);
    }
    case 'koop': {
      if (t.fase.soort !== 'plaat') return t;
      const rest = t.fase.rest;
      const verder = { ...t, fase: { soort: 'gooien' } } as Toestand;
      if (!a.ja) return loop({ ...verder, beurt: [...t.beurt, { soort: 'nietGekocht' }] }, rest);
      if (a.naar === undefined || !plaatKandidaten(t).includes(a.naar)) return t;
      if (t.spelers[t.aanBeurt].munten < bord.plaatPrijs) return t;
      const n = metSpeler(verder, (s) => ({ ...s, munten: s.munten - bord.plaatPrijs, platen: s.platen + 1 }));
      return loop(
        { ...n, plaatVak: a.naar, beurt: [...t.beurt, { soort: 'plaat', prijs: bord.plaatPrijs, naar: a.naar }] },
        rest,
      );
    }
    case 'volgende': {
      if (t.fase.soort !== 'geland') return t;
      const volgende = (t.aanBeurt + 1) % t.spelers.length;
      const ronde = volgende === 0 ? t.ronde + 1 : t.ronde;
      if (ronde > t.rondes) {
        return { ...t, fase: { soort: 'einde' }, worp: null, beurt: [], winnaars: bepaalWinnaars(t.spelers) };
      }
      return { ...t, aanBeurt: volgende, ronde, fase: { soort: 'gooien' }, worp: null, beurt: [] };
    }
    default:
      return t;
  }
}

/** Speelt een lijst acties af vanaf de start. Ongeldig begin = null. */
export function speelAf(acties: Actie[]): Toestand | null {
  const [eerste, ...rest] = acties;
  if (!eerste || eerste.type !== 'start') return null;
  const t = begin(eerste);
  return t ? rest.reduce(pasToe, t) : null;
}

/** Wat "Ongedaan maken" terugdraait. */
export function laatsteActieTekst(a: Actie | undefined): string | null {
  switch (a?.type) {
    case 'gooi':
      return 'gooien';
    case 'route':
      return 'route kiezen';
    case 'koop':
      return a.ja ? 'gouden plaat kopen' : 'plaat niet kopen';
    case 'volgende':
      return 'volgende speler';
    default:
      return null;
  }
}
