// Bedienen met de afstandsbediening: de pijltjes verplaatsen de focus naar de knop
// die in die richting ligt, OK (Enter) drukt hem in. Is daar geen knop, dan doet
// de browser zijn eigen ding (Modern Web Guidance: spatial-navigation).
import { useEffect } from 'react';

export type Richting = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
export type Vlak = { left: number; right: number; top: number; bottom: number };

/** De index van de dichtstbijzijnde kandidaat in die richting, of -1. */
export function zoekInRichting(van: Vlak, kandidaten: Vlak[], richting: Richting): number {
  const liggend = richting === 'ArrowLeft' || richting === 'ArrowRight';
  let beste = -1;
  let score = Infinity;
  kandidaten.forEach((k, i) => {
    const gat =
      richting === 'ArrowUp' ? van.top - k.bottom
      : richting === 'ArrowDown' ? k.top - van.bottom
      : richting === 'ArrowLeft' ? van.left - k.right
      : k.left - van.right;
    if (gat < -1) return;
    const overlapt = liggend ? k.top < van.bottom && k.bottom > van.top : k.left < van.right && k.right > van.left;
    const scheef = Math.abs(liggend ? k.top + k.bottom - van.top - van.bottom : k.left + k.right - van.left - van.right) / 2;
    // Wat recht in het verlengde ligt, gaat voor.
    const s = overlapt ? gat + scheef / 1000 : 100_000 + gat + 2 * scheef;
    if (s < score) {
      score = s;
      beste = i;
    }
  });
  return beste;
}

export function usePijltjes() {
  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (!/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return;
      if (e.target instanceof Element && e.target.matches('input, textarea, select')) return;
      const knoppen = [...document.querySelectorAll<HTMLElement>('button:not(:disabled), summary, a[href]')].filter(
        (k) => k.getClientRects().length > 0,
      );
      const nu = knoppen.indexOf(document.activeElement as HTMLElement);
      const doel =
        nu < 0
          ? knoppen[0]
          : (() => {
              const anderen = knoppen.filter((_, i) => i !== nu);
              return anderen[zoekInRichting(knoppen[nu].getBoundingClientRect(), anderen.map((k) => k.getBoundingClientRect()), e.key as Richting)];
            })();
      if (!doel) return;
      e.preventDefault();
      doel.focus();
    };
    document.addEventListener('keydown', toets);
    return () => document.removeEventListener('keydown', toets);
  }, []);
}
