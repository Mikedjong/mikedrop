// Tournee online: wat de host naar de telefoons en het tafelscherm stuurt, en wat
// gasten terug mogen vragen. Alles is puur (geen netwerk), dus te testen.
//
// Belangrijkste regel (zoals in protocol.ts): vóór het onthullen gaan titel,
// artiest, jaar en de kaartsleutel NIET mee. Niet verbergen, echt niet versturen.
import { leesTempo, type Tempo } from '../tournee/tempo';
import { leesOpening, wachtOpStart, type Opening } from '../tournee/opening';
import { zoekHint } from '../spel/hints';
import type { BonusUitslag } from '../tournee/bonus';
import { BORDEN, type BordId } from '../tournee/borden';
import type { MinigameId } from '../tournee/minigames';
import { aantalJokers, isFinale, type KaartInfo, type SpelerHint, type Toestand, type Valstrik } from '../tournee/motor';
import type { SpulId } from '../tournee/spullen';
import type { VerrassingId } from '../tournee/verrassingen';
import { MAX_NAAM, type Koppeling, type PubliekeHint, type PubliekeKaart } from './protocol';

/** Een ander nummer dan het gewone spel, zodat oude apps het niet verkeerd lezen. */
export const TOUR_SCHEMA = 2;

export type TourSpeler = {
  id: string;
  naam: string;
  vak: number;
  munten: number;
  platen: number;
  jokers: number;
  spullen: SpulId[];
  tijdlijn: PubliekeKaart[];
};

export type TourVraag = { soort: 'voorNa'; ref: PubliekeKaart } | { soort: 'tijdlijn' } | { soort: 'artiest' };

export type TourHint = { speler: string; nr: number; hint: PubliekeHint };

export type TourFase =
  | { soort: 'gooien' }
  | { soort: 'route'; rest: number; opties: number[] }
  | { soort: 'plaat' }
  | { soort: 'winkel'; rest: number }
  | { soort: 'jukebox'; decennia: number[] }
  | { soort: 'biljart' }
  | { soort: 'muziek'; getrokken: boolean; vraag: TourVraag; hints: PubliekeHint[] }
  | { soort: 'muziekUitslag'; goed: boolean; kaart: PubliekeKaart }
  | { soort: 'karaoke'; getrokken: boolean; hints: PubliekeHint[] }
  | { soort: 'karaokeUitslag'; kaart: PubliekeKaart }
  | { soort: 'duel'; tegen: string; getrokken: boolean; gegokt: string[]; hints: TourHint[] }
  | { soort: 'mikester' }
  | { soort: 'verrassing' }
  | { soort: 'danstent'; minigames: MinigameId[] }
  | { soort: 'foodtrucks' }
  | { soort: 'geland'; kaart: PubliekeKaart | null; goed: boolean | null; verrassing: VerrassingId | null }
  | {
      soort: 'minigame';
      id: MinigameId | null;
      extra: boolean;
      /** Theater: waaruit de speler kan kiezen. */
      keuzes: MinigameId[];
      /** De nummers zijn getrokken (en spelen). */
      gestart: boolean;
      /** Welk fragment er speelt (sprint). */
      fragment: number;
      /** Wie al geantwoord heeft (zonder wat). */
      geantwoord: string[];
      /** Snelste vinger: wie als eerste drukte. */
      gebuzzd: string | null;
      hints: TourHint[];
      /**
       * Pas na het onthullen. `klaar` = de munten zijn uitgedeeld (bij Snelste vinger
       * pas na het kiezen van de winnaar). Zonder kaarten is de minigame overgeslagen.
       */
      onthuld: { kaarten: PubliekeKaart[]; antwoorden: Record<string, number>; munten: Record<string, number>; klaar: boolean } | null;
    }
  | { soort: 'bonus'; bonussen: BonusUitslag[] }
  | { soort: 'einde' };

export type TourStaat = {
  schema: number;
  spel: 'tournee';
  bordId: BordId;
  ronde: number;
  rondes: number;
  aanBeurt: number;
  plaatVak: number;
  finale: boolean;
  winkel: boolean;
  dubbel: boolean;
  spelers: TourSpeler[];
  valstrikken: Valstrik[];
  /** Verzoeken van gasten horen bij één beurt. */
  beurtNr: number;
  fase: TourFase;
  /** De vakken die deze beurt gelopen zijn, voor de animatie. */
  pad: number[];
  worp: number | null;
  stenen: number[];
  /** Hoeveel dobbelstenen er nu rollen bij de host (0 = geen). */
  rolt: number;
  tempo: Tempo;
  /** Wat er gebeurde, in gewone zinnen (zonder spoilers). */
  tekst: string;
  nieuws: string[];
  /** Tekst op de knop voor de volgende beurt (of leeg). */
  volgende: string;
  speelt: boolean;
  /** De host laat de pion lopen of het rad draaien: even wachten. */
  bezig: boolean;
  /** De opening van een minigame die nu loopt (zonder iets over het nummer). */
  opening: Opening | null;
  winnaars: string[];
  hintKeuze: { id: string; naam: string; beschrijving: string }[];
  koppelingen: Record<string, Koppeling>;
  afgehandeld: Record<string, string>;
};

/** Verandert als er iemand anders aan de beurt is (of de minigame begint). */
export const tourBeurt = (t: Pick<Toestand, 'ronde' | 'aanBeurt' | 'fase'>) =>
  t.ronde * 100 + t.aanBeurt * 2 + (t.fase.soort === 'minigame' ? 1 : 0);

const kaartje = (k: KaartInfo): PubliekeKaart => ({ jaar: k.jaar, titel: k.titel, artiest: k.artiest });

export type TourExtra = {
  koppelingen: Record<string, Koppeling>;
  afgehandeld: Record<string, string>;
  hintOpties: Record<string, Record<string, boolean>>;
  hintsUit: string[];
  hintKeuze: TourStaat['hintKeuze'];
  tekst: string;
  nieuws: string[];
  volgende: string;
  speelt: boolean;
  bezig: boolean;
  opening: Opening | null;
  rolt: number;
  tempo: Tempo;
  /** Decennia die nog in de stapel zitten (Jukebox). */
  decennia: number[];
  /** Minigames waarvoor er genoeg nummers zijn. */
  keuzes: MinigameId[];
  fragment: number;
  geantwoord: string[];
  gebuzzd: string | null;
};

function hintVoor(extra: TourExtra, id: string, kaart: KaartInfo | null | undefined): PubliekeHint[] {
  const h = zoekHint(id);
  return h && kaart ? [{ naam: h.naam, ...h.toon(kaart, extra.hintOpties[id] ?? {}) }] : [];
}

function spelerHints(extra: TourExtra, hints: SpelerHint[], kaarten: (KaartInfo | null)[]): TourHint[] {
  return hints.flatMap((h) => hintVoor(extra, h.hint, kaarten[h.nr]).map((hint) => ({ speler: h.speler, nr: h.nr, hint })));
}

function publiekeFase(t: Toestand, extra: TourExtra): TourFase {
  const f = t.fase;
  switch (f.soort) {
    case 'gooien':
      return { soort: 'gooien' };
    case 'route':
      return { soort: 'route', rest: f.rest, opties: f.opties };
    case 'plaat':
    case 'biljart':
    case 'mikester':
    case 'verrassing':
    case 'foodtrucks':
      return { soort: f.soort };
    case 'winkel':
      return { soort: 'winkel', rest: f.rest };
    case 'jukebox':
      return { soort: 'jukebox', decennia: extra.decennia };
    case 'danstent':
      return { soort: 'danstent', minigames: extra.keuzes };
    case 'muziek':
      return {
        soort: 'muziek',
        getrokken: !!f.kaart,
        // De kaart om mee te vergelijken komt uit je eigen tijdlijn en is al bekend.
        vraag: f.vraag.soort === 'voorNa' ? { soort: 'voorNa', ref: kaartje(f.vraag.ref) } : { soort: f.vraag.soort },
        hints: f.hints.flatMap((id) => hintVoor(extra, id, f.kaart)),
      };
    case 'muziekUitslag':
      return { soort: 'muziekUitslag', goed: f.goed, kaart: kaartje(f.kaart) };
    case 'karaoke':
      return { soort: 'karaoke', getrokken: !!f.kaart, hints: f.hints.flatMap((id) => hintVoor(extra, id, f.kaart)) };
    case 'karaokeUitslag':
      return { soort: 'karaokeUitslag', kaart: kaartje(f.kaart) };
    case 'duel':
      // Wel wie er geraden heeft, niet welk jaartal (de ander moet nog).
      return { soort: 'duel', tegen: f.tegen, getrokken: !!f.kaart, gegokt: Object.keys(f.gokken), hints: spelerHints(extra, f.hints, [f.kaart]) };
    case 'geland': {
      const u = f.uitkomst;
      return {
        soort: 'geland',
        kaart: 'kaart' in u ? kaartje(u.kaart) : null,
        goed: u.soort === 'muziek' ? u.goed : null,
        verrassing: u.soort === 'verrassing' ? u.id : null,
      };
    }
    case 'minigame': {
      const onthuld = f.antwoorden !== null;
      return {
        soort: 'minigame',
        id: f.id,
        extra: f.extra,
        keuzes: f.extra && !f.id ? extra.keuzes : [],
        gestart: f.kaarten.length > 0,
        fragment: extra.fragment,
        geantwoord: extra.geantwoord,
        gebuzzd: extra.gebuzzd,
        hints: onthuld ? [] : spelerHints(extra, f.hints, f.kaarten),
        onthuld: onthuld
          ? { kaarten: f.kaarten.map(kaartje), antwoorden: f.antwoorden!, munten: f.munten ?? {}, klaar: f.munten !== null }
          : null,
      };
    }
    case 'bonus':
      return { soort: 'bonus', bonussen: f.bonussen };
    case 'einde':
      return { soort: 'einde' };
  }
}

/** De tour zoals gasten en het tafelscherm hem mogen zien. */
export function publiekeTour(t: Toestand, extra: TourExtra): TourStaat {
  return {
    schema: TOUR_SCHEMA,
    spel: 'tournee',
    bordId: t.bordId,
    ronde: t.ronde,
    rondes: t.rondes,
    aanBeurt: t.aanBeurt,
    plaatVak: t.plaatVak,
    finale: isFinale(t),
    winkel: t.winkel,
    dubbel: t.dubbel,
    spelers: t.spelers.map((s) => ({
      id: s.id,
      naam: s.naam,
      vak: s.vak,
      munten: s.munten,
      platen: s.platen,
      jokers: aantalJokers(s),
      spullen: s.spullen,
      tijdlijn: s.tijdlijn.map(kaartje),
    })),
    valstrikken: t.valstrikken,
    beurtNr: tourBeurt(t),
    fase: publiekeFase(t, extra),
    pad: t.beurt.flatMap((g) => (g.soort === 'stap' ? [g.vak] : [])),
    worp: t.worp,
    stenen: t.stenen,
    rolt: extra.rolt,
    tempo: extra.tempo,
    tekst: extra.tekst,
    nieuws: extra.nieuws,
    volgende: extra.volgende,
    speelt: extra.speelt,
    bezig: extra.bezig,
    opening: extra.opening,
    winnaars: t.winnaars,
    hintKeuze: extra.hintKeuze,
    koppelingen: extra.koppelingen,
    afgehandeld: extra.afgehandeld,
  };
}

// ---------- Lezen (bij de gast) ----------

/** Firebase laat lege lijsten en null weg, en kan lijsten als object teruggeven. */
function lijst<T>(x: unknown): T[] {
  if (Array.isArray(x)) return x.filter((v) => v !== null && v !== undefined) as T[];
  if (x && typeof x === 'object') return Object.values(x) as T[];
  return [];
}
const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
const getal = (x: unknown, anders = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : anders);
const tekst = (x: unknown) => (typeof x === 'string' ? x : '');
const getallen = (x: unknown) => obj(x) as Record<string, number>;

const hintLijst = (x: unknown) => lijst<PubliekeHint>(x).map((h) => ({ ...h, woorden: lijst<string>(h.woorden) }));
const spelerHintLijst = (x: unknown) =>
  lijst<TourHint>(x).map((h) => ({ ...h, hint: { ...h.hint, woorden: lijst<string>(h.hint?.woorden) } }));

function leesFase(x: unknown): TourFase | null {
  const f = obj(x);
  switch (f.soort) {
    case 'route':
      return { soort: 'route', rest: getal(f.rest), opties: lijst<number>(f.opties) };
    case 'jukebox':
      return { soort: 'jukebox', decennia: lijst<number>(f.decennia) };
    case 'danstent':
      return { soort: 'danstent', minigames: lijst<MinigameId>(f.minigames) };
    case 'muziek':
      return { soort: 'muziek', getrokken: f.getrokken === true, vraag: obj(f.vraag) as TourVraag, hints: hintLijst(f.hints) };
    case 'karaoke':
      return { soort: 'karaoke', getrokken: f.getrokken === true, hints: hintLijst(f.hints) };
    case 'duel':
      return { soort: 'duel', tegen: tekst(f.tegen), getrokken: f.getrokken === true, gegokt: lijst<string>(f.gegokt), hints: spelerHintLijst(f.hints) };
    case 'geland':
      return {
        soort: 'geland',
        kaart: f.kaart ? (obj(f.kaart) as PubliekeKaart) : null,
        goed: typeof f.goed === 'boolean' ? f.goed : null,
        verrassing: (f.verrassing as VerrassingId | undefined) ?? null,
      };
    case 'minigame': {
      const o = f.onthuld ? obj(f.onthuld) : null;
      return {
        soort: 'minigame',
        id: (f.id as MinigameId | undefined) ?? null,
        extra: f.extra === true,
        keuzes: lijst<MinigameId>(f.keuzes),
        gestart: f.gestart === true,
        fragment: getal(f.fragment),
        geantwoord: lijst<string>(f.geantwoord),
        gebuzzd: tekst(f.gebuzzd) || null,
        hints: spelerHintLijst(f.hints),
        // Firebase laat lege objecten weg; `klaar` blijft altijd staan.
        onthuld: o
          ? { kaarten: lijst<PubliekeKaart>(o.kaarten), antwoorden: getallen(o.antwoorden), munten: getallen(o.munten), klaar: o.klaar === true }
          : null,
      };
    }
    case 'bonus':
      return { soort: 'bonus', bonussen: lijst<BonusUitslag>(f.bonussen).map((b) => ({ ...b, winnaars: lijst<string>(b.winnaars) })) };
    case 'winkel':
      return { soort: 'winkel', rest: getal(f.rest) };
    case 'muziekUitslag':
      return { soort: 'muziekUitslag', goed: f.goed === true, kaart: obj(f.kaart) as PubliekeKaart };
    case 'karaokeUitslag':
      return { soort: 'karaokeUitslag', kaart: obj(f.kaart) as PubliekeKaart };
    case 'gooien':
    case 'plaat':
    case 'biljart':
    case 'mikester':
    case 'verrassing':
    case 'foodtrucks':
    case 'einde':
      return { soort: f.soort };
    default:
      return null;
  }
}

/** Leest de tourstand uit de database. Null als het geen (bekende) tour is. */
export function leesTour(ruw: unknown): TourStaat | null {
  const s = obj(ruw);
  if (s.spel !== 'tournee' || s.schema !== TOUR_SCHEMA || !(String(s.bordId) in BORDEN)) return null;
  const fase = leesFase(s.fase);
  const spelers = lijst<TourSpeler>(s.spelers).map((p) => ({
    ...p,
    spullen: lijst<SpulId>(p.spullen),
    tijdlijn: lijst<PubliekeKaart>(p.tijdlijn),
  }));
  if (!fase || !spelers.length) return null;
  return {
    ...(s as unknown as TourStaat),
    fase,
    spelers,
    valstrikken: lijst<Valstrik>(s.valstrikken),
    pad: lijst<number>(s.pad),
    worp: typeof s.worp === 'number' ? s.worp : null,
    stenen: lijst<number>(s.stenen),
    rolt: getal(s.rolt),
    tempo: leesTempo(s.tempo),
    tekst: tekst(s.tekst),
    nieuws: lijst<string>(s.nieuws),
    volgende: tekst(s.volgende),
    speelt: s.speelt === true,
    bezig: s.bezig === true,
    opening: leesOpening(s.opening),
    finale: s.finale === true,
    winkel: s.winkel === true,
    dubbel: s.dubbel === true,
    winnaars: lijst<string>(s.winnaars),
    hintKeuze: lijst(s.hintKeuze),
    koppelingen: obj(s.koppelingen) as Record<string, Koppeling>,
    afgehandeld: obj(s.afgehandeld) as Record<string, string>,
  };
}

// ---------- Verzoeken (gast → host) ----------

export const TOUR_ACTIES = [
  'gooi',
  'route',
  'plaat',
  'koop',
  'winkelUit',
  'gebruik',
  'trek',
  'leg',
  'onthul',
  'titel',
  'joker',
  'decennium',
  'uitdagen',
  'gok',
  'steel',
  'verrassing',
  'kiesMinigame',
  'gratis',
  'volgende',
  'mgDraai',
  'mgKies',
  'mgStart',
  'openingStart',
  'mgAntwoord',
  'mgBuzz',
  'mgFragment',
  'muziek',
] as const;
export type TourActie = (typeof TOUR_ACTIES)[number];

export type TourVerzoek = {
  uid: string;
  id: string;
  beurt: number;
  actie: TourActie;
  keuze?: string;
  doel?: string;
  getal?: number;
  tijd: number;
};

export function leesTourVerzoeken(ruw: unknown): TourVerzoek[] {
  return Object.entries(obj(ruw)).flatMap(([uid, v]) => {
    const r = obj(v);
    const actie = TOUR_ACTIES.find((a) => a === r.actie);
    const id = tekst(r.id);
    if (r.soort !== 'tour' || !actie || !id || id.length > 24 || typeof r.beurt !== 'number') return [];
    const kort = (x: unknown) => (typeof x === 'string' && x.length <= MAX_NAAM * 2 ? x : undefined);
    return [
      {
        uid,
        id,
        beurt: r.beurt,
        actie,
        keuze: kort(r.keuze),
        doel: kort(r.doel),
        getal: typeof r.getal === 'number' && Number.isFinite(r.getal) ? Math.trunc(r.getal) : undefined,
        tijd: getal(r.tijd),
      },
    ];
  });
}

/** Wie meedoet aan het duel dat nu loopt. */
export const duelSpelers = (s: TourStaat) => (s.fase.soort === 'duel' && s.fase.tegen ? [s.spelers[s.aanBeurt]?.id, s.fase.tegen] : []);

/**
 * Mag deze speler dit nu doen? (Op de telefoon van de gast én bij de host.) Of de
 * keuze zelf klopt (vak, munten, spul) controleert de spelmotor bij de host.
 */
export function tourMag(s: TourStaat, spelerId: string, actie: TourActie): boolean {
  const speler = s.spelers.find((p) => p.id === spelerId);
  if (!speler) return false;
  // Tijdens een opening kan alleen de Start-knop: bij een duel voor de twee duellisten.
  if (actie === 'openingStart') {
    const o = s.opening;
    return !!o && o.moment === 'uitleg' && wachtOpStart(o.soort) && (o.soort !== 'duel' || duelSpelers(s).includes(spelerId));
  }
  if (s.bezig) return false;
  const f = s.fase;
  const mijn = s.spelers[s.aanBeurt]?.id === spelerId;

  if (f.soort === 'minigame') {
    const open = f.gestart && !f.onthuld;
    const antwoordt = f.id === 'dichtst' || f.id === 'sprint';
    switch (actie) {
      case 'mgDraai':
        return !f.id && !f.extra && !f.onthuld && !f.gestart;
      case 'mgKies':
        return !f.id && f.extra && mijn;
      case 'mgStart':
        return !!f.id && !f.gestart;
      case 'mgAntwoord':
        return open && antwoordt && !f.geantwoord.includes(spelerId);
      case 'mgBuzz':
        return open && f.id === 'snelste' && !f.gebuzzd;
      case 'mgFragment':
        return open && f.id === 'sprint';
      case 'muziek':
        return open;
      case 'joker':
        return open && speler.jokers > 0 && !f.geantwoord.includes(spelerId);
      case 'volgende':
        return !!f.onthuld?.klaar;
      default:
        return false;
    }
  }

  if (f.soort === 'duel' && f.tegen) {
    const doetMee = duelSpelers(s).includes(spelerId) && !f.gegokt.includes(spelerId);
    switch (actie) {
      case 'trek':
        return mijn && !f.getrokken;
      case 'gok':
        return f.getrokken && doetMee;
      case 'joker':
        return f.getrokken && doetMee && speler.jokers > 0;
      case 'muziek':
        return f.getrokken && mijn;
      default:
        return false;
    }
  }

  // Bonusplaten: iedereen mag door naar de winnaar.
  if (f.soort === 'bonus') return actie === 'volgende';
  if (!mijn) return false;

  switch (f.soort) {
    case 'gooien':
      return actie === 'gooi' || actie === 'gebruik';
    case 'route':
      return actie === 'route';
    case 'plaat':
      return actie === 'plaat';
    case 'winkel':
      return actie === 'koop' || actie === 'winkelUit';
    case 'jukebox':
      return actie === 'decennium';
    case 'biljart':
    case 'duel':
      return actie === 'uitdagen';
    case 'danstent':
      return actie === 'kiesMinigame';
    case 'foodtrucks':
      return actie === 'gratis';
    case 'mikester':
      return actie === 'steel';
    case 'verrassing':
      return actie === 'verrassing';
    case 'muziek':
      if (actie === 'trek') return !f.getrokken;
      if (actie === 'joker') return f.getrokken && speler.jokers > 0;
      return f.getrokken && (actie === 'leg' || actie === 'muziek');
    case 'karaoke':
      if (actie === 'trek') return !f.getrokken;
      if (actie === 'joker') return f.getrokken && speler.jokers > 0;
      return f.getrokken && (actie === 'onthul' || actie === 'muziek');
    case 'muziekUitslag':
    case 'karaokeUitslag':
      return actie === 'titel';
    case 'geland':
      return actie === 'volgende';
    default:
      return false;
  }
}

/** De verzoeken die de host nog moet behandelen, in volgorde van servertijd. */
export function tourOpen(
  s: TourStaat,
  verzoeken: TourVerzoek[],
  koppelingen: Record<string, Koppeling>,
  afgehandeld: Record<string, string>,
): (TourVerzoek & { spelerId: string })[] {
  return verzoeken
    .filter((v) => v.beurt === s.beurtNr && afgehandeld[v.uid] !== v.id && koppelingen[v.uid])
    .map((v) => ({ ...v, spelerId: koppelingen[v.uid].spelerId }))
    .sort((a, b) => a.tijd - b.tijd);
}
