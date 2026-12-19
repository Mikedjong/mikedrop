// Wat er tussen de host en de telefoons van de gasten gaat. Alles hier is puur
// (geen netwerk), zodat het met tests te controleren is.
//
// Belangrijkste regel: vóór het onthullen gaan titel, artiest, jaar en de
// kaartcode NIET naar de gasten. Niet verbergen, maar echt niet versturen.
// Alleen een hint die met een joker is gekozen, gaat mee (zoals op het scherm
// van de host).
import { afgelegdAantal, aanvoerderVan, type Antwoord, type Fase, type Lid, type Modus, type Steel, type TeamKleur, type Toestand, type Uitslag, type Winnaar } from '../spel/motor';
import type { HintWeergave } from '../spel/hints';

export const SCHEMA = 1;
/** Hoe lang een online spel bestaat (ook in de beveiligingsregels). */
export const LEVENSDUUR_MS = 24 * 60 * 60 * 1000;

// ---------- Spelcode ----------

/** Geen I, L, O, 0 en 1: die lijken op elkaar. 31 tekens, 12 lang: ongeveer 59 bits. */
const ALFABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTE = 12;
const CODE_PATROON = /^[A-HJKMNP-Z2-9]{12}$/;

export function maakSpelcode(): string {
  const uit: string[] = [];
  const buf = new Uint8Array(32);
  while (uit.length < CODE_LENGTE) {
    crypto.getRandomValues(buf);
    for (const b of buf) {
      // 248 = 8 × 31: alleen waarden die eerlijk verdelen, anders opnieuw.
      if (b < 248 && uit.length < CODE_LENGTE) uit.push(ALFABET[b % 31]);
    }
  }
  return uit.join('');
}

/** Maakt een getypte of geplakte code schoon (kleine letters, streepjes, spaties). Null als hij niet klopt. */
export function leesCode(invoer: string): string | null {
  const schoon = invoer
    .toUpperCase()
    .replace(/.*#\/(MEE|TAFEL)\//, '')
    .replace(/[\s-]/g, '');
  return CODE_PATROON.test(schoon) ? schoon : null;
}

/** "ABCD-EFGH-JKMN": makkelijker voor te lezen en over te typen. */
export const toonCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? code;

// ---------- Openbare spelstand (host → gasten) ----------

export type PubliekeKaart = { jaar: number; titel: string; artiest: string };

export type PubliekeSpeler = {
  id: string;
  naam: string;
  kleur?: TeamKleur;
  leden?: Lid[];
  /** Bij teams: wie deze beurt (of de volgende) legt. */
  legt?: string;
  munten: number;
  jokers: number;
  tijdlijn: PubliekeKaart[];
};

export type PubliekeHint = { naam: string } & HintWeergave;

export type Koppeling = { spelerId: string; lidId?: string };

export type PubliekeStaat = {
  schema: number;
  modus: Modus;
  regels: {
    doelKaarten: number;
    doelMunten: number;
    openRonde: boolean;
    stelen: boolean;
    mikeDrop: boolean;
    meerdereJokers: boolean;
    /** Eerst legt wie aan de beurt is, daarna mag er gestolen worden (nieuwe spellen). */
    eerstLeggen?: boolean;
  };
  spelers: PubliekeSpeler[];
  beurt: number;
  /** Telt de beurten; verzoeken van gasten horen bij één beurt. */
  beurtNr: number;
  fase: Fase;
  stelers: Steel[];
  /** Met een joker gekozen hints, al uitgerekend (de kaart zelf gaat niet mee). */
  hints: PubliekeHint[];
  /** Hints die een gast met een joker kan vragen (aan, en deze beurt nog niet gekozen). */
  hintKeuze: { id: string; naam: string; beschrijving: string }[];
  /** Pas na het onthullen. */
  onthuld: {
    kaart: PubliekeKaart;
    uitslag: Uitslag;
    antwoord: Antwoord | null;
    openRonde: { spelerId: string; goed: boolean }[];
  } | null;
  winnaar: Winnaar | null;
  /** Welke gast (uid) bij welke speler of welk teamlid hoort. */
  koppelingen: Record<string, Koppeling>;
  /** Per gast het laatste verzoek dat de host heeft afgehandeld. */
  afgehandeld: Record<string, string>;
  /** De plek die de speler aan de beurt nu gekozen heeft (vóór het onthullen; geen spoiler). */
  plek: number | null;
  /** Speelt de muziek (bij de host)? */
  speelt: boolean;
  /** Het winnaarsscherm staat in beeld (na "Naar de winnaar"). */
  winnaarTonen: boolean;
  /** Wie deze beurt op "Ik weet het!" drukte, in volgorde (zonder hun antwoord). */
  buzzers: string[];
  /** Kaarten die nog in de stapel liggen (voor het tafelscherm; geen spoiler). */
  stapel: number;
  /** Kaarten op de aflegstapel: gespeeld, maar in niemands tijdlijn. */
  afgelegd: number;
};

const kaartZonderCode = (k: { jaar: number; titel: string; artiest: string }): PubliekeKaart => ({
  jaar: k.jaar,
  titel: k.titel,
  artiest: k.artiest,
});

export type Extra = {
  hints: PubliekeHint[];
  hintKeuze: PubliekeStaat['hintKeuze'];
  koppelingen: Record<string, Koppeling>;
  afgehandeld: Record<string, string>;
  plek?: number | null;
  speelt?: boolean;
  winnaarTonen?: boolean;
  buzzers?: string[];
  stapel?: number;
};

/** De spelstand zoals de gasten hem mogen zien. */
export function publiekeStaat(t: Toestand, extra: Extra): PubliekeStaat {
  const zichtbaar = (t.fase === 'onthuld' || t.fase === 'afgelopen') && t.kaart && t.uitslag;
  return {
    schema: SCHEMA,
    modus: t.modus ?? 'individueel',
    regels: {
      doelKaarten: t.instellingen.doelKaarten,
      doelMunten: t.instellingen.doelMunten,
      openRonde: t.instellingen.openRonde,
      stelen: t.instellingen.stelen,
      mikeDrop: t.instellingen.mikeDrop,
      meerdereJokers: t.instellingen.meerdereJokers,
      ...(t.eerstLeggen ? { eerstLeggen: true } : {}),
    },
    spelers: t.spelers.map((s) => {
      const p: PubliekeSpeler = {
        id: s.id,
        naam: s.naam,
        munten: s.munten,
        jokers: s.jokers,
        tijdlijn: s.tijdlijn.map(kaartZonderCode),
      };
      if (s.kleur) p.kleur = s.kleur;
      if (s.leden) {
        p.leden = s.leden.map((l) => ({ id: l.id, naam: l.naam }));
        const lid = aanvoerderVan(s);
        if (lid) p.legt = lid.naam;
      }
      return p;
    }),
    beurt: t.beurt,
    beurtNr: t.beurten,
    fase: t.fase,
    stelers: t.fase === 'luisteren' ? t.stelers.map((s) => ({ spelerId: s.spelerId, plek: s.plek })) : [],
    hints: t.fase === 'luisteren' ? extra.hints : [],
    hintKeuze: extra.hintKeuze,
    onthuld: zichtbaar
      ? {
          kaart: kaartZonderCode(t.kaart!),
          uitslag: t.uitslag!,
          antwoord: t.antwoord,
          openRonde: t.openRonde,
        }
      : null,
    winnaar: t.winnaar,
    koppelingen: extra.koppelingen,
    afgehandeld: extra.afgehandeld,
    // Met de nieuwe regel: waar de kaart neergelegd is. Anders de plek die nu gekozen is.
    plek:
      t.fase !== 'luisteren'
        ? null
        : t.eerstLeggen
          ? (t.gelegd ?? null)
          : typeof extra.plek === 'number'
            ? extra.plek
            : null,
    speelt: !!extra.speelt,
    winnaarTonen: !!t.winnaar && !!extra.winnaarTonen,
    buzzers: t.fase === 'luisteren' || t.fase === 'onthuld' ? (extra.buzzers ?? []) : [],
    stapel: Math.max(0, extra.stapel ?? 0),
    afgelegd: afgelegdAantal(t),
  };
}

/** Firebase laat lege lijsten weg en kan lijsten als object teruggeven. */
function lijst<T>(x: unknown): T[] {
  if (Array.isArray(x)) return x.filter((v) => v !== null && v !== undefined) as T[];
  if (x && typeof x === 'object') return Object.values(x) as T[];
  return [];
}

const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};

/** Leest de spelstand zoals hij uit de database komt (bij de gast). */
export function leesStaat(ruw: unknown): PubliekeStaat | null {
  const s = obj(ruw);
  if (s.schema !== SCHEMA || !Array.isArray(s.spelers) || typeof s.beurt !== 'number') return null;
  const onthuld = s.onthuld ? (obj(s.onthuld) as PubliekeStaat['onthuld']) : null;
  return {
    ...(s as unknown as PubliekeStaat),
    spelers: lijst<PubliekeSpeler>(s.spelers).map((p) => ({
      ...p,
      leden: p.leden ? lijst<Lid>(p.leden) : undefined,
      tijdlijn: lijst<PubliekeKaart>(p.tijdlijn),
    })),
    stelers: lijst<Steel>(s.stelers),
    hints: lijst<PubliekeHint>(s.hints).map((h) => ({ ...h, woorden: lijst<string>(h.woorden) })),
    hintKeuze: lijst(s.hintKeuze),
    onthuld: onthuld
      ? {
          ...onthuld,
          uitslag: { ...onthuld.uitslag, stelers: lijst(onthuld.uitslag?.stelers) },
          antwoord: onthuld.antwoord ?? null,
          openRonde: lijst(onthuld.openRonde),
        }
      : null,
    winnaar: (s.winnaar as Winnaar | undefined) ?? null,
    koppelingen: obj(s.koppelingen) as Record<string, Koppeling>,
    afgehandeld: obj(s.afgehandeld) as Record<string, string>,
    plek: typeof s.plek === 'number' ? s.plek : null,
    speelt: s.speelt === true,
    winnaarTonen: s.winnaarTonen === true,
    buzzers: lijst<string>(s.buzzers),
    stapel: typeof s.stapel === 'number' ? s.stapel : 0,
    afgelegd: typeof s.afgelegd === 'number' ? s.afgelegd : 0,
  };
}

// ---------- Gasten en hun verzoeken (gast → host) ----------

/** Wat een gast over zichzelf schrijft. Komt van buiten: altijd controleren. */
export type Gast = { uid: string; naam: string; claim?: string; team?: string; sinds: number };

/**
 * Wat een gast kan doen. buzz: open ronde (de host keurt). steel en joker: gaan
 * meteen door. De rest alleen als je (team) aan de beurt bent: kaart trekken, plek
 * kiezen, onthullen, artiest/titel, muziek bedienen, volgende beurt. winnaar: het
 * winnaarsscherm tonen (iedereen).
 */
export type VerzoekSoort =
  | 'buzz'
  | 'steel'
  | 'joker'
  | 'trek'
  | 'plek'
  | 'onthul'
  | 'antwoord'
  | 'muziek'
  | 'volgende'
  | 'winnaar';

export const VERZOEK_SOORTEN: readonly VerzoekSoort[] = [
  'buzz',
  'steel',
  'joker',
  'trek',
  'plek',
  'onthul',
  'antwoord',
  'muziek',
  'volgende',
  'winnaar',
];

/** Bij antwoord: goed, fout of mikedrop. Bij muziek: pauze, hervat, opnieuw of plus10. */
export const WAARDEN = ['goed', 'fout', 'mikedrop', 'pauze', 'hervat', 'opnieuw', 'plus10'] as const;
export type Waarde = (typeof WAARDEN)[number];

export type Verzoek = {
  uid: string;
  id: string;
  soort: VerzoekSoort;
  beurt: number;
  plek?: number;
  hint?: string;
  waarde?: Waarde;
  /** Bij buzz: het antwoord dat de gast typte. */
  artiest?: string;
  titel?: string;
  tijd: number;
};

export const MAX_GOK = 100;

export const MAX_NAAM = 30;

const tekst = (x: unknown, max: number) => (typeof x === 'string' && x.trim() && x.length <= max ? x.trim() : undefined);
const getal = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);

export function leesGasten(ruw: unknown): Gast[] {
  return Object.entries(obj(ruw)).flatMap(([uid, g]) => {
    const r = obj(g);
    const naam = tekst(r.naam, MAX_NAAM);
    if (!naam) return [];
    return [{ uid, naam, claim: tekst(r.claim, 64), team: tekst(r.team, 64), sinds: getal(r.sinds) ?? 0 }];
  });
}

export function leesVerzoeken(ruw: unknown): Verzoek[] {
  return Object.entries(obj(ruw)).flatMap(([uid, v]) => {
    const r = obj(v);
    const id = tekst(r.id, 24);
    const soort = VERZOEK_SOORTEN.find((s) => s === r.soort);
    const waarde = WAARDEN.find((w) => w === r.waarde);
    const beurt = getal(r.beurt);
    if (!id || !soort || beurt === undefined) return [];
    const plek = getal(r.plek);
    return [
      {
        uid,
        id,
        soort,
        beurt,
        plek: plek === undefined ? undefined : Math.trunc(plek),
        hint: tekst(r.hint, 40),
        waarde,
        artiest: tekst(r.artiest, MAX_GOK),
        titel: tekst(r.titel, MAX_GOK),
        tijd: getal(r.tijd) ?? 0,
      },
    ];
  });
}

/** De speler-ID die een gast krijgt als de host hem toevoegt. Zo blijft hij aan die gast gekoppeld. */
export const gastSpelerId = (uid: string) => `g${uid.slice(0, 20)}`;

/**
 * Welke gast bij welke speler (of welk teamlid) hoort. Een gast kiest zelf zijn
 * naam uit de lijst ("claim"); kiezen twee gasten dezelfde, dan telt de laatste.
 */
export function koppelGasten(
  t: { spelers: { id: string; leden?: { id: string }[] }[] },
  gasten: Gast[],
): Record<string, Koppeling> {
  const uit: Record<string, Koppeling> = {};
  const bezetDoor = new Map<string, string>();
  for (const g of [...gasten].sort((a, b) => a.sinds - b.sinds)) {
    const id = g.claim ?? gastSpelerId(g.uid);
    let k: Koppeling | null = null;
    for (const s of t.spelers) {
      if (s.leden) {
        const lid = s.leden.find((l) => l.id === id);
        if (lid) k = { spelerId: s.id, lidId: lid.id };
      } else if (s.id === id) {
        k = { spelerId: s.id };
      }
    }
    if (!k) continue;
    const vorige = bezetDoor.get(id);
    if (vorige) delete uit[vorige];
    bezetDoor.set(id, g.uid);
    uit[g.uid] = k;
  }
  return uit;
}

/** Gasten die nog niet bij een speler horen: ze willen meedoen. */
export function nieuweGasten(gasten: Gast[], koppelingen: Record<string, Koppeling>): Gast[] {
  return gasten.filter((g) => !koppelingen[g.uid] && !g.claim);
}

type Spelbeeld = Pick<
  PubliekeStaat,
  'fase' | 'beurt' | 'spelers' | 'stelers' | 'regels' | 'hints' | 'onthuld' | 'winnaar' | 'winnaarTonen' | 'buzzers' | 'plek'
>;

/** Mag deze speler nu dit verzoek doen? (Op de telefoon van de gast én bij de host.) */
export function verzoekMag(s: Spelbeeld, spelerId: string, soort: VerzoekSoort): boolean {
  const aanBeurt = s.spelers[s.beurt];
  const speler = s.spelers.find((p) => p.id === spelerId);
  if (!aanBeurt || !speler) return false;
  if (soort === 'winnaar') return !!s.winnaar && !s.winnaarTonen;
  if (s.winnaar) return false;
  const mijnBeurt = aanBeurt.id === spelerId;
  switch (soort) {
    case 'joker':
      return (
        s.fase === 'luisteren' && mijnBeurt && speler.jokers > 0 && (s.regels.meerdereJokers || s.hints.length === 0)
      );
    case 'steel':
      return (
        s.fase === 'luisteren' &&
        s.regels.stelen &&
        // Eerst legt wie aan de beurt is; pas daarna mag er gestolen worden.
        (!s.regels.eerstLeggen || s.plek !== null) &&
        !mijnBeurt &&
        speler.munten > 0 &&
        !s.stelers.some((st) => st.spelerId === spelerId)
      );
    case 'buzz':
      return s.fase === 'luisteren' && s.regels.openRonde && !mijnBeurt && !s.buzzers.includes(spelerId);
    case 'trek':
      return s.fase === 'trekken' && mijnBeurt;
    case 'plek':
    case 'onthul':
      return s.fase === 'luisteren' && mijnBeurt;
    case 'muziek':
      return (s.fase === 'luisteren' || s.fase === 'onthuld') && mijnBeurt;
    case 'antwoord':
      return s.fase === 'onthuld' && mijnBeurt && !s.onthuld?.antwoord;
    case 'volgende':
      return s.fase === 'onthuld' && mijnBeurt && !!s.onthuld?.antwoord;
  }
}

/** Klopt alles aan dit verzoek (moment, plek, waarde)? De host voert alleen geldige verzoeken uit. */
export function verzoekGeldig(s: PubliekeStaat, v: Verzoek & { spelerId: string }): boolean {
  if (!verzoekMag(s, v.spelerId, v.soort)) return false;
  const tijdlijn = s.spelers[s.beurt]?.tijdlijn ?? [];
  const plekOk = (p: number | undefined) => p !== undefined && Number.isInteger(p) && p >= 0 && p <= tijdlijn.length;
  const gestolen = (p: number | undefined) => s.stelers.some((st) => st.plek === p);
  switch (v.soort) {
    case 'joker':
      return !!v.hint && s.hintKeuze.some((h) => h.id === v.hint);
    case 'steel':
      return plekOk(v.plek) && !gestolen(v.plek) && v.plek !== s.plek;
    // Met de nieuwe regel is "plek" het neerleggen: één keer per beurt.
    case 'plek':
      return plekOk(v.plek) && !gestolen(v.plek) && (!s.regels.eerstLeggen || s.plek === null);
    case 'onthul':
      return plekOk(v.plek) && !gestolen(v.plek) && (!s.regels.eerstLeggen || s.plek === null || v.plek === s.plek);
    case 'buzz':
      return !!v.artiest && !!v.titel;
    case 'antwoord':
      return (
        v.waarde === 'goed' ||
        v.waarde === 'fout' ||
        (v.waarde === 'mikedrop' && s.regels.mikeDrop && !!s.onthuld?.uitslag.goed)
      );
    case 'muziek':
      return v.waarde === 'pauze' || v.waarde === 'hervat' || v.waarde === 'opnieuw' || v.waarde === 'plus10';
    default:
      return true;
  }
}

/**
 * De verzoeken die de host nog moet behandelen (ook ongeldige: die handelt hij af
 * zonder ze uit te voeren), in volgorde van servertijd.
 */
export function teBehandelen(
  s: PubliekeStaat,
  verzoeken: Verzoek[],
  koppelingen: Record<string, Koppeling>,
  afgehandeld: Record<string, string>,
): (Verzoek & { spelerId: string })[] {
  return verzoeken
    .filter((v) => v.beurt === s.beurtNr && afgehandeld[v.uid] !== v.id && koppelingen[v.uid])
    .map((v) => ({ ...v, spelerId: koppelingen[v.uid].spelerId }))
    .sort((a, b) => a.tijd - b.tijd);
}

/** Alleen de geldige verzoeken die nog openstaan. */
export function openVerzoeken(
  s: PubliekeStaat,
  verzoeken: Verzoek[],
  koppelingen: Record<string, Koppeling>,
  afgehandeld: Record<string, string>,
): (Verzoek & { spelerId: string })[] {
  return teBehandelen(s, verzoeken, koppelingen, afgehandeld).filter((v) => verzoekGeldig(s, v));
}

/** Een korte, willekeurige ID voor een verzoek. */
export const verzoekId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
