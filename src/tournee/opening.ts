// De opening van een minigame in Tournee: aankomst, uitleg, 3-2-1 en "Start!".
// Alles hier is puur (geen scherm), dus te testen. De opening is alleen
// weergave: er komen geen acties bij in de spelmotor.
import { BORDEN, type BordId } from './borden';
import { DICHTST_PRIJZEN, SNELSTE, SPRINT, zoekMinigame, type MinigameId } from './minigames';
import { DUEL, MUZIEK_GOED, MUZIEK_TITEL, pasToe, speelAf, type Actie, type Toestand } from './motor';

export type OpeningSoort = 'karaoke' | 'voorNa' | 'tijdlijn' | 'artiest' | 'duel' | MinigameId;
export type Moment = 'aankomst' | 'uitleg' | 'tel' | 'start';
export type Opening = {
  soort: OpeningSoort;
  moment: Moment;
  /** 3, 2 of 1 bij het aftellen. */
  tel: number;
  /** Muziekvak vanaf de tweede keer: korte aankomst en geen uitleg. */
  kort: boolean;
  /** Gekozen in de Jukebox (en er zijn nog nummers uit dat decennium). */
  decennium: number | null;
};

const SOORTEN: OpeningSoort[] = ['karaoke', 'voorNa', 'tijdlijn', 'artiest', 'duel', 'dichtst', 'snelste', 'sprint'];
const MOMENTEN: Moment[] = ['aankomst', 'uitleg', 'tel', 'start'];

/** Leest de opening uit de database (of null). */
export function leesOpening(x: unknown): Opening | null {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof Opening, unknown>>;
  const soort = SOORTEN.find((s) => s === o.soort);
  const moment = MOMENTEN.find((m) => m === o.moment);
  if (!soort || !moment) return null;
  return { soort, moment, tel: typeof o.tel === 'number' ? o.tel : 3, kort: o.kort === true, decennium: typeof o.decennium === 'number' ? o.decennium : null };
}

/** Bij een duel en de groepsminigames blijft de uitleg staan tot iemand op Start tikt. */
export const wachtOpStart = (s: OpeningSoort) => s === 'duel' || s === 'dichtst' || s === 'snelste' || s === 'sprint';

export const isMuziekvak = (s: OpeningSoort) => s === 'voorNa' || s === 'tijdlijn' || s === 'artiest';

/** Welke opening hoort bij wat er nu op tafel ligt? Null als er niets te openen is. */
export function openingSoort(t: Toestand): OpeningSoort | null {
  const f = t.fase;
  if (f.soort === 'karaoke') return f.kaart ? null : 'karaoke';
  if (f.soort === 'muziek') return f.kaart ? null : f.vraag.soort;
  if (f.soort === 'duel') return f.kaart || !f.tegen ? null : 'duel';
  if (f.soort === 'minigame') return f.kaarten.length || f.antwoorden !== null ? null : f.id;
  return null;
}

/** Is deze uitleg al eerder in de tour geweest? Alle muziekvakken tellen als hetzelfde. */
export function alGezien(acties: Actie[], soort: OpeningSoort): boolean {
  let t: Toestand | null = null;
  for (let i = 0; i < acties.length; i++) {
    const a = acties[i];
    if (!t) {
      t = speelAf([a]);
      continue;
    }
    if (a.type === 'trek' || a.type === 'mgKaarten') {
      const f = t.fase;
      const was = f.soort === 'muziek' ? f.vraag.soort : f.soort === 'minigame' ? f.id : f.soort;
      if (was && (was === soort || (isMuziekvak(soort) && isMuziekvak(was as OpeningSoort)))) return true;
    }
    t = pasToe(t, a);
  }
  return false;
}

export type Beeld = 'microfoon' | 'tekst' | 'munten' | 'oor' | 'kalender' | 'lijst' | 'doel' | 'knop';
export type Plaatje = { beeld: Beeld; tekst: string };
export type Inhoud = { titel: string; onder: string; plaatjes: [Plaatje, Plaatje, Plaatje] };

/** Wat de plaatjes nodig hebben, uit de stand van de host of de openbare stand. */
export function openingGegevens(s: {
  bordId: BordId;
  aanBeurt: number;
  spelers: { id: string; naam: string }[];
  fase: { soort: string; tegen?: string | null; vraag?: { soort: string; ref?: { jaar: number } }; extra?: boolean };
}): Gegevens {
  const f = s.fase;
  return {
    bordId: s.bordId,
    naam: s.spelers[s.aanBeurt]?.naam ?? '',
    tegen: s.spelers.find((p) => p.id === f.tegen)?.naam,
    refJaar: f.vraag?.ref?.jaar,
    extra: f.extra === true,
  };
}

export type Gegevens = {
  bordId: BordId;
  /** Wie aan de beurt is. */
  naam: string;
  /** Bij een duel: de ander. */
  tegen?: string;
  /** Vóór of na: het jaartal om mee te vergelijken (uit de eigen tijdlijn). */
  refJaar?: number;
  /** Theater: de minigame komt uit het Theater. */
  extra?: boolean;
};

/** Titel en drie plaatjes per onderdeel. De bedragen komen uit de code. */
export function openingInhoud(soort: OpeningSoort, g: Gegevens): Inhoud {
  const luister: Plaatje = { beeld: 'oor', tekst: 'Luister' };
  const muziek = (vraag: Plaatje): Inhoud => ({
    titel: 'Muziekvak',
    onder: g.naam,
    plaatjes: [luister, vraag, { beeld: 'munten', tekst: `+${MUZIEK_GOED} goed · +${MUZIEK_TITEL} ${soort === 'artiest' ? 'met de titel' : 'artiest en titel'}` }],
  });
  const groep = (tweede: Plaatje, derde: Plaatje, eerste = luister): Inhoud => ({
    titel: zoekMinigame(soort)!.naam,
    onder: g.extra ? 'Theater · de hele groep' : 'De hele groep',
    plaatjes: [eerste, tweede, derde],
  });
  switch (soort) {
    case 'karaoke':
      return {
        titel: 'Karaoke',
        onder: g.naam,
        plaatjes: [
          { beeld: 'microfoon', tekst: 'Zing mee' },
          { beeld: 'tekst', tekst: 'Noem artiest en titel' },
          { beeld: 'munten', tekst: `+${BORDEN[g.bordId].karaoke} munten` },
        ],
      };
    case 'voorNa':
      return muziek({ beeld: 'kalender', tekst: `Vóór of na ${g.refJaar ?? 'jouw kaart'}?` });
    case 'tijdlijn':
      return muziek({ beeld: 'lijst', tekst: 'Leg hem op de goede plek' });
    case 'artiest':
      return muziek({ beeld: 'tekst', tekst: 'Zeg de artiest, leg de kaart' });
    case 'duel':
      return {
        titel: 'Duel',
        onder: `${g.naam} VS ${g.tegen ?? ''}`,
        plaatjes: [luister, { beeld: 'kalender', tekst: 'Raad allebei het jaar' }, { beeld: 'munten', tekst: `Dichtstbij wint ${DUEL}` }],
      };
    case 'dichtst':
      return groep({ beeld: 'kalender', tekst: 'Raad het jaar' }, { beeld: 'munten', tekst: DICHTST_PRIJZEN.join(', ') + ' munten' });
    case 'snelste':
      return groep({ beeld: 'knop', tekst: 'Roep of druk' }, { beeld: 'munten', tekst: `Eerste goed: +${SNELSTE}` });
    case 'sprint':
      return groep(
        { beeld: 'lijst', tekst: 'Oudste eerst' },
        { beeld: 'munten', tekst: `Alles goed: +${SPRINT}` },
        { beeld: 'oor', tekst: 'Luister naar A, B, C' },
      );
  }
}
