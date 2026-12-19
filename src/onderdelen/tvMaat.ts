// Maatvoering voor het grote scherm (docs/bouwplan-tv.md, TV2): de tafel en het
// tv-scherm zijn ontworpen op 1280×720 en schalen mee met het scherm.

export const TV_BREEDTE = 1280;
export const TV_HOOGTE = 720;

export type TvMaat = { schaal: number; breedte: number; hoogte: number };

/**
 * Hoe groot is het ontwerpvlak op een venster van `b` × `h`? Null op een telefoon
 * of staand scherm: daar blijft de gewone, scrollende opmaak.
 */
export function tvMaat(b: number, h: number): TvMaat | null {
  if (b < 900 || h < 500 || b <= h) return null;
  const schaal = Math.min(b / TV_BREEDTE, h / TV_HOOGTE);
  // Het vlak vult het hele venster; bij een andere verhouding is het breder of hoger.
  return { schaal, breedte: b / schaal, hoogte: h / schaal };
}
