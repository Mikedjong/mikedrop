// Eenvoudige navigatie via het #-deel van de URL. Werkt op GitHub Pages
// en met de terugknop van Android.
import { useEffect, useState } from 'react';
import { metOvergang } from './onderdelen/Effecten';

/** Richting van de volgende schermwissel: ga() gaat vooruit, de terugknop terug. */
let volgendeRichting: 'forward' | 'backward' | null = null;

export type Route =
  | { naam: 'start' }
  | { naam: 'sets' }
  | { naam: 'set'; id: string }
  | { naam: 'pdf'; id: string }
  | { naam: 'privacy' }
  | { naam: 'spelen'; stap: number }
  | { naam: 'spel' }
  | { naam: 'instellingen' }
  | { naam: 'scan' }
  | { naam: 'installeren' }
  | { naam: 'mee'; code?: string }
  | { naam: 'tafel'; code?: string }
  | { naam: 'koppel'; code?: string }
  | { naam: 'tournee' }
  | { naam: 'tourneeInstellen'; stap: number };

const VASTE_ROUTES = ['sets', 'privacy', 'spel', 'instellingen', 'scan', 'installeren'] as const;

export function leesRoute(hash = location.hash): Route {
  const delen = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const vast = VASTE_ROUTES.find((r) => r === delen[0]);
  if (vast) return { naam: vast };
  if (delen[0] === 'spelen') {
    const stap = Number(delen[1]);
    return { naam: 'spelen', stap: Number.isInteger(stap) && stap >= 0 && stap <= 4 ? stap : 0 };
  }
  if (delen[0] === 'tournee') {
    if (delen[1] !== 'instellen') return { naam: 'tournee' };
    const stap = Number(delen[2]);
    return { naam: 'tourneeInstellen', stap: Number.isInteger(stap) && stap >= 1 && stap <= 4 ? stap : 1 };
  }
  if (delen[0] === 'set' && delen[1]) return { naam: 'set', id: decodeURIComponent(delen[1]) };
  if (delen[0] === 'pdf' && delen[1]) return { naam: 'pdf', id: decodeURIComponent(delen[1]) };
  if (delen[0] === 'mee') return { naam: 'mee', code: delen[1] ? decodeURIComponent(delen[1]) : undefined };
  if (delen[0] === 'tafel') return { naam: 'tafel', code: delen[1] ? decodeURIComponent(delen[1]) : undefined };
  if (delen[0] === 'koppel') return { naam: 'koppel', code: delen[1] ? decodeURIComponent(delen[1]) : undefined };
  return { naam: 'start' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => leesRoute());
  useEffect(() => {
    const bij = () => {
      const richting = volgendeRichting ?? 'backward';
      volgendeRichting = null;
      metOvergang(() => {
        setRoute(leesRoute());
        window.scrollTo(0, 0);
      }, richting);
    };
    window.addEventListener('hashchange', bij);
    return () => window.removeEventListener('hashchange', bij);
  }, []);
  return route;
}

export function ga(pad: string, vervang = false, richting?: 'forward' | 'backward') {
  const hash = pad === '/' ? '' : `#${pad}`;
  volgendeRichting = richting ?? (pad === '/' ? 'backward' : 'forward');
  if (vervang) {
    history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash || '#/';
  }
}
