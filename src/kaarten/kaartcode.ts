// De code in de QR-code op een geprinte kaart: alleen "MK:<setId>:<kaartId>".
// Geen Spotify-link, zodat scannen met een gewone camera niets verklapt.
// Let op: geprinte kaarten bestaan voor altijd, dus dit formaat nooit veranderen.

export const KAARTCODE_PREFIX = 'MK';

export function maakKaartcode(setId: string, kaartId: string): string {
  return `${KAARTCODE_PREFIX}:${setId}:${kaartId}`;
}

export type Kaartcode = { setId: string; kaartId: string };

/** Leest een gescande tekst. Null als het geen Mike Drop-kaart is. */
export function leesKaartcode(tekst: string): Kaartcode | null {
  const m = /^MK:([^:\s]{1,40}):([^:\s]{1,10})$/i.exec(tekst.trim());
  if (!m || m[0].slice(0, 2).toUpperCase() !== KAARTCODE_PREFIX) return null;
  return { setId: m[1], kaartId: m[2] };
}
