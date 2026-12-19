// De gekoppelde tv's van deze telefoon, en welke er nu meeloopt. Alle schermen
// die dit tonen lopen gelijk, ook als er in een ander scherm iets verandert.
import { useMemo, useSyncExternalStore } from 'react';
import { leesActieveTv, leesTvs, TV_ACTIEF, TV_GEWIJZIGD, TV_LIJST } from '../online/tv';

function abonneer(bij: () => void) {
  window.addEventListener(TV_GEWIJZIGD, bij);
  window.addEventListener('storage', bij);
  return () => {
    window.removeEventListener(TV_GEWIJZIGD, bij);
    window.removeEventListener('storage', bij);
  };
}

export function useTvs() {
  const lijst = useSyncExternalStore(abonneer, () => localStorage.getItem(TV_LIJST));
  const actiefRuw = useSyncExternalStore(abonneer, () => localStorage.getItem(TV_ACTIEF));
  return useMemo(() => {
    const tvs = leesTvs(lijst);
    return { tvs, actief: leesActieveTv(actiefRuw, Date.now(), tvs) };
  }, [lijst, actiefRuw]);
}
