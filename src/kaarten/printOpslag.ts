// De printcorrectie (verschuiving van de achterkant) hoort bij jouw printer:
// eenmaal bepaald met de testpagina, geldt hij voor alle sets.
import type { Printcorrectie } from './pdfOpmaak';

const SLEUTEL = 'mikester.print';
export const MAX_CORRECTIE = 10;

export function leesPrintcorrectie(): Printcorrectie {
  try {
    const v = JSON.parse(localStorage.getItem(SLEUTEL) ?? '{}') as Partial<Printcorrectie>;
    const geldig = (n: unknown) => (typeof n === 'number' && Math.abs(n) <= MAX_CORRECTIE ? n : 0);
    return { dx: geldig(v.dx), dy: geldig(v.dy) };
  } catch {
    return { dx: 0, dy: 0 };
  }
}

export function bewaarPrintcorrectie(c: Printcorrectie): void {
  localStorage.setItem(SLEUTEL, JSON.stringify(c));
}

/** "1,5", "-2" of "+0.5" → getal in mm. Null als het geen geldige waarde is. */
export function leesMm(tekst: string): number | null {
  const t = tekst.trim().replace(',', '.').replace(/^\+/, '');
  if (t === '' || t === '-') return 0;
  if (!/^-?\d{1,2}(\.\d)?$/.test(t)) return null;
  const n = Number(t);
  return Math.abs(n) <= MAX_CORRECTIE ? n + 0 : null;
}
