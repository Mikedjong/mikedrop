// Titels en artiesten opschonen, verdachte jaartallen herkennen, dubbelen vinden.

// Woorden die erop wijzen dat een toevoeging geen deel van de echte titel is.
const TOEVOEGING =
  /\b(remaster(ed)?|re-?recorded|radio edit|edit|version|versie|live|mono|stereo|mix|remix|feat\.?|ft\.?|featuring|with|from|demo|acoustic|akoestisch|bonus|single|edition|anniversary|instrumental|\d{4})\b/i;

/**
 * Haalt toevoegingen weg zoals "- Remastered 2011", "(feat. ...)", "- Radio Edit", "(Live)".
 * Tekst tussen haakjes zonder zo'n woord blijft staan, bijv. "(I Can't Get No) Satisfaction".
 */
export function schoneTitel(titel: string): string {
  let t = titel.trim();
  let vorige: string;
  do {
    vorige = t;
    t = t.replace(/\s+[-–—]\s+([^-–—]+)$/, (heel, deel: string) =>
      TOEVOEGING.test(deel) ? '' : heel,
    );
    t = t.replace(/\s*[([]([^()[\]]*)[)\]]\s*$/, (heel, deel: string) =>
      TOEVOEGING.test(deel) ? '' : heel,
    );
    t = t.trim();
  } while (t !== vorige);
  return t || titel.trim();
}

const VERDACHT =
  /remaster|deluxe|greatest hits|best of|anniversary|\blive\b|collection|essential|anthology|edition|\bhits\b|compilation|verzamel/i;

/** Wijst het album of de titel erop dat het jaartal niet het originele is? */
export function isVerdacht(titel: string, album = '', albumType = ''): boolean {
  return albumType === 'compilation' || VERDACHT.test(titel) || VERDACHT.test(album);
}

/** Vergelijkbare vorm van een tekst: kleine letters, zonder accenten en leestekens. */
export function normaliseer(tekst: string): string {
  return tekst
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');
}

/** Sleutel om hetzelfde nummer met een ander track-ID te herkennen. */
export function nummerSleutel(artiest: string, titel: string): string {
  return `${normaliseer(artiest)}|${normaliseer(schoneTitel(titel))}`;
}

/** Maakt een kort, uniek set-ID uit de naam, bijv. "Volkszangers" → "volkszangers". */
export function maakSetId(naam: string, bestaande: Iterable<string>): string {
  const bezet = new Set(bestaande);
  const basis = normaliseer(naam).slice(0, 12) || 'set';
  if (!bezet.has(basis)) return basis;
  for (let i = 2; ; i++) {
    const id = basis.slice(0, 12 - String(i).length) + i;
    if (!bezet.has(id)) return id;
  }
}
