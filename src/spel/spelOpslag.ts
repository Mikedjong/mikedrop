// Instellingen, spelregels en de laatst gebruikte spelersnamen, bewaard op het
// toestel. Het lopende spel zelf staat in IndexedDB (zie data/opslag.ts).
import type { Tempo } from '../tournee/tempo';
import { STANDAARD_SPELINSTELLINGEN, TEAMKLEUREN, type Modus, type SpelInstellingen, type TeamKleur } from './motor';

export type Instellingen = {
  willekeurigStart: boolean;
  /** De spoilertip is al een keer getoond. */
  spoilertipGezien: boolean;
  /** Hints die uit staan (ids). Nieuwe hints staan dus vanzelf aan. */
  hintsUit: string[];
  /** Extra opties per hint, bijv. { puntjesTitel: { eersteLetter: true } }. */
  hintOpties: Record<string, Record<string, boolean>>;
  /** Geluidseffecten (door de app zelf gemaakt). */
  geluidAan: boolean;
  /** 0 tot 1. */
  geluidVolume: number;
  /** Speelscherm als tafel (stapel in het midden, spelers eromheen) in plaats van als lijst. */
  tafel: boolean;
  /** Hoe snel de worp en de pion gaan in Tournee. */
  tempo: Tempo;
};

const INSTELLINGEN = 'mikester.instellingen';
const SPELERS = 'mikester.spelers';
const SPELREGELS = 'mikester.spelregels';
const TEAMS = 'mikester.teams';
/** Bij teamspel kunnen er meer mensen meedoen dan bij individueel spel. */
export const MAX_NAMEN = 16;

const STANDAARD: Instellingen = {
  willekeurigStart: true,
  spoilertipGezien: false,
  hintsUit: [],
  hintOpties: {},
  geluidAan: true,
  geluidVolume: 0.7,
  tafel: true,
  tempo: 'rustig',
};

function lees<T>(sleutel: string): T | null {
  try {
    const tekst = localStorage.getItem(sleutel);
    return tekst ? (JSON.parse(tekst) as T) : null;
  } catch {
    return null;
  }
}

export function leesInstellingen(): Instellingen {
  return { ...STANDAARD, ...lees<Partial<Instellingen>>(INSTELLINGEN) };
}

export function wijzigInstellingen(wijziging: Partial<Instellingen>): Instellingen {
  const nieuw = { ...leesInstellingen(), ...wijziging };
  localStorage.setItem(INSTELLINGEN, JSON.stringify(nieuw));
  return nieuw;
}

/** Namen van het vorige spel, zodat je ze niet elke keer opnieuw hoeft te typen. */
export function leesSpelersnamen(): string[] {
  const namen = lees<unknown>(SPELERS);
  return Array.isArray(namen) ? namen.filter((n): n is string => typeof n === 'string').slice(0, MAX_NAMEN) : [];
}

export function bewaarSpelersnamen(namen: string[]): void {
  localStorage.setItem(SPELERS, JSON.stringify(namen.slice(0, MAX_NAMEN)));
}

/** De spelregels van het vorige spel (doelen, open ronde, stelen …). */
export function leesSpelregels(): SpelInstellingen {
  return { ...STANDAARD_SPELINSTELLINGEN, ...lees<Partial<SpelInstellingen>>(SPELREGELS) };
}

export function bewaarSpelregels(regels: SpelInstellingen): void {
  localStorage.setItem(SPELREGELS, JSON.stringify(regels));
}

/** Modus en teamindeling van het vorige spel. */
export type TeamVoorkeur = {
  modus: Modus;
  teams: { naam: string; kleur: TeamKleur }[];
  /** Spelersnaam → index in `teams`. */
  indeling: Record<string, number>;
};

export function leesTeamVoorkeur(): TeamVoorkeur | null {
  const v = lees<Partial<TeamVoorkeur>>(TEAMS);
  if (!v || !Array.isArray(v.teams)) return null;
  const teams = v.teams
    .filter((t) => t && typeof t.naam === 'string' && TEAMKLEUREN.includes(t.kleur))
    .slice(0, TEAMKLEUREN.length);
  return {
    modus: v.modus === 'teams' ? 'teams' : 'individueel',
    teams,
    indeling: v.indeling && typeof v.indeling === 'object' ? v.indeling : {},
  };
}

export function bewaarTeamVoorkeur(v: TeamVoorkeur): void {
  localStorage.setItem(TEAMS, JSON.stringify(v));
}

/** Het spel van fase 3 (zonder spelers) bestaat niet meer. */
export function ruimOudSpelOp(): void {
  localStorage.removeItem('mikester.spel');
}
