// Spelmotor van Tournee: pure functies (toestand + actie → nieuwe toestand),
// los van de schermen. Het toeval (worp, kaart, verrassing, nieuwe plek van de
// gouden plaat) wordt buiten de motor geloot en staat in de actie zelf. Zo geeft
// het opnieuw afspelen van de acties altijd hetzelfde spel (ongedaan maken, herstellen).
import type { KaartInfo } from '../spel/motor';
import { BORDEN, MUNTVAK, PECHVAK, type BordId, type PlekId, type VakSoort } from './borden';
import { dichtstMunten, sprintMunten, VOLGORDES, zoekMinigame, SNELSTE, type MinigameId } from './minigames';
import { zoekVerrassing, type VerrassingId } from './verrassingen';

export type { KaartInfo };

export const MIN_SPELERS = 2;
export const MAX_SPELERS = 8;
export const RONDE_KEUZES = [10, 15, 20] as const;

/** Munten op het muziekvak: goed in je tijdlijn, en artiest + titel erbij. */
export const MUZIEK_GOED = 5;
export const MUZIEK_TITEL = 2;
export const BAR = 2;
export const KARAOKE = 5;
export const DUEL = 5;
export const MIKESTER = 5;

export type Speler = {
  id: string;
  naam: string;
  vak: number;
  munten: number;
  platen: number;
  jokers: number;
  /** Op jaartal gesorteerd. Begint met één open kaart. */
  tijdlijn: KaartInfo[];
};

/** Wat er tijdens een beurt gebeurt, op volgorde (voor animaties en uitleg). */
export type Gebeurtenis =
  | { soort: 'stap'; vak: number }
  | { soort: 'tourgeld'; bedrag: number }
  | { soort: 'plaat'; prijs: number; naar: number }
  | { soort: 'teWeinig'; prijs: number }
  | { soort: 'nietGekocht' }
  | { soort: 'jukebox'; decennium: number | null }
  | { soort: 'uitdaging'; tegen: string | null };

/** Muziekvak: "vóór of na" een kaart uit je tijdlijn, of een plek in je hele tijdlijn. */
export type Vraag = { soort: 'voorNa'; ref: KaartInfo } | { soort: 'tijdlijn' };

/** Wat het vak doet waarop je landt. */
export type Uitkomst =
  | { soort: 'munten'; bedrag: number; plek?: PlekId }
  | { soort: 'joker' }
  | { soort: 'start' }
  | { soort: 'niets'; plek?: PlekId }
  | { soort: 'geenMuziek' }
  | { soort: 'muziek'; kaart: KaartInfo; goed: boolean; titel: boolean; bedrag: number }
  | { soort: 'karaoke'; kaart: KaartInfo; titel: boolean; bedrag: number }
  | { soort: 'duel'; kaart: KaartInfo; gokken: Record<string, number>; winnaar: string | null; bedrag: number }
  | { soort: 'mikester'; van: string | null; bedrag: number }
  | { soort: 'verrassing'; id: VerrassingId; bedrag: number; ruilMet?: string }
  /** Vak waarvan de regel in een latere stap komt (Platenzaak). */
  | { soort: 'later'; vakSoort: VakSoort };

type MetKaart = { kaart: KaartInfo | null; startMs: number };

export type Fase =
  | { soort: 'gooien' }
  | { soort: 'route'; rest: number; opties: number[] }
  | { soort: 'plaat'; rest: number }
  | { soort: 'jukebox'; rest: number }
  | { soort: 'biljart'; rest: number }
  | ({ soort: 'muziek'; vraag: Vraag; hints: string[] } & MetKaart)
  | { soort: 'muziekUitslag'; kaart: KaartInfo; vraag: Vraag; hints: string[]; goed: boolean; plek: number }
  | ({ soort: 'karaoke'; hints: string[] } & MetKaart)
  | { soort: 'karaokeUitslag'; kaart: KaartInfo; hints: string[] }
  | ({ soort: 'duel'; tegen: string; gokken: Record<string, number> } & MetKaart)
  | { soort: 'mikester' }
  | { soort: 'verrassing' }
  | { soort: 'geland'; vak: number; uitkomst: Uitkomst }
  /**
   * Minigame na een ronde. `antwoorden` is null tot het onthullen; `munten` is
   * null tot de uitslag bekend is (bij Snelste vinger pas na het kiezen van de winnaar).
   */
  | {
      soort: 'minigame';
      id: MinigameId | null;
      kaarten: KaartInfo[];
      startMs: number[];
      antwoorden: Record<string, number> | null;
      munten: Record<string, number> | null;
    }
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
  /** Kaartsets waaruit de nummers komen (leeg bij een tour van vóór T2). */
  setIds: string[];
  /** Sleutels van alle kaarten die al op tafel kwamen. */
  gespeeld: string[];
  /** Gekozen bij de Jukebox: het decennium van het volgende nummer (bijv. 1980). */
  jukebox: number | null;
  /** Uitgedaagd bij het Biljart: na het landen volgt een duel met deze speler. */
  duelTegen: string | null;
  /** Na elke ronde een minigame (tours van vóór T4: nee). */
  minigames: boolean;
  /** De minigame van de vorige ronde (niet twee keer achter elkaar dezelfde). */
  vorigeMinigame: MinigameId | null;
};

export type Actie =
  | { type: 'start'; bord: BordId; namen: string[]; rondes: number; setIds?: string[]; startKaarten?: KaartInfo[]; minigames?: boolean }
  | { type: 'gooi'; worp: number }
  | { type: 'route'; naar: number }
  /** `naar` = de nieuwe plek van de gouden plaat (alleen bij kopen). */
  | { type: 'koop'; ja: boolean; naar?: number }
  | { type: 'decennium'; decennium: number | null }
  | { type: 'uitdagen'; tegen: string | null }
  /** Een nummer voor het muziekvak, karaoke of duel. Nog een keer = vervangen (nummer speelt niet). */
  | { type: 'trek'; kaart: KaartInfo; startMs: number }
  /** Geen nummers (meer) beschikbaar: het vak overslaan. */
  | { type: 'overslaan' }
  | { type: 'joker'; hint: string }
  /** Muziekvak: plek in de tijdlijn, of bij "vóór of na": 0 = vóór, 1 = na. */
  | { type: 'leg'; plek: number }
  | { type: 'onthul' }
  /** Wist je artiest én titel? */
  | { type: 'titel'; ja: boolean }
  | { type: 'gok'; speler: string; jaar: number }
  | { type: 'steel'; van: string | null }
  | { type: 'verrassing'; id: VerrassingId }
  /** Welke minigame er na deze ronde gespeeld wordt (geloot buiten de motor). */
  | { type: 'minigame'; id: MinigameId }
  /** De nummers voor de minigame. Nog een keer = vervangen (een nummer speelt niet). */
  | { type: 'mgKaarten'; kaarten: KaartInfo[]; startMs: number[] }
  /** Onthullen met ieders antwoord: jaartal (dichtst bij) of volgorde 0–5 (sprint); leeg bij Snelste vinger. */
  | { type: 'mgOnthul'; antwoorden: Record<string, number> }
  /** Snelste vinger: wie het als eerste goed had (of niemand). */
  | { type: 'mgWinnaar'; speler: string | null }
  | { type: 'volgende' };

export function begin(a: Extract<Actie, { type: 'start' }>): Toestand | null {
  const bord = BORDEN[a.bord];
  const namen = a.namen.map((n) => n.trim()).filter(Boolean);
  if (!bord || namen.length < MIN_SPELERS || namen.length > MAX_SPELERS) return null;
  if (!Number.isInteger(a.rondes) || a.rondes < 1 || a.rondes > 30) return null;
  const start = a.startKaarten ?? [];
  if (start.length && start.length !== namen.length) return null;
  return {
    bordId: a.bord,
    spelers: namen.map((naam, i) => ({
      id: `p${i}`,
      naam,
      vak: bord.start,
      munten: 0,
      platen: 0,
      jokers: 0,
      tijdlijn: start[i] ? [start[i]] : [],
    })),
    aanBeurt: 0,
    ronde: 1,
    rondes: a.rondes,
    plaatVak: bord.plaatStart,
    fase: { soort: 'gooien' },
    worp: null,
    beurt: [],
    winnaars: [],
    setIds: a.setIds ?? [],
    gespeeld: start.map((k) => k.sleutel),
    jukebox: null,
    duelTegen: null,
    minigames: a.minigames ?? false,
    vorigeMinigame: null,
  };
}

/** Munten erbij voor iedereen in `uit` (id → bedrag). */
const metMunten = (t: Toestand, uit: Record<string, number>): Toestand => ({
  ...t,
  spelers: t.spelers.map((s) => (uit[s.id] ? { ...s, munten: s.munten + uit[s.id] } : s)),
});

/** Na de minigame (of zonder minigames): de volgende ronde, of het einde van de tour. */
function volgendeRonde(t: Toestand): Toestand {
  const ronde = t.ronde + 1;
  if (ronde > t.rondes) return { ...t, fase: { soort: 'einde' }, worp: null, beurt: [], winnaars: bepaalWinnaars(t.spelers) };
  return { ...t, aanBeurt: 0, ronde, fase: { soort: 'gooien' }, worp: null, beurt: [] };
}

/** Vakken waar de gouden plaat heen mag verhuizen: gewone vakken waar niemand staat. */
export function plaatKandidaten(t: Toestand): number[] {
  const bord = BORDEN[t.bordId];
  const bezet = new Set(t.spelers.map((s) => s.vak));
  return bord.vakken
    .map((v, i) => ({ v, i }))
    .filter(({ v, i }) => !['start', 'winkel', 'plek'].includes(v.soort) && i !== t.plaatVak && !bezet.has(i))
    .map(({ i }) => i);
}

/** Wie leidt: meeste gouden platen, dan meeste munten. Null bij gelijkspel. */
export function leider(t: Toestand): string | null {
  const volgorde = [...t.spelers].sort((a, b) => b.platen - a.platen || b.munten - a.munten);
  const [eerste, tweede] = volgorde;
  if (tweede && tweede.platen === eerste.platen && tweede.munten === eerste.munten) return null;
  return eerste.id;
}

/** De kaart uit je tijdlijn waar je bij "vóór of na" omheen raadt: de middelste. */
export function referentie(tijdlijn: KaartInfo[]): KaartInfo | null {
  return tijdlijn.length ? tijdlijn[Math.floor((tijdlijn.length - 1) / 2)] : null;
}

/** De plek van een jaartal in een tijdlijn (na kaarten met hetzelfde jaar). */
export function juistePlek(tijdlijn: KaartInfo[], jaar: number): number {
  const i = tijdlijn.findIndex((k) => k.jaar > jaar);
  return i === -1 ? tijdlijn.length : i;
}

/** Zit `jaar` goed op `plek`? Een gelijk jaartal telt als goed. */
export function plekKlopt(tijdlijn: KaartInfo[], plek: number, jaar: number): boolean {
  const voor = tijdlijn[plek - 1];
  const na = tijdlijn[plek];
  return (!voor || voor.jaar <= jaar) && (!na || na.jaar >= jaar);
}

const voegToe = (tijdlijn: KaartInfo[], k: KaartInfo) => {
  const plek = juistePlek(tijdlijn, k.jaar);
  return [...tijdlijn.slice(0, plek), k, ...tijdlijn.slice(plek)];
};

function metSpeler(t: Toestand, wijzig: (s: Speler) => Speler, id = t.spelers[t.aanBeurt].id): Toestand {
  return { ...t, spelers: t.spelers.map((s) => (s.id === id ? wijzig(s) : s)) };
}

const munten = (bedrag: number) => (s: Speler) => ({ ...s, munten: Math.max(0, s.munten + bedrag) });

/** Zet de speler aan de beurt op vak `naar`: tourgeld bij Start, stoppen bij de plaat en plekken. */
function stap(t: Toestand, naar: number, rest: number): Toestand {
  const bord = BORDEN[t.bordId];
  let n = metSpeler(t, (s) => ({ ...s, vak: naar }));
  n = { ...n, beurt: [...n.beurt, { soort: 'stap', vak: naar }] };
  if (naar === bord.start) {
    n = metSpeler(n, munten(bord.tourgeld));
    n = { ...n, beurt: [...n.beurt, { soort: 'tourgeld', bedrag: bord.tourgeld }] };
  }
  if (naar === n.plaatVak) {
    if (n.spelers[n.aanBeurt].munten >= bord.plaatPrijs) return { ...n, fase: { soort: 'plaat', rest } };
    n = { ...n, beurt: [...n.beurt, { soort: 'teWeinig', prijs: bord.plaatPrijs }] };
  }
  const plek = bord.vakken[naar].plek;
  if (plek === 'jukebox') return { ...n, fase: { soort: 'jukebox', rest } };
  if (plek === 'biljart' && n.duelTegen === null) return { ...n, fase: { soort: 'biljart', rest } };
  return loop(n, rest);
}

/** Loopt verder tot de stappen op zijn of er iets te kiezen is. */
function loop(t: Toestand, rest: number): Toestand {
  const bord = BORDEN[t.bordId];
  if (rest <= 0) return land(t);
  const opties = bord.vakken[t.spelers[t.aanBeurt].vak].volgende;
  if (opties.length > 1) return { ...t, fase: { soort: 'route', rest, opties } };
  return stap(t, opties[0], rest - 1);
}

const geland = (t: Toestand, uitkomst: Uitkomst): Toestand => ({
  ...t,
  fase: { soort: 'geland', vak: t.spelers[t.aanBeurt].vak, uitkomst },
});

function land(t: Toestand): Toestand {
  const speler = t.spelers[t.aanBeurt];
  const vak = BORDEN[t.bordId].vakken[speler.vak];
  switch (vak.soort) {
    case 'plus':
      return geland(metSpeler(t, munten(MUNTVAK)), { soort: 'munten', bedrag: MUNTVAK });
    case 'min': {
      const kwijt = Math.min(PECHVAK, speler.munten);
      return geland(metSpeler(t, munten(-kwijt)), { soort: 'munten', bedrag: -kwijt });
    }
    case 'joker':
      return geland(metSpeler(t, (s) => ({ ...s, jokers: s.jokers + 1 })), { soort: 'joker' });
    case 'start':
      return geland(t, { soort: 'start' });
    case 'muziek': {
      const ref = referentie(speler.tijdlijn);
      const vraag: Vraag = BORDEN[t.bordId].muziekvraag === 'voorNa' && ref ? { soort: 'voorNa', ref } : { soort: 'tijdlijn' };
      return { ...t, fase: { soort: 'muziek', vraag, hints: [], kaart: null, startMs: 0 } };
    }
    case 'duel':
      return { ...t, fase: { soort: 'duel', tegen: '', gokken: {}, kaart: null, startMs: 0 } };
    case 'mikester':
      return { ...t, fase: { soort: 'mikester' } };
    case 'event':
      return { ...t, fase: { soort: 'verrassing' } };
    case 'plek':
      if (vak.plek === 'bar') return geland(metSpeler(t, munten(BAR)), { soort: 'munten', bedrag: BAR, plek: 'bar' });
      if (vak.plek === 'karaoke') return { ...t, fase: { soort: 'karaoke', hints: [], kaart: null, startMs: 0 } };
      return geland(t, { soort: 'niets', plek: vak.plek });
    default:
      return geland(t, { soort: 'later', vakSoort: vak.soort });
  }
}

/** Meeste gouden platen; bij gelijkspel de meeste munten. Daarna gedeeld. */
export function bepaalWinnaars(spelers: Speler[]): string[] {
  const beste = Math.max(...spelers.map((s) => s.platen));
  const kandidaten = spelers.filter((s) => s.platen === beste);
  const meesteMunten = Math.max(...kandidaten.map((s) => s.munten));
  return kandidaten.filter((s) => s.munten === meesteMunten).map((s) => s.id);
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

/** Wie meedoet aan het duel dat nu loopt (uitdager eerst). */
export function duellisten(t: Toestand): string[] {
  return t.fase.soort === 'duel' ? [t.spelers[t.aanBeurt].id, t.fase.tegen] : [];
}

function verrassing(t: Toestand, id: VerrassingId): Toestand {
  const ik = t.spelers[t.aanBeurt];
  switch (id) {
    case 'radiohit':
      return geland({ ...t, spelers: t.spelers.map(munten(2)) }, { soort: 'verrassing', id, bedrag: 2 });
    case 'fooi':
      return geland(metSpeler(t, munten(5)), { soort: 'verrassing', id, bedrag: 5 });
    case 'gitaar': {
      const kwijt = Math.min(4, ik.munten);
      return geland(metSpeler(t, munten(-kwijt)), { soort: 'verrassing', id, bedrag: -kwijt });
    }
    case 'royalty':
      return geland(metSpeler(t, munten(ik.tijdlijn.length)), { soort: 'verrassing', id, bedrag: ik.tijdlijn.length });
    case 'feest': {
      const betalers = t.spelers.filter((s) => s.id !== ik.id && s.munten > 0).map((s) => s.id);
      const n = {
        ...t,
        spelers: t.spelers.map((s) =>
          s.id === ik.id ? { ...s, munten: s.munten + betalers.length } : betalers.includes(s.id) ? { ...s, munten: s.munten - 1 } : s,
        ),
      };
      return geland(n, { soort: 'verrassing', id, bedrag: betalers.length });
    }
    case 'joker':
      return geland(metSpeler(t, (s) => ({ ...s, jokers: s.jokers + 1 })), { soort: 'verrassing', id, bedrag: 0 });
    case 'ruil': {
      const l = leider(t);
      if (!l || l === ik.id) return geland(t, { soort: 'verrassing', id, bedrag: 0 });
      const zijnVak = t.spelers.find((s) => s.id === l)!.vak;
      let n = metSpeler(t, (s) => ({ ...s, vak: ik.vak }), l);
      n = metSpeler(n, (s) => ({ ...s, vak: zijnVak }));
      return geland(n, { soort: 'verrassing', id, bedrag: 0, ruilMet: l });
    }
  }
}

export function pasToe(t: Toestand, a: Actie): Toestand {
  const bord = BORDEN[t.bordId];
  const f = t.fase;
  const ik = t.spelers[t.aanBeurt];
  switch (a.type) {
    case 'gooi': {
      if (f.soort !== 'gooien' || !Number.isInteger(a.worp) || a.worp < 1 || a.worp > 6) return t;
      return loop({ ...t, worp: a.worp, beurt: [] }, a.worp);
    }
    case 'route': {
      if (f.soort !== 'route' || !f.opties.includes(a.naar)) return t;
      return stap(t, a.naar, f.rest - 1);
    }
    case 'koop': {
      if (f.soort !== 'plaat') return t;
      if (!a.ja) return loop({ ...t, beurt: [...t.beurt, { soort: 'nietGekocht' }] }, f.rest);
      if (a.naar === undefined || !plaatKandidaten(t).includes(a.naar)) return t;
      if (ik.munten < bord.plaatPrijs) return t;
      const n = metSpeler(t, (s) => ({ ...s, munten: s.munten - bord.plaatPrijs, platen: s.platen + 1 }));
      return loop({ ...n, plaatVak: a.naar, beurt: [...t.beurt, { soort: 'plaat', prijs: bord.plaatPrijs, naar: a.naar }] }, f.rest);
    }
    case 'decennium': {
      if (f.soort !== 'jukebox') return t;
      if (a.decennium !== null && (!Number.isInteger(a.decennium) || a.decennium % 10 !== 0 || a.decennium < 1900 || a.decennium > 2090))
        return t;
      return loop({ ...t, jukebox: a.decennium, beurt: [...t.beurt, { soort: 'jukebox', decennium: a.decennium }] }, f.rest);
    }
    case 'uitdagen': {
      const geldig = a.tegen !== null && a.tegen !== ik.id && t.spelers.some((s) => s.id === a.tegen);
      // Biljart (langs lopen): uitdagen mag, overslaan ook.
      if (f.soort === 'biljart') {
        if (a.tegen !== null && !geldig) return t;
        return loop({ ...t, duelTegen: a.tegen, beurt: [...t.beurt, { soort: 'uitdaging', tegen: a.tegen }] }, f.rest);
      }
      // Duelvak: kies je tegenstander.
      if (f.soort === 'duel' && !f.tegen && geldig) return { ...t, fase: { ...f, tegen: a.tegen! } };
      return t;
    }
    case 'trek': {
      if (f.soort !== 'muziek' && f.soort !== 'karaoke' && f.soort !== 'duel') return t;
      if (f.soort === 'duel' && (!f.tegen || Object.keys(f.gokken).length)) return t;
      if (t.gespeeld.includes(a.kaart.sleutel)) return t;
      const hints = f.soort === 'duel' ? {} : { hints: [] };
      return {
        ...t,
        fase: { ...f, ...hints, kaart: a.kaart, startMs: a.startMs } as Fase,
        gespeeld: [...t.gespeeld, a.kaart.sleutel],
        jukebox: null,
      };
    }
    case 'overslaan': {
      if ((f.soort === 'muziek' || f.soort === 'karaoke' || f.soort === 'duel') && f.kaart === null) return geland(t, { soort: 'geenMuziek' });
      // Minigame zonder (genoeg) nummers: overslaan, niemand krijgt munten.
      if (f.soort === 'minigame' && !f.kaarten.length && f.antwoorden === null) return { ...t, fase: { ...f, antwoorden: {}, munten: {} } };
      return t;
    }
    case 'joker': {
      if ((f.soort !== 'muziek' && f.soort !== 'karaoke') || !f.kaart || ik.jokers < 1 || f.hints.includes(a.hint)) return t;
      const n = metSpeler(t, (s) => ({ ...s, jokers: s.jokers - 1 }));
      return { ...n, fase: { ...f, hints: [...f.hints, a.hint] } };
    }
    case 'leg': {
      if (f.soort !== 'muziek' || !f.kaart || !Number.isInteger(a.plek)) return t;
      const kaart = f.kaart;
      let goed: boolean;
      if (f.vraag.soort === 'voorNa') {
        if (a.plek !== 0 && a.plek !== 1) return t;
        goed = a.plek === 0 ? kaart.jaar <= f.vraag.ref.jaar : kaart.jaar >= f.vraag.ref.jaar;
      } else {
        if (a.plek < 0 || a.plek > ik.tijdlijn.length) return t;
        goed = plekKlopt(ik.tijdlijn, a.plek, kaart.jaar);
      }
      const n = goed ? metSpeler(t, (s) => ({ ...s, tijdlijn: voegToe(s.tijdlijn, kaart), munten: s.munten + MUZIEK_GOED })) : t;
      return { ...n, fase: { soort: 'muziekUitslag', kaart, vraag: f.vraag, hints: f.hints, goed, plek: a.plek } };
    }
    case 'onthul': {
      if (f.soort !== 'karaoke' || !f.kaart) return t;
      return { ...t, fase: { soort: 'karaokeUitslag', kaart: f.kaart, hints: f.hints } };
    }
    case 'titel': {
      if (f.soort === 'muziekUitslag') {
        const extra = a.ja ? MUZIEK_TITEL : 0;
        return geland(metSpeler(t, munten(extra)), {
          soort: 'muziek',
          kaart: f.kaart,
          goed: f.goed,
          titel: a.ja,
          bedrag: (f.goed ? MUZIEK_GOED : 0) + extra,
        });
      }
      if (f.soort === 'karaokeUitslag') {
        const bedrag = a.ja ? KARAOKE : 0;
        return geland(metSpeler(t, munten(bedrag)), { soort: 'karaoke', kaart: f.kaart, titel: a.ja, bedrag });
      }
      return t;
    }
    case 'gok': {
      if (f.soort !== 'duel' || !f.kaart || !Number.isInteger(a.jaar) || a.jaar < 1900 || a.jaar > 2100) return t;
      if (!duellisten(t).includes(a.speler) || a.speler in f.gokken) return t;
      const gokken = { ...f.gokken, [a.speler]: a.jaar };
      if (Object.keys(gokken).length < 2) return { ...t, fase: { ...f, gokken } };
      // Allebei gegokt: wie het dichtst bij zit, krijgt munten van de ander.
      const [x, y] = duellisten(t);
      const dx = Math.abs(gokken[x] - f.kaart.jaar);
      const dy = Math.abs(gokken[y] - f.kaart.jaar);
      const winnaar = dx === dy ? null : dx < dy ? x : y;
      const verliezer = winnaar === x ? y : x;
      const bedrag = winnaar ? Math.min(DUEL, t.spelers.find((s) => s.id === verliezer)!.munten) : 0;
      let n = t;
      if (winnaar && bedrag) n = metSpeler(metSpeler(n, munten(bedrag), winnaar), munten(-bedrag), verliezer);
      return geland(n, { soort: 'duel', kaart: f.kaart, gokken, winnaar, bedrag });
    }
    case 'steel': {
      if (f.soort !== 'mikester') return t;
      if (a.van === null) return geland(t, { soort: 'mikester', van: null, bedrag: 0 });
      const slachtoffer = t.spelers.find((s) => s.id === a.van);
      if (!slachtoffer || slachtoffer.id === ik.id) return t;
      const bedrag = Math.min(MIKESTER, slachtoffer.munten);
      const n = metSpeler(metSpeler(t, munten(bedrag)), munten(-bedrag), slachtoffer.id);
      return geland(n, { soort: 'mikester', van: slachtoffer.id, bedrag });
    }
    case 'verrassing': {
      if (f.soort !== 'verrassing' || !zoekVerrassing(a.id)) return t;
      return verrassing(t, a.id);
    }
    case 'volgende': {
      if (f.soort === 'minigame') return f.munten === null ? t : volgendeRonde(t);
      if (f.soort !== 'geland') return t;
      // Uitgedaagd bij het Biljart: eerst het duel.
      if (t.duelTegen) return { ...t, duelTegen: null, fase: { soort: 'duel', tegen: t.duelTegen, gokken: {}, kaart: null, startMs: 0 } };
      const volgende = (t.aanBeurt + 1) % t.spelers.length;
      if (volgende !== 0) return { ...t, aanBeurt: volgende, fase: { soort: 'gooien' }, worp: null, beurt: [] };
      // Iedereen is geweest: eerst de minigame van deze ronde.
      if (t.minigames) {
        return {
          ...t,
          worp: null,
          beurt: [],
          fase: { soort: 'minigame', id: null, kaarten: [], startMs: [], antwoorden: null, munten: null },
        };
      }
      return volgendeRonde(t);
    }
    case 'minigame': {
      if (f.soort !== 'minigame' || f.id !== null || !zoekMinigame(a.id)) return t;
      return { ...t, fase: { ...f, id: a.id }, vorigeMinigame: a.id };
    }
    case 'mgKaarten': {
      if (f.soort !== 'minigame' || !f.id || f.antwoorden !== null) return t;
      const nodig = zoekMinigame(f.id)!.nummers;
      const sleutels = a.kaarten.map((k) => k.sleutel);
      if (a.kaarten.length !== nodig || a.startMs.length !== nodig || new Set(sleutels).size !== nodig) return t;
      if (sleutels.some((k) => t.gespeeld.includes(k))) return t;
      return { ...t, fase: { ...f, kaarten: a.kaarten, startMs: a.startMs }, gespeeld: [...t.gespeeld, ...sleutels] };
    }
    case 'mgOnthul': {
      if (f.soort !== 'minigame' || !f.id || !f.kaarten.length || f.antwoorden !== null) return t;
      const ids = t.spelers.map((s) => s.id);
      const antwoorden = a.antwoorden;
      if (f.id === 'snelste') {
        if (Object.keys(antwoorden).length) return t;
        return { ...t, fase: { ...f, antwoorden: {} } };
      }
      // Iedereen moet een (geldig) antwoord hebben, en niemand anders.
      if (Object.keys(antwoorden).length !== ids.length || !ids.every((id) => id in antwoorden)) return t;
      const geldig = (x: number) =>
        Number.isInteger(x) && (f.id === 'dichtst' ? x >= 1900 && x <= 2100 : x >= 0 && x < VOLGORDES.length);
      if (!ids.every((id) => geldig(antwoorden[id]))) return t;
      const uit = f.id === 'dichtst' ? dichtstMunten(f.kaarten[0].jaar, antwoorden) : sprintMunten(f.kaarten, antwoorden);
      return { ...metMunten(t, uit), fase: { ...f, antwoorden, munten: uit } };
    }
    case 'mgWinnaar': {
      if (f.soort !== 'minigame' || f.id !== 'snelste' || f.antwoorden === null || f.munten !== null) return t;
      if (a.speler !== null && !t.spelers.some((s) => s.id === a.speler)) return t;
      const uit = a.speler ? { [a.speler]: SNELSTE } : {};
      return { ...metMunten(t, uit), fase: { ...f, munten: uit } };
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
    case 'decennium':
      return 'decennium kiezen';
    case 'uitdagen':
      return 'uitdagen';
    case 'trek':
      return 'nummer afspelen';
    case 'overslaan':
      return 'overslaan';
    case 'joker':
      return 'joker';
    case 'leg':
      return 'antwoord';
    case 'onthul':
      return 'onthullen';
    case 'titel':
      return 'artiest en titel';
    case 'gok':
      return 'jaartal raden';
    case 'steel':
      return 'Mikester!';
    case 'verrassing':
      return 'verrassingskaart';
    case 'volgende':
      return 'volgende';
    case 'minigame':
      return 'minigame kiezen';
    case 'mgKaarten':
      return 'nummers afspelen';
    case 'mgOnthul':
      return 'onthullen';
    case 'mgWinnaar':
      return 'winnaar kiezen';
    default:
      return null;
  }
}
