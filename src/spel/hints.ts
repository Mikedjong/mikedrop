// Hints die je met een joker kunt kiezen. Elke hint is een los object, zodat er
// later makkelijk nieuwe bij kunnen (vervaagde hoes, vóór/na 2000, …).
// Een hint ziet alleen de kaart van deze beurt en wordt pas getoond als de joker
// is ingezet.

export type HintKaart = { titel: string; artiest: string };

export type HintWeergave = {
  /** Wat er op het scherm staat, per woord (zodat lange titels netjes afbreken). */
  woorden: string[];
  /** Hetzelfde in gewone taal, voor schermlezers. */
  voorlezen: string;
};

export type HintOptie = { id: string; naam: string };

export type Hint = {
  id: string;
  naam: string;
  beschrijving: string;
  /** Extra instellingen (aan/uit), bijv. "eerste letter tonen". */
  opties?: HintOptie[];
  toon: (k: HintKaart, opties: Record<string, boolean>) => HintWeergave;
};

const isLetter = (teken: string) => /\p{L}/u.test(teken);

/**
 * Galgje-stijl: elke letter wordt een streepje, woorden apart. Leestekens,
 * cijfers en apostroffen blijven staan. Met `eersteLetter` blijft de eerste
 * letter van elk woord zichtbaar.
 */
export function puntjes(tekst: string, eersteLetter: boolean): HintWeergave {
  const woorden = tekst.trim().split(/\s+/).filter(Boolean);
  const weergave = woorden.map((woord) => {
    let eersteGezien = false;
    return [...woord]
      .map((teken) => {
        if (!isLetter(teken)) return teken;
        if (eersteLetter && !eersteGezien) {
          eersteGezien = true;
          return teken.toLocaleUpperCase('nl');
        }
        eersteGezien = true;
        return '_';
      })
      .join(' ');
  });
  const lengtes = woorden.map((w) => {
    const letters = [...w].filter(isLetter).length;
    const begin = eersteLetter ? [...w].find(isLetter) : undefined;
    return `${letters} ${letters === 1 ? 'letter' : 'letters'}${begin ? ` (begint met ${begin.toLocaleUpperCase('nl')})` : ''}`;
  });
  return {
    woorden: weergave,
    voorlezen: `${woorden.length} ${woorden.length === 1 ? 'woord' : 'woorden'}: ${lengtes.join(', ')}`,
  };
}

/** De eerste letter (of het eerste cijfer) van een tekst, zonder "The"/"De" over te slaan. */
export function eersteTeken(tekst: string): string {
  const teken = [...tekst].find((t) => /[\p{L}\p{N}]/u.test(t)) ?? '?';
  return teken.toLocaleUpperCase('nl');
}

function letterHint(tekst: string, wat: string): HintWeergave {
  const t = eersteTeken(tekst);
  return { woorden: [t], voorlezen: `${wat} begint met ${t}` };
}

export const HINTS: Hint[] = [
  {
    id: 'puntjesTitel',
    naam: 'Puntjes titel',
    beschrijving: 'Een streepje per letter van de titel, woorden apart.',
    opties: [{ id: 'eersteLetter', naam: 'Eerste letter van elk woord tonen (makkelijker)' }],
    toon: (k, o) => puntjes(k.titel, !!o.eersteLetter),
  },
  {
    id: 'puntjesArtiest',
    naam: 'Puntjes artiest',
    beschrijving: 'Een streepje per letter van de artiest, woorden apart.',
    opties: [{ id: 'eersteLetter', naam: 'Eerste letter van elk woord tonen (makkelijker)' }],
    toon: (k, o) => puntjes(k.artiest, !!o.eersteLetter),
  },
  {
    id: 'eersteLetterArtiest',
    naam: 'Eerste letter artiest',
    beschrijving: 'De eerste letter van de artiest.',
    toon: (k) => letterHint(k.artiest, 'De artiest'),
  },
  {
    id: 'eersteLetterTitel',
    naam: 'Eerste letter titel',
    beschrijving: 'De eerste letter van de titel.',
    toon: (k) => letterHint(k.titel, 'De titel'),
  },
];

export function zoekHint(id: string): Hint | undefined {
  return HINTS.find((h) => h.id === id);
}
