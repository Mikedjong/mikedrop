// Het Spotify-apparaat waarop gespeeld wordt: standaard de telefoon,
// of een eerder gekozen apparaat (speaker, computer …).
import { useCallback, useEffect, useState } from 'react';
import { isIngelogd } from './auth';
import { apparaten as haalApparaten, bewaarApparaatKeuze, standaardApparaat, type Apparaat } from './speler';

export function useApparaat() {
  const [lijst, setLijst] = useState<Apparaat[] | null>(null);
  const [apparaatId, setApparaatId] = useState('');
  const [fout, setFout] = useState<string | null>(null);

  const zoek = useCallback(async () => {
    if (!isIngelogd()) return;
    setFout(null);
    try {
      const gevonden = await haalApparaten();
      setLijst(gevonden);
      setApparaatId((huidig) =>
        gevonden.some((a) => a.id === huidig) ? huidig : (standaardApparaat(gevonden)?.id ?? ''),
      );
      return gevonden;
    } catch (e) {
      setFout((e as Error).message);
    }
  }, []);

  useEffect(() => {
    zoek();
    // Terug in de app (bijv. na het openen van Spotify)? Dan opnieuw zoeken.
    const opnieuw = () => document.visibilityState === 'visible' && zoek();
    document.addEventListener('visibilitychange', opnieuw);
    return () => document.removeEventListener('visibilitychange', opnieuw);
  }, [zoek]);

  const kies = useCallback((id: string) => {
    setApparaatId(id);
    bewaarApparaatKeuze(id);
  }, []);

  const apparaat = lijst?.find((a) => a.id === apparaatId) ?? null;
  return { lijst, apparaat, apparaatId, kies, zoek, fout };
}
