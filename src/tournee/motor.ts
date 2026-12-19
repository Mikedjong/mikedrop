// Spelmotor van Tournee: pure functies (toestand + actie → nieuwe toestand),
// los van de schermen. Het toeval (worp, kaart, verrassing, nieuwe plek van de
// gouden plaat) wordt buiten de motor geloot en staat in de actie zelf. Zo geeft
// het opnieuw afspelen van de acties altijd hetzelfde spel (ongedaan maken, herstellen).
import type { KaartInfo } from '../spel/motor';
import { bepaalBonus, type BonusUitslag } from './bonus';
import { BORDEN, MUNTVAK, OPTREDEN, PECHVAK, VALVAK, type BordId, type PlekId, type VakSoort } from './borden';
import { dichtstMunten, sprintMunten, VOLGORDES, zoekMinigame, SNELSTE, type MinigameId } from './minigames';
import { GOEDKOOPSTE, GRATIS_SPULLEN, MAX_SPULLEN, VALSTRIK, zoekSpul, type SpulId } from './spullen';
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
/** In de laatste zoveel rondes tellen munt- en pechvakken dubbel. */
export const FINALE_RONDES = 5;

export type Speler = {
  id: string;
  naam: string;
  vak: number;
  munten: number;
  platen: number;
  jokers: number;
  /** De rugzak: gekocht in de Platenzaak, hooguit MAX_SPULLEN. Een hint-joker werkt als een gewone joker. */
  spullen: SpulId[];
  /** Op jaartal gesorteerd. Begint met één open kaart. */
  tijdlijn: KaartInfo[];
  /** Alle munten die er tijdens de tour bij kwamen (voor de bonusplaat Muntenkoning). */
  verdiend: number;
  /** Aantal gewonnen minigames (voor de bonusplaat Minigamekampioen). */
  minigames: number;
  /** Op de Camping geland: de volgende beurt gaat voorbij. */
  slaapt: boolean;
};

/** Een valstrik op het bord: wie erop landt, betaalt de eigenaar. Blijft de hele tour liggen. */
export type Valstrik = { vak: number; van: string };

/** Een hint die één speler koos bij een duel of minigame; `nr` = het hoeveelste nummer (sprint: 0–2). */
export type SpelerHint = { speler: string; hint: string; nr: number };

/** Wat er tijdens een beurt gebeurt, op volgorde (voor animaties en uitleg). */
export type Gebeurtenis =
  | { soort: 'stap'; vak: number }
  | { soort: 'tourgeld'; bedrag: number }
  | { soort: 'plaat'; prijs: number; naar: number }
  | { soort: 'teWeinig'; prijs: number }
  | { soort: 'nietGekocht' }
  | { soort: 'jukebox'; decennium: number | null }
  | { soort: 'uitdaging'; tegen: string | null }
  /** Langs de Platenzaak, maar er valt niets te kopen: te weinig munten of een volle rugzak. */
  | { soort: 'winkelVoorbij'; reden: 'munten' | 'vol' }
  | { soort: 'gekocht'; spul: SpulId }
  | { soort: 'valstrik'; van: string; bedrag: number }
  /** Betaald voor een route (backstage, vlucht); `naar` = het eerste vak ervan. */
  | { soort: 'tol'; naar: number; bedrag: number }
  /** Langs een betaalde route, maar te weinig munten. */
  | { soort: 'routeTeDuur'; naar: number; prijs: number }
  | { soort: 'minigameKeuze'; id: MinigameId | null };

/** Wat er tussen twee beurten gebeurde; staat bij het begin van de volgende beurt. */
export type Nieuws =
  | { soort: 'slaapt'; wie: string }
  | { soort: 'optreden'; bedrag: number }
  | { soort: 'plaatVerhuist' }
  | { soort: 'finale' };

/** Muziekvak: "vóór of na" een kaart uit je tijdlijn, of een plek in je hele tijdlijn. */
export type Vraag = { soort: 'voorNa'; ref: KaartInfo } | { soort: 'tijdlijn' } | { soort: 'artiest' };

/** Wat het vak doet waarop je landt. */
export type Uitkomst =
  | { soort: 'munten'; bedrag: number; plek?: PlekId; dubbel?: boolean }
  /** Een valstrik van het bord zelf. */
  | { soort: 'valvak'; bedrag: number }
  | { soort: 'vliegveld' }
  | { soort: 'camping' }
  /** Foodtrucks: het gekozen spul. */
  | { soort: 'gratis'; spul: SpulId }
  | { soort: 'joker' }
  | { soort: 'start' }
  | { soort: 'niets'; plek?: PlekId }
  | { soort: 'geenMuziek' }
  | { soort: 'muziek'; kaart: KaartInfo; goed: boolean; titel: boolean; bedrag: number; /** De plek klopte, maar de artiest niet. */ artiestFout?: boolean }
  | { soort: 'karaoke'; kaart: KaartInfo; titel: boolean; bedrag: number }
  | { soort: 'duel'; kaart: KaartInfo; gokken: Record<string, number>; winnaar: string | null; bedrag: number }
  | { soort: 'mikester'; van: string | null; bedrag: number }
  | { soort: 'verrassing'; id: VerrassingId; bedrag: number; ruilMet?: string }
  | { soort: 'winkel' }
  /** Vak dat niets doet (de Platenzaak in een tour van vóór T5). */
  | { soort: 'later'; vakSoort: VakSoort };

type MetKaart = { kaart: KaartInfo | null; startMs: number };

export type Fase =
  | { soort: 'gooien' }
  | { soort: 'route'; rest: number; opties: number[] }
  | { soort: 'plaat'; rest: number }
  | { soort: 'jukebox'; rest: number }
  | { soort: 'biljart'; rest: number }
  | { soort: 'winkel'; rest: number }
  /** Langs de Danstent: kies de volgende minigame. */
  | { soort: 'danstent'; rest: number }
  /** Geland bij de Foodtrucks: kies een gratis spul. */
  | { soort: 'foodtrucks' }
  | ({ soort: 'muziek'; vraag: Vraag; hints: string[] } & MetKaart)
  | { soort: 'muziekUitslag'; kaart: KaartInfo; vraag: Vraag; hints: string[]; goed: boolean; plek: number }
  | ({ soort: 'karaoke'; hints: string[] } & MetKaart)
  | { soort: 'karaokeUitslag'; kaart: KaartInfo; hints: string[] }
  | ({ soort: 'duel'; tegen: string; gokken: Record<string, number>; hints: SpelerHint[] } & MetKaart)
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
      hints: SpelerHint[];
      antwoorden: Record<string, number> | null;
      munten: Record<string, number> | null;
      /** Het Theater: een extra minigame midden in de ronde; wie er landde, kiest. */
      extra: boolean;
    }
  /** Na de laatste ronde: de bonusplaten (al bijgeteld), vóór de winnaar. */
  | { soort: 'bonus'; bonussen: BonusUitslag[] }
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
  /** De dobbelstenen van deze worp: één, of twee met de dubbele dobbelsteen. */
  stenen: number[];
  /** De dubbele dobbelsteen is ingezet voor de volgende worp. */
  dubbel: boolean;
  valstrikken: Valstrik[];
  /** Is de Platenzaak open? (tours van vóór T5: nee) */
  winkel: boolean;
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
  /** Gekozen bij de Danstent: de minigame na deze ronde. */
  gekozenMinigame: MinigameId | null;
  /** Finale en bonusplaten (tours van vóór T6: nee). */
  finale: boolean;
  nieuws: Nieuws[];
};

/** Wat er van een tour nodig is om het bord te tekenen; de stand die gasten krijgen past hier ook in. */
export type Beeld = Pick<Toestand, 'bordId' | 'aanBeurt' | 'plaatVak' | 'valstrikken' | 'dubbel' | 'ronde' | 'rondes' | 'finale'> & {
  fase: { soort: string };
  spelers: Pick<Speler, 'id' | 'naam' | 'vak' | 'munten' | 'platen' | 'spullen'>[];
};

export type Actie =
  | { type: 'start'; bord: BordId; namen: string[]; rondes: number; setIds?: string[]; startKaarten?: KaartInfo[]; minigames?: boolean; winkel?: boolean; finale?: boolean }
  /** `stenen` = de twee losse dobbelstenen bij de dubbele dobbelsteen (samen de worp). */
  | { type: 'gooi'; worp: number; stenen?: [number, number] }
  /** Een spul uit je rugzak, vóór het gooien. Valstrik: `vak`. Platenroof: `van`. */
  | { type: 'gebruik'; spul: SpulId; vak?: number; van?: string }
  | { type: 'winkelKoop'; spul: SpulId }
  /** Klaar in de Platenzaak: verder lopen. */
  | { type: 'winkelUit' }
  | { type: 'route'; naar: number }
  /** `naar` = de nieuwe plek van de gouden plaat (alleen bij kopen). */
  | { type: 'koop'; ja: boolean; naar?: number }
  | { type: 'decennium'; decennium: number | null }
  | { type: 'uitdagen'; tegen: string | null }
  /** Een nummer voor het muziekvak, karaoke of duel. Nog een keer = vervangen (nummer speelt niet). */
  | { type: 'trek'; kaart: KaartInfo; startMs: number }
  /** Geen nummers (meer) beschikbaar: het vak overslaan. */
  | { type: 'overslaan' }
  /** Bij een duel of minigame: `speler` zet hem in, voor nummer `nr`. */
  | { type: 'joker'; hint: string; speler?: string; nr?: number }
  /** Muziekvak: plek in de tijdlijn, of bij "vóór of na": 0 = vóór, 1 = na. */
  | { type: 'leg'; plek: number }
  | { type: 'onthul' }
  /** Wist je artiest én titel? */
  /** Op de Wereldtournee telt ook `artiest`: alleen de artiest goed. */
  | { type: 'titel'; ja: boolean; artiest?: boolean }
  /** Danstent: de volgende minigame, of het rad laten beslissen (null). */
  | { type: 'kiesMinigame'; id: MinigameId | null }
  /** Foodtrucks: een gratis spul. */
  | { type: 'gratis'; spul: SpulId }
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
  /** `plaatNaar` = waar de gouden plaat heen gaat als hij vanzelf verhuist (zie `plaatElke`). */
  | { type: 'volgende'; plaatNaar?: number };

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
      spullen: [],
      tijdlijn: start[i] ? [start[i]] : [],
      verdiend: 0,
      minigames: 0,
      slaapt: false,
    })),
    aanBeurt: 0,
    ronde: 1,
    rondes: a.rondes,
    plaatVak: bord.plaatStart,
    fase: { soort: 'gooien' },
    worp: null,
    stenen: [],
    dubbel: false,
    valstrikken: [],
    winkel: a.winkel ?? false,
    beurt: [],
    winnaars: [],
    setIds: a.setIds ?? [],
    gespeeld: start.map((k) => k.sleutel),
    jukebox: null,
    duelTegen: null,
    minigames: a.minigames ?? false,
    vorigeMinigame: null,
    gekozenMinigame: null,
    finale: a.finale ?? false,
    nieuws: [],
  };
}

/** Munten erbij of eraf (nooit onder nul); wat erbij komt, telt mee als verdiend. */
const munten = (bedrag: number) => (s: Speler) => ({
  ...s,
  munten: Math.max(0, s.munten + bedrag),
  verdiend: s.verdiend + Math.max(0, bedrag),
});

/** De uitslag van een minigame: munten erbij, en wie de meeste kreeg, heeft gewonnen. */
function metUitslag(t: Toestand, uit: Record<string, number>): Toestand {
  const hoogste = Math.max(0, ...Object.values(uit));
  return {
    ...t,
    spelers: t.spelers.map((s) =>
      uit[s.id] ? { ...munten(uit[s.id])(s), minigames: s.minigames + (uit[s.id] === hoogste ? 1 : 0) } : s,
    ),
  };
}

/** Tellen munt- en pechvakken nu dubbel? */
export const isFinale = (t: Pick<Toestand, 'finale' | 'ronde' | 'rondes'>) => t.finale && t.ronde > t.rondes - FINALE_RONDES;

const minigameFase = (id: MinigameId | null, extra: boolean): Fase => ({
  soort: 'minigame',
  id,
  kaarten: [],
  startMs: [],
  hints: [],
  antwoorden: null,
  munten: null,
  extra,
});

/** De beurt aan speler `i`; wie op de Camping slaapt, wordt overgeslagen. Is iedereen geweest, dan is de ronde klaar. */
function beurtVan(t: Toestand, i: number, plaatNaar?: number): Toestand {
  const s = t.spelers[i];
  if (!s) {
    if (!t.minigames) return volgendeRonde(t, plaatNaar);
    const id = t.gekozenMinigame;
    return { ...t, worp: null, beurt: [], fase: minigameFase(id, false), gekozenMinigame: null, vorigeMinigame: id ?? t.vorigeMinigame };
  }
  if (s.slaapt) {
    const wakker = metSpeler(t, (x) => ({ ...x, slaapt: false }), s.id);
    return beurtVan({ ...wakker, nieuws: [...t.nieuws, { soort: 'slaapt', wie: s.id }] }, i + 1, plaatNaar);
  }
  return { ...t, aanBeurt: i, fase: { soort: 'gooien' }, worp: null, beurt: [] };
}

/** Na de minigame (of zonder minigames): de volgende ronde, of het einde van de tour. */
function volgendeRonde(oud: Toestand, plaatNaar?: number): Toestand {
  const bord = BORDEN[oud.bordId];
  let t = oud;
  if (bord.optredenElke && t.ronde % bord.optredenElke === 0) {
    t = { ...t, spelers: t.spelers.map(munten(OPTREDEN)), nieuws: [...t.nieuws, { soort: 'optreden', bedrag: OPTREDEN }] };
  }
  if (t.ronde >= t.rondes) {
    t = { ...t, worp: null, beurt: [] };
    if (!t.finale) return naarEinde(t);
    const bonussen = bepaalBonus(t.spelers, t.minigames);
    const platen = (id: string) => bonussen.filter((b) => b.winnaars.includes(id)).length;
    return { ...t, spelers: t.spelers.map((s) => ({ ...s, platen: s.platen + platen(s.id) })), fase: { soort: 'bonus', bonussen } };
  }
  if (bord.plaatElke && t.ronde % bord.plaatElke === 0 && plaatNaar !== undefined && plaatKandidaten(t).includes(plaatNaar)) {
    t = { ...t, plaatVak: plaatNaar, nieuws: [...t.nieuws, { soort: 'plaatVerhuist' }] };
  }
  t = { ...t, ronde: t.ronde + 1 };
  if (isFinale(t) && !isFinale(oud)) t = { ...t, nieuws: [...t.nieuws, { soort: 'finale' }] };
  return beurtVan(t, 0, plaatNaar);
}

const naarEinde = (t: Toestand): Toestand => ({ ...t, fase: { soort: 'einde' }, winnaars: bepaalWinnaars(t.spelers) });

/** Hier komt nooit een gouden plaat of een gekochte valstrik. */
const GEEN_GEWOON_VAK: VakSoort[] = ['start', 'winkel', 'plek', 'vlucht', 'val'];

/** Vakken waar de gouden plaat heen mag verhuizen: gewone vakken waar niemand staat. */
export function plaatKandidaten(t: Toestand): number[] {
  const bord = BORDEN[t.bordId];
  const bezet = new Set(t.spelers.map((s) => s.vak));
  return bord.vakken
    .map((v, i) => ({ v, i }))
    .filter(({ v, i }) => !GEEN_GEWOON_VAK.includes(v.soort) && i !== t.plaatVak && !bezet.has(i))
    .map(({ i }) => i);
}

/** Alle jokers van een speler: van het jokervak en hint-jokers uit de rugzak. */
export const aantalJokers = (s: Speler) => s.jokers + s.spullen.filter((x) => x === 'hint').length;

const zonderSpul = (s: Speler, id: SpulId): Speler => {
  const i = s.spullen.indexOf(id);
  return { ...s, spullen: s.spullen.filter((_, k) => k !== i) };
};

/** Eén joker eraf; eerst een hint-joker uit de rugzak, want dan komt daar plek vrij. */
const zonderJoker = (s: Speler): Speler => (s.spullen.includes('hint') ? zonderSpul(s, 'hint') : { ...s, jokers: s.jokers - 1 });

/** Vakken waar een valstrik mag liggen: gewone vakken waar er nog geen ligt. */
export function valstrikKandidaten(t: Pick<Toestand, 'bordId' | 'valstrikken'>): number[] {
  return BORDEN[t.bordId].vakken
    .map((v, i) => ({ v, i }))
    .filter(({ v, i }) => !GEEN_GEWOON_VAK.includes(v.soort) && !t.valstrikken.some((x) => x.vak === i))
    .map(({ i }) => i);
}

/** Waar de tourbus heen rijdt: het vak vóór de gouden plaat (bij twee routes het dichtstbijzijnde). */
export function vakVoorPlaat(t: Beeld): number {
  const hier = t.spelers[t.aanBeurt].vak;
  const voor = BORDEN[t.bordId].vakken.flatMap((v, i) => (v.volgende.includes(t.plaatVak) ? [i] : []));
  // Liever niet het vak vóór een betaalde vlucht: dan zou je de plaat alsnog voorbij kunnen lopen.
  const { vakken, tol } = BORDEN[t.bordId];
  const gratis = voor.filter((i) => vakken[i].volgende.length === 1 || !tol[t.plaatVak]);
  return (gratis.length ? gratis : voor).sort((a, b) => afstand(t.bordId, hier, a) - afstand(t.bordId, hier, b))[0];
}

/** Waarom de speler aan de beurt dit spul nu niet kan gebruiken; null = het kan. */
export function waaromNiet(t: Beeld, spul: SpulId): string | null {
  const ik = t.spelers[t.aanBeurt];
  switch (spul) {
    case 'hint':
      return 'Inzetten kan zodra er een nummer speelt.';
    case 'dubbel':
      return t.dubbel ? 'Je gooit al met twee dobbelstenen.' : null;
    case 'tourbus':
      return vakVoorPlaat(t) === ik.vak ? 'Je staat al vlak voor de gouden plaat.' : null;
    case 'roof':
      return t.spelers.some((s) => s.id !== ik.id && s.platen > 0) ? null : 'Niemand anders heeft een gouden plaat.';
    case 'valstrik':
      return valstrikKandidaten(t).length ? null : 'Er is geen vrij vak meer.';
  }
}

/** De prijs van een spul op het vak waar de speler aan de beurt staat (in Londen met korting). */
export function spulPrijs(t: Beeld, spul: SpulId): number {
  const korting = BORDEN[t.bordId].vakken[t.spelers[t.aanBeurt].vak].korting ?? 0;
  return (zoekSpul(spul)?.prijs ?? 0) - korting;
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

/** Een nummer goed geraden: de kaart in je tijdlijn en de munten erbij. */
const goedGeraden = (s: Speler, k: KaartInfo): Speler => ({ ...munten(MUZIEK_GOED)(s), tijdlijn: voegToe(s.tijdlijn, k) });

function metSpeler(t: Toestand, wijzig: (s: Speler) => Speler, id = t.spelers[t.aanBeurt].id): Toestand {
  return { ...t, spelers: t.spelers.map((s) => (s.id === id ? wijzig(s) : s)) };
}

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
  if (n.winkel && bord.vakken[naar].soort === 'winkel') {
    const ik = n.spelers[n.aanBeurt];
    const reden = ik.spullen.length >= MAX_SPULLEN ? 'vol' : ik.munten < GOEDKOOPSTE - (bord.vakken[naar].korting ?? 0) ? 'munten' : null;
    if (!reden) return { ...n, fase: { soort: 'winkel', rest } };
    n = { ...n, beurt: [...n.beurt, { soort: 'winkelVoorbij', reden }] };
  }
  const plek = bord.vakken[naar].plek;
  if (plek === 'jukebox') return { ...n, fase: { soort: 'jukebox', rest } };
  if (plek === 'danstent' && n.minigames) return { ...n, fase: { soort: 'danstent', rest } };
  if (plek === 'biljart' && n.duelTegen === null) return { ...n, fase: { soort: 'biljart', rest } };
  return loop(n, rest);
}

/** Loopt verder tot de stappen op zijn of er iets te kiezen is. */
function loop(t: Toestand, rest: number): Toestand {
  const bord = BORDEN[t.bordId];
  if (rest <= 0) return land(t);
  const opties = bord.vakken[t.spelers[t.aanBeurt].vak].volgende;
  if (opties.length > 1) {
    // Een betaalde route staat er alleen bij als je hem kunt betalen.
    const heeft = t.spelers[t.aanBeurt].munten;
    const teDuur = opties.find((n) => (bord.tol[n] ?? 0) > heeft);
    if (teDuur === undefined) return { ...t, fase: { soort: 'route', rest, opties } };
    const verder = opties.find((n) => n !== teDuur)!;
    return stap({ ...t, beurt: [...t.beurt, { soort: 'routeTeDuur', naar: teDuur, prijs: bord.tol[teDuur] }] }, verder, rest - 1);
  }
  return stap(t, opties[0], rest - 1);
}

const geland = (t: Toestand, uitkomst: Uitkomst): Toestand => ({
  ...t,
  fase: { soort: 'geland', vak: t.spelers[t.aanBeurt].vak, uitkomst },
});

/** Ligt hier een valstrik van een ander, dan betaal je eerst (hooguit wat je hebt). */
function inValstrik(t: Toestand): Toestand {
  const ik = t.spelers[t.aanBeurt];
  const val = t.valstrikken.find((v) => v.vak === ik.vak && v.van !== ik.id);
  if (!val) return t;
  const bedrag = Math.min(VALSTRIK, ik.munten);
  const n = metSpeler(metSpeler(t, munten(-bedrag)), munten(bedrag), val.van);
  return { ...n, beurt: [...n.beurt, { soort: 'valstrik', van: val.van, bedrag }] };
}

function land(aangekomen: Toestand): Toestand {
  const t = inValstrik(aangekomen);
  const speler = t.spelers[t.aanBeurt];
  const vak = BORDEN[t.bordId].vakken[speler.vak];
  const dubbel = isFinale(t);
  switch (vak.soort) {
    case 'plus': {
      const bedrag = MUNTVAK * (dubbel ? 2 : 1);
      return geland(metSpeler(t, munten(bedrag)), { soort: 'munten', bedrag, ...(dubbel && { dubbel }) });
    }
    case 'min': {
      const kwijt = Math.min(PECHVAK * (dubbel ? 2 : 1), speler.munten);
      return geland(metSpeler(t, munten(-kwijt)), { soort: 'munten', bedrag: -kwijt, ...(dubbel && { dubbel }) });
    }
    case 'val': {
      const kwijt = Math.min(VALVAK, speler.munten);
      return geland(metSpeler(t, munten(-kwijt)), { soort: 'valvak', bedrag: kwijt });
    }
    case 'vlucht':
      return geland(t, { soort: 'vliegveld' });
    case 'joker':
      return geland(metSpeler(t, (s) => ({ ...s, jokers: s.jokers + 1 })), { soort: 'joker' });
    case 'start':
      return geland(t, { soort: 'start' });
    case 'muziek': {
      const ref = referentie(speler.tijdlijn);
      const soort = BORDEN[t.bordId].muziekvraag;
      const vraag: Vraag = soort === 'voorNa' ? (ref ? { soort, ref } : { soort: 'tijdlijn' }) : { soort };
      return { ...t, fase: { soort: 'muziek', vraag, hints: [], kaart: null, startMs: 0 } };
    }
    case 'duel':
      return { ...t, fase: { soort: 'duel', tegen: '', gokken: {}, hints: [], kaart: null, startMs: 0 } };
    case 'mikester':
      return { ...t, fase: { soort: 'mikester' } };
    case 'event':
      return { ...t, fase: { soort: 'verrassing' } };
    case 'plek':
      if (vak.plek === 'bar') return geland(metSpeler(t, munten(BAR)), { soort: 'munten', bedrag: BAR, plek: 'bar' });
      if (vak.plek === 'karaoke') return { ...t, fase: { soort: 'karaoke', hints: [], kaart: null, startMs: 0 } };
      if (vak.plek === 'camping') return geland(metSpeler(t, (s) => ({ ...s, slaapt: true })), { soort: 'camping' });
      if (vak.plek === 'foodtrucks' && speler.spullen.length < MAX_SPULLEN) return { ...t, fase: { soort: 'foodtrucks' } };
      if (vak.plek === 'theater' && t.minigames) return { ...t, fase: minigameFase(null, true) };
      return geland(t, { soort: 'niets', plek: vak.plek });
    case 'winkel':
      return geland(t, t.winkel ? { soort: 'winkel' } : { soort: 'later', vakSoort: 'winkel' });
  }
}

/** Meeste gouden platen; bij gelijkspel de meeste munten. Daarna gedeeld. */
export function bepaalWinnaars(spelers: Speler[]): string[] {
  const beste = Math.max(...spelers.map((s) => s.platen));
  const kandidaten = spelers.filter((s) => s.platen === beste);
  const meesteMunten = Math.max(...kandidaten.map((s) => s.munten));
  return kandidaten.filter((s) => s.munten === meesteMunten).map((s) => s.id);
}

/** Kleinste aantal stappen van vak `van` naar vak `naar`; met `munten` alleen over routes die je kunt betalen. */
export function afstand(bordId: BordId, van: number, naar: number, munten = Infinity): number {
  const { vakken, tol } = BORDEN[bordId];
  const gezien = new Map([[van, 0]]);
  const rij = [van];
  while (rij.length) {
    const vak = rij.shift()!;
    if (vak === naar) return gezien.get(vak)!;
    const splitsing = vakken[vak].volgende.length > 1;
    for (const n of vakken[vak].volgende)
      if (!gezien.has(n) && !(splitsing && (tol[n] ?? 0) > munten)) {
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
          s.id === ik.id ? munten(betalers.length)(s) : betalers.includes(s.id) ? { ...s, munten: s.munten - 1 } : s,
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
      if (f.soort !== 'gooien') return t;
      const stenen = a.stenen ?? [a.worp];
      if (stenen.length !== (t.dubbel ? 2 : 1)) return t;
      if (!stenen.every((x) => Number.isInteger(x) && x >= 1 && x <= 6)) return t;
      if (stenen.reduce((som, x) => som + x, 0) !== a.worp) return t;
      return loop({ ...t, worp: a.worp, stenen, dubbel: false, beurt: [] }, a.worp);
    }
    case 'gebruik': {
      if (f.soort !== 'gooien' || !ik.spullen.includes(a.spul) || waaromNiet(t, a.spul) !== null) return t;
      const n = metSpeler(t, (s) => zonderSpul(s, a.spul));
      switch (a.spul) {
        case 'dubbel':
          return { ...n, dubbel: true };
        case 'tourbus':
          return metSpeler(n, (s) => ({ ...s, vak: vakVoorPlaat(t) }));
        case 'valstrik':
          if (a.vak === undefined || !valstrikKandidaten(t).includes(a.vak)) return t;
          return { ...n, valstrikken: [...n.valstrikken, { vak: a.vak, van: ik.id }] };
        case 'roof': {
          const van = t.spelers.find((s) => s.id === a.van);
          if (!van || van.id === ik.id || van.platen < 1) return t;
          const m = metSpeler(n, (s) => ({ ...s, platen: s.platen + 1 }));
          return metSpeler(m, (s) => ({ ...s, platen: s.platen - 1 }), van.id);
        }
        default:
          return t;
      }
    }
    case 'winkelKoop': {
      const spul = zoekSpul(a.spul);
      if (f.soort !== 'winkel' || !spul || ik.munten < spulPrijs(t, spul.id) || ik.spullen.length >= MAX_SPULLEN) return t;
      const n = metSpeler(t, (s) => ({ ...s, munten: s.munten - spulPrijs(t, spul.id), spullen: [...s.spullen, spul.id] }));
      return { ...n, beurt: [...n.beurt, { soort: 'gekocht', spul: spul.id }] };
    }
    case 'winkelUit': {
      if (f.soort !== 'winkel') return t;
      return loop(t, f.rest);
    }
    case 'route': {
      if (f.soort !== 'route' || !f.opties.includes(a.naar)) return t;
      const bedrag = bord.tol[a.naar] ?? 0;
      if (ik.munten < bedrag) return t;
      if (!bedrag) return stap(t, a.naar, f.rest - 1);
      const n = metSpeler(t, munten(-bedrag));
      return stap({ ...n, beurt: [...n.beurt, { soort: 'tol', naar: a.naar, bedrag }] }, a.naar, f.rest - 1);
    }
    case 'kiesMinigame': {
      if (f.soort !== 'danstent' || (a.id !== null && !zoekMinigame(a.id))) return t;
      return loop({ ...t, gekozenMinigame: a.id, beurt: [...t.beurt, { soort: 'minigameKeuze', id: a.id }] }, f.rest);
    }
    case 'gratis': {
      if (f.soort !== 'foodtrucks' || !GRATIS_SPULLEN.includes(a.spul)) return t;
      return geland(metSpeler(t, (s) => ({ ...s, spullen: [...s.spullen, a.spul] })), { soort: 'gratis', spul: a.spul });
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
      return {
        ...t,
        fase: { ...f, hints: [], kaart: a.kaart, startMs: a.startMs },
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
      if (f.soort === 'muziek' || f.soort === 'karaoke') {
        if (!f.kaart || aantalJokers(ik) < 1 || f.hints.includes(a.hint)) return t;
        return { ...metSpeler(t, zonderJoker), fase: { ...f, hints: [...f.hints, a.hint] } };
      }
      if (f.soort !== 'duel' && f.soort !== 'minigame') return t;
      // Duel en minigame: iedereen die nog moet antwoorden, mag zijn eigen joker inzetten.
      const wie = t.spelers.find((s) => s.id === a.speler);
      const nr = a.nr ?? 0;
      if (!wie || aantalJokers(wie) < 1) return t;
      if (f.hints.some((h) => h.speler === wie.id && h.hint === a.hint && h.nr === nr)) return t;
      const kan =
        f.soort === 'duel'
          ? f.kaart !== null && nr === 0 && duellisten(t).includes(wie.id) && !(wie.id in f.gokken)
          : f.antwoorden === null && f.kaarten[nr] !== undefined;
      if (!kan) return t;
      return { ...metSpeler(t, zonderJoker, wie.id), fase: { ...f, hints: [...f.hints, { speler: wie.id, hint: a.hint, nr }] } };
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
      // Op de Wereldtournee hangt het ook van de artiest af: munten en kaart volgen bij "titel".
      const n = goed && f.vraag.soort !== 'artiest' ? metSpeler(t, (s) => goedGeraden(s, kaart)) : t;
      return { ...n, fase: { soort: 'muziekUitslag', kaart, vraag: f.vraag, hints: f.hints, goed, plek: a.plek } };
    }
    case 'onthul': {
      if (f.soort !== 'karaoke' || !f.kaart) return t;
      return { ...t, fase: { soort: 'karaokeUitslag', kaart: f.kaart, hints: f.hints } };
    }
    case 'titel': {
      if (f.soort === 'muziekUitslag') {
        const extra = a.ja ? MUZIEK_TITEL : 0;
        const metArtiest = f.vraag.soort === 'artiest';
        const goed = f.goed && (!metArtiest || a.ja || a.artiest === true);
        const n = metArtiest && goed ? metSpeler(t, (s) => goedGeraden(s, f.kaart)) : t;
        return geland(metSpeler(n, munten(extra)), {
          soort: 'muziek',
          kaart: f.kaart,
          goed,
          titel: a.ja,
          bedrag: (goed ? MUZIEK_GOED : 0) + extra,
          ...(f.goed && !goed && { artiestFout: true }),
        });
      }
      if (f.soort === 'karaokeUitslag') {
        const bedrag = a.ja ? bord.karaoke : 0;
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
      const n: Toestand = { ...t, nieuws: [] };
      if (f.soort === 'bonus') return naarEinde(n);
      if (f.soort === 'minigame') {
        if (f.munten === null) return t;
        return f.extra ? beurtVan(n, t.aanBeurt + 1, a.plaatNaar) : volgendeRonde(n, a.plaatNaar);
      }
      if (f.soort !== 'geland') return t;
      // Uitgedaagd bij het Biljart: eerst het duel.
      if (t.duelTegen) return { ...n, duelTegen: null, fase: { soort: 'duel', tegen: t.duelTegen, gokken: {}, hints: [], kaart: null, startMs: 0 } };
      return beurtVan(n, t.aanBeurt + 1, a.plaatNaar);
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
      return { ...t, fase: { ...f, kaarten: a.kaarten, startMs: a.startMs, hints: [] }, gespeeld: [...t.gespeeld, ...sleutels] };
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
      return { ...metUitslag(t, uit), fase: { ...f, antwoorden, munten: uit } };
    }
    case 'mgWinnaar': {
      if (f.soort !== 'minigame' || f.id !== 'snelste' || f.antwoorden === null || f.munten !== null) return t;
      if (a.speler !== null && !t.spelers.some((s) => s.id === a.speler)) return t;
      const uit = a.speler ? { [a.speler]: SNELSTE } : {};
      return { ...metUitslag(t, uit), fase: { ...f, munten: uit } };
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
    case 'gebruik':
      return `${zoekSpul(a.spul)?.naam ?? 'spul'} gebruiken`;
    case 'winkelKoop':
      return `${zoekSpul(a.spul)?.naam ?? 'spul'} kopen`;
    case 'winkelUit':
      return 'Platenzaak uit';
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
    case 'kiesMinigame':
      return 'minigame kiezen';
    case 'gratis':
      return 'gratis spul';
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
