// De spelmotor voor spelen zonder kaarten (met spelers en tijdlijnen).
//
// Alles hier is "puur": (toestand, actie) → nieuwe toestand, zonder schermen,
// Spotify of opslag. Het spel wordt bewaard als lijst van acties. Daardoor zijn
// "Ongedaan maken" (laatste stap weglaten en opnieuw afspelen) en herstellen
// na het per ongeluk sluiten van de app eenvoudig.
//
// Toeval (welke kaart, welk startpunt) zit ín de actie, zodat opnieuw afspelen
// altijd hetzelfde spel oplevert.
//
// Kaarten verdien je alleen met jaartallen, munten alleen met titel en artiest.

export type KaartInfo = {
  sleutel: string; // "setId:kaartId"
  jaar: number;
  titel: string; // schone titel
  artiest: string; // schone artiest
};

/** Een lid van een team (alleen bij teamspel). */
export type Lid = { id: string; naam: string };

/** Teamkleuren: de accentkleuren van Mike Drop. Elk heeft ook een eigen icoontje. */
export type TeamKleur = 'roze' | 'cyaan' | 'goud' | 'groen';
export const TEAMKLEUREN: TeamKleur[] = ['roze', 'cyaan', 'goud', 'groen'];

export type Modus = 'individueel' | 'teams';

/**
 * Een speler, of bij teamspel een team: tijdlijn, munten en jokers zijn dan gedeeld.
 * Alle spelregels werken op dit niveau.
 */
export type Speler = {
  id: string;
  naam: string;
  /** Altijd op jaartal gesorteerd. Bevat ook de startkaart. */
  tijdlijn: KaartInfo[];
  munten: number;
  jokers: number;
  /** Alleen bij teams: de leden, in de volgorde waarin ze aanvoerder zijn. */
  leden?: Lid[];
  /** Alleen bij teams: index in `leden` van wie de volgende (of huidige) beurt legt. */
  aanvoerder?: number;
  kleur?: TeamKleur;
};

export type SpelInstellingen = {
  doelKaarten: number;
  doelMunten: number;
  startJokers: number;
  /** Na een fout antwoord mogen de anderen artiest + titel raden. */
  openRonde: boolean;
  /** Exact jaar + artiest + titel in je eigen beurt = een joker. */
  mikeDrop: boolean;
  /** "Mikester!": met een munt een plek in de tijdlijn van een ander aanwijzen. */
  stelen: boolean;
  /** Meer dan één joker per beurt. */
  meerdereJokers: boolean;
};

export const STANDAARD_SPELINSTELLINGEN: SpelInstellingen = {
  doelKaarten: 10,
  doelMunten: 8,
  startJokers: 0,
  openRonde: true,
  mikeDrop: true,
  stelen: true,
  meerdereJokers: true,
};

export const MIN_SPELERS = 2;
export const MAX_SPELERS = 8;
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 4;
export const MAX_LEDEN = 8;

export type Fase = 'trekken' | 'luisteren' | 'onthuld' | 'afgelopen';

export type Steel = { spelerId: string; plek: number };

export type Uitslag = {
  goed: boolean;
  /** De gekozen plek (0 = vóór de eerste kaart). */
  plek: number;
  /** De eerste plek waar de kaart wel had gepast. */
  juistePlek: number;
  /** Mikester!-pogingen met hun uitkomst. Fout = munt kwijt. */
  stelers: (Steel & { goed: boolean })[];
  /** Wie de kaart kreeg: de speler aan de beurt, een steler of niemand. */
  kaartNaar: string | null;
};

/** Artiest + titel van de speler aan de beurt. */
export type Antwoord = 'goed' | 'fout' | 'mikedrop';

export type Winnaar = { spelerId: string; manier: 'kaarten' | 'munten' };

export type Toestand = {
  /** Ontbreekt bij spellen van vóór fase 4c: dan individueel. */
  modus?: Modus;
  instellingen: SpelInstellingen;
  setIds: string[];
  spelers: Speler[];
  /** Index in `spelers` van wie er aan de beurt is. */
  beurt: number;
  fase: Fase;
  /** De kaart die nu gespeeld wordt (null in fase "trekken"). */
  kaart: KaartInfo | null;
  startMs: number;
  /** Hints (ids) die deze beurt met een joker zijn gekozen. */
  hints: string[];
  /** Mikester!-pogingen van deze beurt (vóór het onthullen). */
  stelers: Steel[];
  /**
   * Nieuwe spelregel (december 2026): wie aan de beurt is, legt eerst de kaart neer
   * (actie "leg"); pas daarna mogen anderen stelen. Ontbreekt bij oudere spellen:
   * die spelen verder met de oude regel, zodat hun geschiedenis niet verandert.
   */
  eerstLeggen?: boolean;
  /** De plek waar de kaart deze beurt is neergelegd (alleen met eerstLeggen). */
  gelegd?: number | null;
  uitslag: Uitslag | null;
  antwoord: Antwoord | null;
  /** Open ronde van deze beurt, in volgorde. */
  openRonde: { spelerId: string; goed: boolean }[];
  /** Sleutels van alle kaarten die in dit spel al gebruikt zijn (ook startkaarten). */
  gespeeld: string[];
  /** Spelers die deze beurt een doel bereikten, in volgorde. */
  doelBereikt: string[];
  winnaar: Winnaar | null;
  /** Aantal gespeelde beurten. */
  beurten: number;
};

export type NieuweSpeler = {
  id: string;
  naam: string;
  startkaart: KaartInfo;
  /** Alleen bij teams. */
  leden?: Lid[];
  kleur?: TeamKleur;
};

export type Actie =
  | {
      type: 'start';
      setIds: string[];
      instellingen: Partial<SpelInstellingen>;
      /** Bij teams: de teams (met hun leden). */
      spelers: NieuweSpeler[];
      modus?: Modus;
      /** Eerst leggen, dan pas stelen (nieuwe spellen). */
      eerstLeggen?: boolean;
    }
  /** Trek een kaart. Ook tijdens "luisteren": dan vervangt hij een kaart die niet afspeelde. */
  | { type: 'trek'; kaart: KaartInfo; startMs: number }
  | { type: 'joker'; hintId: string }
  | { type: 'steel'; spelerId: string; plek: number }
  /** Wie aan de beurt is, legt de kaart neer (daarna mag er gestolen worden). */
  | { type: 'leg'; plek: number }
  | { type: 'onthul'; plek: number }
  | { type: 'antwoord'; uitkomst: Antwoord }
  | { type: 'openRonde'; spelerId: string; goed: boolean }
  | { type: 'volgende' }
  | { type: 'voegSpelerToe'; speler: NieuweSpeler }
  | { type: 'verwijderSpeler'; spelerId: string }
  | { type: 'voegLidToe'; teamId: string; lid: Lid }
  | { type: 'verwijderLid'; teamId: string; lidId: string };

/** Wie bij teamspel de kaart legt en het antwoord geeft. Null bij individueel spel. */
export function aanvoerderVan(s: Speler): Lid | null {
  if (!s.leden?.length) return null;
  return s.leden[(s.aanvoerder ?? 0) % s.leden.length];
}

/** Klopt het jaar op deze plek? Gelijk jaartal telt als goed. */
export function plekKlopt(tijdlijn: KaartInfo[], plek: number, jaar: number): boolean {
  if (plek < 0 || plek > tijdlijn.length) return false;
  const links = plek > 0 ? tijdlijn[plek - 1].jaar : -Infinity;
  const rechts = plek < tijdlijn.length ? tijdlijn[plek].jaar : Infinity;
  return links <= jaar && jaar <= rechts;
}

/** De eerste plek waar het jaar past. */
export function juistePlek(tijdlijn: KaartInfo[], jaar: number): number {
  const i = tijdlijn.findIndex((k) => k.jaar >= jaar);
  return i === -1 ? tijdlijn.length : i;
}

function voegIn(tijdlijn: KaartInfo[], plek: number, k: KaartInfo): KaartInfo[] {
  return [...tijdlijn.slice(0, plek), k, ...tijdlijn.slice(plek)];
}

function nieuweSpeler(s: NieuweSpeler, instellingen: SpelInstellingen): Speler {
  const speler: Speler = { id: s.id, naam: s.naam, tijdlijn: [s.startkaart], munten: 0, jokers: instellingen.startJokers };
  if (!s.leden) return speler;
  return { ...speler, leden: s.leden, aanvoerder: 0, kleur: s.kleur };
}

function geldigeTeams(teams: NieuweSpeler[]): boolean {
  if (teams.length < MIN_TEAMS || teams.length > MAX_TEAMS) return false;
  const ids = new Set<string>();
  for (const team of teams) {
    const leden = team.leden ?? [];
    if (!team.naam.trim() || leden.length < 1 || leden.length > MAX_LEDEN) return false;
    for (const l of leden) {
      if (!l.naam.trim() || ids.has(l.id)) return false;
      ids.add(l.id);
    }
  }
  return true;
}

function doelVan(s: Speler, inst: SpelInstellingen): Winnaar['manier'] | null {
  if (s.tijdlijn.length >= inst.doelKaarten) return 'kaarten';
  if (s.munten >= inst.doelMunten) return 'munten';
  return null;
}

function wijzigSpeler(t: Toestand, id: string, wijzig: (s: Speler) => Speler): Speler[] {
  return t.spelers.map((s) => (s.id === id ? wijzig(s) : s));
}

/**
 * Noteert wie (nieuw) een doel heeft bereikt. Haalt de speler aan de beurt een
 * doel, dan wint hij meteen, ook als een ander het in deze beurt eerder haalde.
 */
function controleerDoelen(t: Toestand): Toestand {
  const bereikt = [...t.doelBereikt];
  for (const s of t.spelers) {
    if (doelVan(s, t.instellingen) && !bereikt.includes(s.id)) bereikt.push(s.id);
  }
  const aanBeurt = t.spelers[t.beurt];
  const manier = aanBeurt && doelVan(aanBeurt, t.instellingen);
  if (manier) {
    return { ...t, doelBereikt: bereikt, fase: 'afgelopen', winnaar: { spelerId: aanBeurt.id, manier } };
  }
  return { ...t, doelBereikt: bereikt };
}

const LEGE_BEURT = {
  kaart: null,
  startMs: 0,
  hints: [] as string[],
  stelers: [] as Steel[],
  gelegd: null as number | null,
  uitslag: null,
  antwoord: null,
  openRonde: [] as { spelerId: string; goed: boolean }[],
  doelBereikt: [] as string[],
} satisfies Partial<Toestand>;

export function pasToe(t: Toestand | null, a: Actie): Toestand | null {
  if (a.type === 'start') {
    const teams = a.modus === 'teams';
    const namen = a.spelers.filter((s) => s.naam.trim());
    if (teams ? !geldigeTeams(a.spelers) : namen.length < MIN_SPELERS || namen.length > MAX_SPELERS) return t;
    // Oudere spellen (fase 4a) kennen nog niet alle instellingen.
    const instellingen = { ...STANDAARD_SPELINSTELLINGEN, ...a.instellingen };
    return {
      ...LEGE_BEURT,
      modus: teams ? 'teams' : 'individueel',
      instellingen,
      setIds: a.setIds,
      spelers: namen.map((s) => nieuweSpeler(s, instellingen)),
      beurt: 0,
      fase: 'trekken',
      gespeeld: namen.map((s) => s.startkaart.sleutel),
      winnaar: null,
      beurten: 0,
      ...(a.eerstLeggen ? { eerstLeggen: true } : {}),
    };
  }
  if (!t || t.fase === 'afgelopen') return t;
  const aanBeurt = t.spelers[t.beurt];

  switch (a.type) {
    case 'trek': {
      if (t.fase !== 'trekken' && t.fase !== 'luisteren') return t;
      return {
        ...t,
        // Een vervangende kaart (de vorige speelde niet af): opnieuw leggen en stelen.
        ...(t.eerstLeggen ? { gelegd: null, stelers: [] } : {}),
        fase: 'luisteren',
        kaart: a.kaart,
        startMs: a.startMs,
        gespeeld: t.gespeeld.includes(a.kaart.sleutel) ? t.gespeeld : [...t.gespeeld, a.kaart.sleutel],
      };
    }

    case 'joker': {
      if (t.fase !== 'luisteren' || aanBeurt.jokers < 1 || t.hints.includes(a.hintId)) return t;
      if (!t.instellingen.meerdereJokers && t.hints.length > 0) return t;
      return {
        ...t,
        spelers: wijzigSpeler(t, aanBeurt.id, (s) => ({ ...s, jokers: s.jokers - 1 })),
        hints: [...t.hints, a.hintId],
      };
    }

    case 'leg': {
      if (!t.eerstLeggen || t.fase !== 'luisteren' || t.gelegd != null) return t;
      if (!Number.isInteger(a.plek) || a.plek < 0 || a.plek > aanBeurt.tijdlijn.length) return t;
      return { ...t, gelegd: a.plek };
    }

    case 'steel': {
      if (t.fase !== 'luisteren' || !t.instellingen.stelen) return t;
      // Eerst legt wie aan de beurt is; daarna een andere plek.
      if (t.eerstLeggen && (t.gelegd == null || a.plek === t.gelegd)) return t;
      const steler = t.spelers.find((s) => s.id === a.spelerId);
      if (!steler || steler.id === aanBeurt.id || steler.munten < 1) return t;
      if (t.stelers.some((s) => s.spelerId === a.spelerId || s.plek === a.plek)) return t;
      if (a.plek < 0 || a.plek > aanBeurt.tijdlijn.length) return t;
      return { ...t, stelers: [...t.stelers, { spelerId: a.spelerId, plek: a.plek }] };
    }

    case 'onthul': {
      if (t.fase !== 'luisteren' || !t.kaart) return t;
      if (a.plek < 0 || a.plek > aanBeurt.tijdlijn.length) return t;
      if (t.eerstLeggen && t.gelegd != null && a.plek !== t.gelegd) return t;
      if (t.stelers.some((s) => s.plek === a.plek)) return t;
      const kaart = t.kaart;
      const goed = plekKlopt(aanBeurt.tijdlijn, a.plek, kaart.jaar);
      const stelers = t.stelers.map((s) => ({ ...s, goed: plekKlopt(aanBeurt.tijdlijn, s.plek, kaart.jaar) }));
      const kaartNaar = goed ? aanBeurt.id : (stelers.find((s) => s.goed)?.spelerId ?? null);
      const spelers = t.spelers.map((s) => {
        let nieuw = s;
        if (s.id === kaartNaar) {
          const plek = s.id === aanBeurt.id ? a.plek : juistePlek(s.tijdlijn, kaart.jaar);
          nieuw = { ...nieuw, tijdlijn: voegIn(s.tijdlijn, plek, kaart) };
        }
        if (stelers.some((st) => st.spelerId === s.id && !st.goed)) {
          nieuw = { ...nieuw, munten: Math.max(0, nieuw.munten - 1) };
        }
        return nieuw;
      });
      const uitslag: Uitslag = {
        goed,
        plek: a.plek,
        juistePlek: juistePlek(aanBeurt.tijdlijn, kaart.jaar),
        stelers,
        kaartNaar,
      };
      return controleerDoelen({ ...t, spelers, fase: 'onthuld', uitslag });
    }

    case 'antwoord': {
      if (t.fase !== 'onthuld' || t.antwoord) return t;
      if (a.uitkomst === 'mikedrop' && !(t.instellingen.mikeDrop && t.uitslag?.goed)) return t;
      const spelers =
        a.uitkomst === 'fout'
          ? t.spelers
          : wijzigSpeler(t, aanBeurt.id, (s) => ({
              ...s,
              munten: s.munten + 1,
              jokers: s.jokers + (a.uitkomst === 'mikedrop' ? 1 : 0),
            }));
      return controleerDoelen({ ...t, spelers, antwoord: a.uitkomst });
    }

    case 'openRonde': {
      if (t.fase !== 'onthuld' || !t.instellingen.openRonde || t.antwoord !== 'fout') return t;
      if (t.openRonde.some((o) => o.goed || o.spelerId === a.spelerId)) return t;
      const speler = t.spelers.find((s) => s.id === a.spelerId);
      if (!speler || speler.id === aanBeurt.id) return t;
      const spelers = wijzigSpeler(t, speler.id, (s) => ({
        ...s,
        munten: a.goed ? s.munten + 1 : Math.max(0, s.munten - 1),
      }));
      return controleerDoelen({ ...t, spelers, openRonde: [...t.openRonde, { spelerId: speler.id, goed: a.goed }] });
    }

    case 'volgende': {
      if (t.fase !== 'onthuld') return t;
      // Haalde een ander (niet de speler aan de beurt) deze beurt een doel? Dan wint
      // wie dat als eerste deed.
      for (const id of t.doelBereikt) {
        const s = t.spelers.find((x) => x.id === id);
        const manier = s && doelVan(s, t.instellingen);
        if (s && manier) return { ...t, fase: 'afgelopen', winnaar: { spelerId: s.id, manier } };
      }
      // Bij teams schuift de aanvoerder van het team dat net aan de beurt was door.
      const spelers = aanBeurt.leden
        ? wijzigSpeler(t, aanBeurt.id, (s) => ({ ...s, aanvoerder: ((s.aanvoerder ?? 0) + 1) % s.leden!.length }))
        : t.spelers;
      return {
        ...t,
        ...LEGE_BEURT,
        spelers,
        beurt: (t.beurt + 1) % t.spelers.length,
        fase: 'trekken',
        beurten: t.beurten + 1,
      };
    }

    case 'voegSpelerToe': {
      if (t.modus === 'teams') return t;
      if (!a.speler.naam.trim() || t.spelers.length >= MAX_SPELERS) return t;
      if (t.spelers.some((s) => s.id === a.speler.id)) return t;
      return {
        ...t,
        spelers: [...t.spelers, nieuweSpeler(a.speler, t.instellingen)],
        gespeeld: [...t.gespeeld, a.speler.startkaart.sleutel],
      };
    }

    case 'verwijderSpeler': {
      if (t.modus === 'teams') return t;
      const i = t.spelers.findIndex((s) => s.id === a.spelerId);
      if (i === -1 || t.spelers.length <= MIN_SPELERS) return t;
      const spelers = t.spelers.filter((_, j) => j !== i);
      const stelers = t.stelers.filter((s) => s.spelerId !== a.spelerId);
      if (i < t.beurt) return { ...t, spelers, stelers, beurt: t.beurt - 1 };
      if (i > t.beurt) return { ...t, spelers, stelers };
      // De speler aan de beurt gaat weg: zijn kaart vervalt, de volgende is aan de beurt.
      return { ...t, ...LEGE_BEURT, spelers, beurt: i % spelers.length, fase: 'trekken' };
    }

    case 'voegLidToe': {
      const naam = a.lid.naam.trim();
      if (t.modus !== 'teams' || !naam) return t;
      if (t.spelers.some((s) => s.leden?.some((l) => l.id === a.lid.id))) return t;
      const team = t.spelers.find((s) => s.id === a.teamId);
      if (!team?.leden || team.leden.length >= MAX_LEDEN) return t;
      return { ...t, spelers: wijzigSpeler(t, team.id, (s) => ({ ...s, leden: [...s.leden!, { id: a.lid.id, naam }] })) };
    }

    case 'verwijderLid': {
      if (t.modus !== 'teams') return t;
      const team = t.spelers.find((s) => s.id === a.teamId);
      const i = team?.leden?.findIndex((l) => l.id === a.lidId) ?? -1;
      if (!team?.leden || i === -1 || team.leden.length <= 1) return t;
      const leden = team.leden.filter((_, j) => j !== i);
      const oud = team.aanvoerder ?? 0;
      // Wie na de verwijderde aanvoerder kwam, neemt het over.
      const aanvoerder = (i < oud ? oud - 1 : oud) % leden.length;
      return { ...t, spelers: wijzigSpeler(t, team.id, (s) => ({ ...s, leden, aanvoerder })) };
    }
  }
}

/** Speelt een lijst acties af vanaf het begin. */
export function speelAf(acties: Actie[]): Toestand | null {
  return acties.reduce<Toestand | null>(pasToe, null);
}

/**
 * Hoeveel acties aan het eind samen één stap voor de speler vormen. "Volgende" trekt
 * meteen een kaart (en een kaart die niet afspeelt, wordt vervangen): die horen bij
 * elkaar, zodat één tik op "Ongedaan maken" terug gaat naar het onthulde antwoord.
 */
function laatsteStap(acties: Actie[]): number {
  let n = acties.length;
  if (n <= 1) return 0;
  if (acties[n - 1].type !== 'trek') return 1;
  while (n > 1 && acties[n - 1].type === 'trek') n--;
  if (n > 1 && acties[n - 1].type === 'volgende') n--;
  return acties.length - n;
}

/** De acties zonder de laatste stap (de start blijft altijd staan). */
export function ongedaan(acties: Actie[]): Actie[] {
  return acties.slice(0, acties.length - laatsteStap(acties));
}

/** Beschrijving van de laatste stap, voor de knop "Ongedaan maken". Null als er niets ongedaan kan. */
export function laatsteActieTekst(acties: Actie[]): string | null {
  const stap = acties.slice(acties.length - laatsteStap(acties));
  if (!stap.length) return null;
  const a = stap[0];
  const naam = (id: string) =>
    speelAf(acties.slice(0, acties.length - stap.length))?.spelers.find((s) => s.id === id)?.naam ?? 'speler';
  switch (a.type) {
    case 'trek':
      return 'kaart trekken';
    case 'joker':
      return 'joker';
    case 'steel':
      return `Mikester! van ${naam(a.spelerId)}`;
    case 'leg':
      return 'kaart neerleggen';
    case 'onthul':
      return 'onthullen';
    case 'antwoord':
      return a.uitkomst === 'mikedrop' ? 'Mike Drop' : 'artiest en titel';
    case 'openRonde':
      return `open ronde ${naam(a.spelerId)}`;
    case 'volgende':
      return 'volgende beurt';
    case 'voegSpelerToe':
      return `${a.speler.naam} toevoegen`;
    case 'verwijderSpeler':
      return `${naam(a.spelerId)} verwijderen`;
    case 'voegLidToe':
      return `${a.lid.naam} toevoegen`;
    case 'verwijderLid': {
      const team = speelAf(acties.slice(0, -1))?.spelers.find((s) => s.id === a.teamId);
      return `${team?.leden?.find((l) => l.id === a.lidId)?.naam ?? 'speler'} verwijderen`;
    }
    default:
      return null;
  }
}

/**
 * Hoeveel kaarten er op de aflegstapel liggen: gespeeld, maar in niemands tijdlijn.
 * De kaart die nu gespeeld wordt (vóór het onthullen) telt niet mee.
 */
export function afgelegdAantal(t: Toestand): number {
  const inTijdlijnen = t.spelers.reduce((n, s) => n + s.tijdlijn.length, 0);
  const inSpel = t.fase === 'luisteren' && t.kaart ? 1 : 0;
  return Math.max(0, t.gespeeld.length - inTijdlijnen - inSpel);
}
