// Klopt een getypt antwoord (artiest + titel)? Voor de open ronde bij meespelen:
// het spel beoordeelt dan zelf, zodat de host niet hoeft te keuren.
//
// Vergevingsgezind: hoofdletters, accenten, leestekens, "The", tekst tussen
// haakjes en een tikfout of twee tellen niet mee. Bij meerdere artiesten is
// één van hen noemen genoeg.

/** Kleine letters, zonder accenten, leestekens en lidwoord vooraan. */
export function normaliseer(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/&/g, ' en ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|de|het|een|a) /, '');
}

function afstand(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let vorige = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const rij = [i];
    for (let j = 1; j <= b.length; j++) {
      rij[j] = Math.min(vorige[j] + 1, rij[j - 1] + 1, vorige[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    vorige = rij;
  }
  return vorige[b.length];
}

/** Lijken twee (genormaliseerde) teksten genoeg op elkaar? Spaties tellen niet mee. */
function lijkt(a: string, b: string): boolean {
  const x = a.replace(/ /g, '');
  const y = b.replace(/ /g, '');
  if (!x || !y) return false;
  if (x === y) return true;
  const langst = Math.max(x.length, y.length);
  // Korte namen (ABBA, U2) moeten precies kloppen.
  if (langst <= 4) return false;
  // Ongeveer één tikfout per 6 letters.
  return afstand(x, y) <= Math.floor(langst / 6);
}

/** Losse artiesten uit "A & B", "A, B", "A feat. B", "A x B", "A en B". */
function artiesten(s: string): string[] {
  const delen = s
    .split(/,|&|\+|\/|\s(?:x|feat\.?|ft\.?|featuring|met|with|and|en|vs\.?)\s/i)
    .map(normaliseer)
    .filter((d) => d.length >= 2);
  return [normaliseer(s), ...delen];
}

export function artiestKlopt(gok: string, artiest: string): boolean {
  const gokken = artiesten(gok);
  const echt = artiesten(artiest);
  return gokken.some((g) => echt.some((e) => lijkt(g, e)));
}

export function titelKlopt(gok: string, titel: string): boolean {
  const varianten = (s: string) => {
    const zonderStreep = s.split(/\s[-–—]\s/)[0];
    return [...new Set([normaliseer(s), normaliseer(zonderStreep)])].filter(Boolean);
  };
  const echt = varianten(titel);
  return varianten(gok).some((g) => echt.some((e) => lijkt(g, e)));
}

/** Artiest én titel goed? */
export function antwoordKlopt(
  gok: { artiest: string; titel: string },
  kaart: { artiest: string; titel: string },
): boolean {
  return artiestKlopt(gok.artiest, kaart.artiest) && titelKlopt(gok.titel, kaart.titel);
}
