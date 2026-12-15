// Eenvoudige navigatie via het #-deel van de URL. Werkt op GitHub Pages
// en met de terugknop van Android.
import { useEffect, useState } from 'react';

export type Route =
  | { naam: 'start' }
  | { naam: 'sets' }
  | { naam: 'set'; id: string }
  | { naam: 'privacy' };

export function leesRoute(hash = location.hash): Route {
  const delen = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (delen[0] === 'sets') return { naam: 'sets' };
  if (delen[0] === 'privacy') return { naam: 'privacy' };
  if (delen[0] === 'set' && delen[1]) return { naam: 'set', id: decodeURIComponent(delen[1]) };
  return { naam: 'start' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => leesRoute());
  useEffect(() => {
    const bij = () => {
      setRoute(leesRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', bij);
    return () => window.removeEventListener('hashchange', bij);
  }, []);
  return route;
}

export function ga(pad: string, vervang = false) {
  const hash = pad === '/' ? '' : `#${pad}`;
  if (vervang) {
    history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash || '#/';
  }
}
