// De spelmotor voor spelen zonder kaarten (met spelers en tijdlijnen).
//
// Alles hier is "puur": (toestand, actie) → nieuwe toestand, zonder schermen,
// Spotify of opslag. Het spel wordt bewaard als lijst van acties. Daardoor zijn
// "Ongedaan maken" (laatste actie weglaten en opnieuw afspelen) en herstellen
// na het per ongeluk sluiten van de app eenvoudig.
//
// Toeval (welke kaart, welk startpunt) zit ín de actie, zodat opnieuw afspelen
// altijd hetzelfde spel oplevert.

export type KaartInfo = {
  sleutel: string; // "setId:kaartId"
  jaar: number;
  titel: string;
  artiest: string;
};

export type Speler = {
  id: string;
  naam: string;
  /** Altijd op jaartal gesorteerd. Bevat ook de startkaart. */
  tijdlijn: KaartInfo[];
  munten: number; // fase 4b
  jokers: number; // fase 4b
};

export type SpelInstellingen = {
  doelKaarten: number;
  doelMunten: number;
  startJokers: number;
};

export const STANDAARD_SPELINSTELLINGEN: SpelInstellingen = {
  doelKaarten: 10,
  doelMunten: 8,
  startJokers: 0,
};

export const MIN_SPELERS = 2;
export const MAX_SPELERS = 8;

export type Fase = 'trekken' | 'luisteren' | 'onthuld' | 'afgelopen';

export type Uitslag = {
  goed: boolean;
  /** De gekozen plek (0 = vóór de eerste kaart). */
  plek: number;
  /** Bij fout: de eerste plek waar de kaart wel had gepast. */
  juistePlek: number;
};

export type Winnaar = { spelerId: string; manier: 'kaarten' | 'munten' };

export type Toestand = {
  instellingen: SpelInstellingen;
  setIds: string[];
  spelers: Speler[];
  /** Index in `spelers` van wie er aan de beurt is. */
  beurt: number;
  fase: Fase;
  /** De kaart die nu gespeeld wordt (null in fase "trekken"). */
  kaart: KaartInfo | null;
  startMs: number;
  uitslag: Uitslag | null;
  /** Sleutels van alle kaarten die in dit spel al gebruikt zijn (ook startkaarten). */
  gespeeld: string[];
  /** Spelers die deze beurt een doel bereikten, in volgorde. */
  doelBereikt: string[];
  winnaar: Winnaar | null;
  /** Aantal gespeelde beurten. */
  beurten: number;
};

export type NieuweSpeler = { id: string; naam: string; startkaart: KaartInfo };

export type Actie =
  | { type: 'start'; setIds: string[]; instellingen: SpelInstellingen; spelers: NieuweSpeler[] }
  /** Trek een kaart. Ook tijdens "luisteren": dan vervangt hij een kaart die niet afspeelde. */
  | { type: 'trek'; kaart: KaartInfo; startMs: number }
  | { type: 'onthul'; plek: number }
  | { type: 'volgende' }
  | { type: 'voegSpelerToe'; speler: NieuweSpeler }
  | { type: 'verwijderSpeler'; spelerId: string };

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

function nieuweSpeler(s: NieuweSpeler, instellingen: SpelInstellingen): Speler {
  return { id: s.id, naam: s.naam, tijdlijn: [s.startkaart], munten: 0, jokers: instellingen.startJokers };
}

function doelVan(s: Speler, inst: SpelInstellingen): Winnaar['manier'] | null {
  if (s.tijdlijn.length >= inst.doelKaarten) return 'kaarten';
  if (s.munten >= inst.doelMunten) return 'munten';
  return null;
}

/** Noteert wie (nieuw) een doel heeft bereikt; wint de speler aan de beurt, dan is het spel meteen voorbij. */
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

export function pasToe(t: Toestand | null, a: Actie): Toestand | null {
  if (a.type === 'start') {
    const namen = a.spelers.filter((s) => s.naam.trim());
    if (namen.length < MIN_SPELERS || namen.length > MAX_SPELERS) return t;
    return {
      instellingen: a.instellingen,
      setIds: a.setIds,
      spelers: namen.map((s) => nieuweSpeler(s, a.instellingen)),
      beurt: 0,
      fase: 'trekken',
      kaart: null,
      startMs: 0,
      uitslag: null,
      gespeeld: namen.map((s) => s.startkaart.sleutel),
      doelBereikt: [],
      winnaar: null,
      beurten: 0,
    };
  }
  if (!t || t.fase === 'afgelopen') return t;

  switch (a.type) {
    case 'trek': {
      if (t.fase !== 'trekken' && t.fase !== 'luisteren') return t;
      return {
        ...t,
        fase: 'luisteren',
        kaart: a.kaart,
        startMs: a.startMs,
        gespeeld: t.gespeeld.includes(a.kaart.sleutel) ? t.gespeeld : [...t.gespeeld, a.kaart.sleutel],
      };
    }

    case 'onthul': {
      if (t.fase !== 'luisteren' || !t.kaart) return t;
      const speler = t.spelers[t.beurt];
      if (a.plek < 0 || a.plek > speler.tijdlijn.length) return t;
      const goed = plekKlopt(speler.tijdlijn, a.plek, t.kaart.jaar);
      const uitslag: Uitslag = { goed, plek: a.plek, juistePlek: juistePlek(speler.tijdlijn, t.kaart.jaar) };
      const spelers = goed
        ? t.spelers.map((s, i) =>
            i === t.beurt
              ? { ...s, tijdlijn: [...s.tijdlijn.slice(0, a.plek), t.kaart!, ...s.tijdlijn.slice(a.plek)] }
              : s,
          )
        : t.spelers;
      return controleerDoelen({ ...t, spelers, fase: 'onthuld', uitslag });
    }

    case 'volgende': {
      if (t.fase !== 'onthuld') return t;
      // Haalde iemand anders (niet de speler aan de beurt) deze beurt een doel? Dan wint
      // wie dat als eerste deed.
      const eerste = t.spelers.find((s) => s.id === t.doelBereikt[0]);
      const manier = eerste && doelVan(eerste, t.instellingen);
      if (eerste && manier) {
        return { ...t, fase: 'afgelopen', winnaar: { spelerId: eerste.id, manier } };
      }
      return {
        ...t,
        beurt: (t.beurt + 1) % t.spelers.length,
        fase: 'trekken',
        kaart: null,
        startMs: 0,
        uitslag: null,
        doelBereikt: [],
        beurten: t.beurten + 1,
      };
    }

    case 'voegSpelerToe': {
      if (!a.speler.naam.trim() || t.spelers.length >= MAX_SPELERS) return t;
      if (t.spelers.some((s) => s.id === a.speler.id)) return t;
      return {
        ...t,
        spelers: [...t.spelers, nieuweSpeler(a.speler, t.instellingen)],
        gespeeld: [...t.gespeeld, a.speler.startkaart.sleutel],
      };
    }

    case 'verwijderSpeler': {
      const i = t.spelers.findIndex((s) => s.id === a.spelerId);
      if (i === -1 || t.spelers.length <= MIN_SPELERS) return t;
      const spelers = t.spelers.filter((_, j) => j !== i);
      if (i < t.beurt) return { ...t, spelers, beurt: t.beurt - 1 };
      if (i > t.beurt) return { ...t, spelers };
      // De speler aan de beurt gaat weg: zijn kaart vervalt, de volgende is aan de beurt.
      return {
        ...t,
        spelers,
        beurt: i % spelers.length,
        fase: 'trekken',
        kaart: null,
        uitslag: null,
        doelBereikt: [],
      };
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
  switch (a.type) {
    case 'trek':
      return 'kaart trekken';
    case 'onthul':
      return 'onthullen';
    case 'volgende':
      return 'volgende beurt';
    case 'voegSpelerToe':
      return `${a.speler.naam} toevoegen`;
    case 'verwijderSpeler': {
      const naam = speelAf(acties.slice(0, -1))?.spelers.find((s) => s.id === a.spelerId)?.naam;
      return `${naam ?? 'speler'} verwijderen`;
    }
    default:
      return null;
  }
}
