// Opmaak van het kaartenvel, los van de PDF-bibliotheek (zodat het te testen is).
// Alle maten in millimeter, y vanaf de bovenkant van het vel.

export const A4 = { breed: 210, hoog: 297 } as const;
export const KAART = 50;
export const KOLOMMEN = 4;
export const RIJEN = 5;
export const PER_VEL = KOLOMMEN * RIJEN;
export const MARGE_X = (A4.breed - KOLOMMEN * KAART) / 2; // 5 mm
export const MARGE_Y = (A4.hoog - RIJEN * KAART) / 2; // 23,5 mm

/** Verschuiving van de achterkant (mm): positief = naar rechts / omlaag, gezien op de achterkant. */
export type Printcorrectie = { dx: number; dy: number };

export type Plek = { x: number; y: number };

/** Linkerbovenhoek van kaart i (0–19) op de voorkant. */
export function plekVoorkant(i: number): Plek {
  const kol = i % KOLOMMEN;
  const rij = Math.floor(i / KOLOMMEN) % RIJEN;
  return { x: MARGE_X + kol * KAART, y: MARGE_Y + rij * KAART };
}

/**
 * Linkerbovenhoek van de achterkant van kaart i. Bij dubbelzijdig printen over de
 * lange zijde wordt het vel horizontaal omgeklapt: kolom 1 van de voorkant ligt achter
 * kolom 4 van de achterkant. De rijen blijven gelijk.
 */
export function plekAchterkant(i: number, c: Printcorrectie = { dx: 0, dy: 0 }): Plek {
  const kol = KOLOMMEN - 1 - (i % KOLOMMEN);
  const rij = Math.floor(i / KOLOMMEN) % RIJEN;
  return { x: MARGE_X + kol * KAART + c.dx, y: MARGE_Y + rij * KAART + c.dy };
}

/** Verdeelt de kaarten over vellen van 20. */
export function vellen<T>(lijst: T[]): T[][] {
  const uit: T[][] = [];
  for (let i = 0; i < lijst.length; i += PER_VEL) uit.push(lijst.slice(i, i + PER_VEL));
  return uit;
}

function hexNaarRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0xff4fb0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Kleur als [r, g, b] van 0 tot 1. */
export type Kleur = [number, number, number];

/**
 * Achtergrond van de achterkant: om en om de kleur van de set en een lichtere tint
 * ervan (dambordpatroon), voor variatie.
 */
export function achtergrond(basis: string | undefined, i: number): Kleur {
  const [r, g, b] = hexNaarRgb(basis ?? '#FF4FB0');
  const kol = i % KOLOMMEN;
  const rij = Math.floor(i / KOLOMMEN);
  const licht = (kol + rij) % 2 === 1 ? 0.45 : 0;
  const mix = (v: number) => (v + (255 - v) * licht) / 255;
  return [mix(r), mix(g), mix(b)];
}

/** Meet de breedte (mm) van een tekst bij een lettergrootte (pt). */
export type Meter = (tekst: string, grootte: number) => number;

/**
 * Breekt een tekst af in regels die binnen de breedte passen. Begint bij `grootte` en
 * maakt de letter kleiner tot het in `maxRegels` past; lukt dat niet, dan wordt de
 * laatste regel afgekapt met "…".
 */
export function pasTekst(
  tekst: string,
  meet: Meter,
  breedte: number,
  grootte: number,
  minGrootte: number,
  maxRegels: number,
): { regels: string[]; grootte: number } {
  const woorden = tekst.trim().split(/\s+/).filter(Boolean);
  if (!woorden.length) return { regels: [], grootte };
  let g = grootte;
  for (;;) {
    const regels = breek(woorden, meet, breedte, g);
    if (regels.length <= maxRegels) return { regels, grootte: g };
    if (g - 0.5 < minGrootte) {
      const over = regels.slice(0, maxRegels);
      over[maxRegels - 1] = kap(`${over[maxRegels - 1]} ${regels[maxRegels]}`, meet, breedte, g);
      return { regels: over, grootte: g };
    }
    g -= 0.5;
  }
}

function breek(woorden: string[], meet: Meter, breedte: number, g: number): string[] {
  const regels: string[] = [];
  let regel = '';
  for (const woord of woorden) {
    const proef = regel ? `${regel} ${woord}` : woord;
    if (meet(proef, g) <= breedte || !regel) {
      regel = proef;
    } else {
      regels.push(regel);
      regel = woord;
    }
  }
  if (regel) regels.push(regel);
  // Eén woord dat te lang is voor een regel: afkappen.
  return regels.map((r) => (meet(r, g) > breedte ? kap(r, meet, breedte, g) : r));
}

function kap(tekst: string, meet: Meter, breedte: number, g: number): string {
  let t = tekst;
  while (t.length > 1 && meet(`${t}…`, g) > breedte) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/**
 * Getallen op de liniaal van de testpagina (voorkant). Wie het kruis van de
 * achterkant door het papier heen ziet, leest daar direct de correctie af.
 * Horizontaal: rechts van het midden positief. Verticaal: boven het midden positief
 * (ligt de achterkant te laag, dan moet hij omhoog). De testpagina is geprint mét de
 * huidige correctie, dus die telt mee: het getal is altijd de nieuwe, volledige waarde.
 */
export function liniaalWaarde(richting: 'horizontaal' | 'verticaal', afstandMm: number, huidig: Printcorrectie): number {
  const waarde = richting === 'horizontaal' ? afstandMm + huidig.dx : -afstandMm + huidig.dy;
  return Math.round(waarde * 10) / 10 + 0; // + 0: geen -0
}
