// Lokale opslag in IndexedDB (alleen op dit apparaat).
import { openDB, type DBSchema } from 'idb';
import type { KaartSet } from './model';

interface MikesterDB extends DBSchema {
  sets: { key: string; value: KaartSet };
}

const db = openDB<MikesterDB>('mikester', 1, {
  upgrade(d) {
    d.createObjectStore('sets', { keyPath: 'id' });
  },
});

export async function alleSets(): Promise<KaartSet[]> {
  const sets = await (await db).getAll('sets');
  return sets.sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
}

export async function haalSet(id: string): Promise<KaartSet | undefined> {
  return (await db).get('sets', id);
}

export async function bewaarSet(set: KaartSet): Promise<void> {
  await (await db).put('sets', set);
}

export async function verwijderSet(id: string): Promise<void> {
  await (await db).delete('sets', id);
}

/**
 * Wist alles wat Mikester op dit toestel bewaart: de database en de eigen
 * localStorage-sleutels. Andere apps op hetzelfde adres (github.io) blijven ongemoeid.
 */
export async function wisAlleGegevens(): Promise<void> {
  (await db).close();
  await new Promise<void>((ok, fout) => {
    const verzoek = indexedDB.deleteDatabase('mikester');
    verzoek.onsuccess = () => ok();
    verzoek.onerror = () => fout(new Error('Wissen van de database is mislukt.'));
    verzoek.onblocked = () => fout(new Error('De database is nog in gebruik. Sluit andere Mikester-vensters en probeer opnieuw.'));
  });
  for (const sleutel of Object.keys(localStorage)) {
    if (sleutel.startsWith('mikester.')) localStorage.removeItem(sleutel);
  }
}
