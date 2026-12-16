// De tafel: een stapel in het midden, de aflegstapel ernaast en de spelers eromheen.
// Hier staat alleen wat de tafel moet tonen, puur en getest. Dezelfde gegevens komen
// van de spelmotor (telefoon van de host) of van de openbare spelstand (tafelscherm).
//
// Spoilers: de kaart in het midden heeft pas titel, artiest en jaar na het onthullen,
// net als in de openbare spelstand.
import { afgelegdAantal, aanvoerderVan, type Fase, type TeamKleur, type Toestand } from './motor';
import type { PubliekeKaart, PubliekeStaat } from '../online/protocol';

export type TafelSpeler = {
  id: string;
  naam: string;
  /** Alleen bij teams. */
  teamKleur?: TeamKleur;
  /** Alleen bij teams: wie deze beurt legt. */
  legt?: string;
  munten: number;
  jokers: number;
  tijdlijn: PubliekeKaart[];
  /** Zet deze beurt een munt in met Mikester!. */
  steelt: boolean;
  /** Drukte deze beurt op "Ik weet het!" (1 = eerste), of 0. */
  buzzer: number;
};

export type TafelStand = {
  spelers: TafelSpeler[];
  /** Index van wie er aan de beurt is. */
  beurt: number;
  /** Telt de beurten: een nieuwe kaart in het midden. */
  beurtNr: number;
  fase: Fase;
  /** Kaarten nog in de stapel. */
  stapel: number;
  /** Kaarten op de aflegstapel (de kaart van deze beurt telt mee zodra hij fout is). */
  afgelegd: number;
  /** De kaart in het midden, pas na het onthullen. */
  kaart: PubliekeKaart | null;
  /** Lag de kaart goed? Pas na het onthullen. */
  goed: boolean | null;
  /** Wie de kaart krijgt (speler aan de beurt of een steler), of null: hij gaat weg. */
  naar: string | null;
  /** Speelt de muziek? */
  speelt: boolean;
};

const zonderCode = (k: PubliekeKaart): PubliekeKaart => ({ jaar: k.jaar, titel: k.titel, artiest: k.artiest });

/** De tafel op de telefoon van de host. `stapel`: kaarten die nog over zijn. */
export function tafelVanToestand(
  t: Toestand,
  live: { stapel: number; speelt: boolean; buzzers?: string[] },
): TafelStand {
  const zichtbaar = (t.fase === 'onthuld' || t.fase === 'afgelopen') && t.kaart && t.uitslag;
  const buzzers = live.buzzers ?? [];
  return {
    spelers: t.spelers.map((s) => ({
      id: s.id,
      naam: s.naam,
      ...(s.kleur ? { teamKleur: s.kleur } : {}),
      ...(s.leden ? { legt: aanvoerderVan(s)?.naam } : {}),
      munten: s.munten,
      jokers: s.jokers,
      tijdlijn: s.tijdlijn.map(zonderCode),
      steelt: t.fase === 'luisteren' && t.stelers.some((st) => st.spelerId === s.id),
      buzzer: buzzers.indexOf(s.id) + 1,
    })),
    beurt: t.beurt,
    beurtNr: t.beurten,
    fase: t.fase,
    stapel: Math.max(0, live.stapel),
    afgelegd: afgelegdAantal(t),
    kaart: zichtbaar ? zonderCode(t.kaart!) : null,
    goed: zichtbaar ? t.uitslag!.goed : null,
    naar: zichtbaar ? t.uitslag!.kaartNaar : null,
    speelt: live.speelt,
  };
}

/** De tafel op het tafelscherm, uit de openbare spelstand (zonder spoilers). */
export function tafelVanPubliek(p: PubliekeStaat): TafelStand {
  return {
    spelers: p.spelers.map((s) => ({
      id: s.id,
      naam: s.naam,
      ...(s.kleur ? { teamKleur: s.kleur } : {}),
      ...(s.legt ? { legt: s.legt } : {}),
      munten: s.munten,
      jokers: s.jokers,
      tijdlijn: s.tijdlijn,
      steelt: p.fase === 'luisteren' && p.stelers.some((st) => st.spelerId === s.id),
      buzzer: p.buzzers.indexOf(s.id) + 1,
    })),
    beurt: p.beurt,
    beurtNr: p.beurtNr,
    fase: p.fase,
    stapel: p.stapel,
    afgelegd: p.afgelegd,
    kaart: p.onthuld ? p.onthuld.kaart : null,
    goed: p.onthuld ? p.onthuld.uitslag.goed : null,
    naar: p.onthuld ? p.onthuld.uitslag.kaartNaar : null,
    speelt: p.speelt,
  };
}

/** Is dit dezelfde kaart (jaar, titel en artiest)? Om de nieuwe kaart in een tijdlijn te vinden. */
export const zelfdeKaart = (a: PubliekeKaart, b: PubliekeKaart) =>
  a.jaar === b.jaar && a.titel === b.titel && a.artiest === b.artiest;

/**
 * Wat de tafel nu toont. Zolang de kaart van deze beurt nog "onderweg" is (net
 * onthuld, nog niet geland), telt hij nog niet mee bij de speler die hem krijgt
 * of bij de aflegstapel.
 */
export function getoond(stand: TafelStand, geland: boolean) {
  const onderweg = !!stand.kaart && !geland;
  return {
    kaartenVan: (s: TafelSpeler) => s.tijdlijn.length - (onderweg && stand.naar === s.id ? 1 : 0),
    afgelegd: stand.afgelegd - (onderweg && stand.naar === null ? 1 : 0),
    /** De tijdlijn zonder de kaart die nog onderweg is. */
    tijdlijnVan: (s: TafelSpeler) =>
      onderweg && stand.naar === s.id && stand.kaart
        ? (() => {
            const i = s.tijdlijn.findIndex((k) => zelfdeKaart(k, stand.kaart!));
            return i < 0 ? s.tijdlijn : [...s.tijdlijn.slice(0, i), ...s.tijdlijn.slice(i + 1)];
          })()
        : s.tijdlijn,
  };
}

/**
 * Volgorde van de stoelen op de telefoon: wie aan de beurt is zit onderaan, de
 * anderen bovenaan in de volgorde waarin ze aan de beurt komen.
 */
export function anderenInVolgorde<T>(spelers: T[], beurt: number): T[] {
  const n = spelers.length;
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => spelers[(beurt + 1 + i) % n]);
}
