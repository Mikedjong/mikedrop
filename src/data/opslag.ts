// Lokale opslag in IndexedDB (alleen op dit apparaat).
import { openDB, type DBSchema } from 'idb';
import type { KaartSet } from './model';
import type { Actie } from '../spel/motor';
import type { Actie as TourneeActie } from '../tournee/motor';

export type BewaardSpel = { acties: unknown[]; gewijzigd: string };

interface MikesterDB extends DBSchema {
  sets: { key: string; value: KaartSet };
  /** Het lopende spel als lijst acties (sleutel "huidig"). */
  spel: { key: string; value: BewaardSpel };
}

const db = openDB<MikesterDB>('mikester', 2, {
  upgrade(d, oudeVersie) {
    if (oudeVersie < 1) d.createObjectStore('sets', { keyPath: 'id' });
    if (oudeVersie < 2) d.createObjectStore('spel');
  },
});

async function leesActies(sleutel: string): Promise<unknown[] | null> {
  return (await (await db).get('spel', sleutel))?.acties ?? null;
}

async function bewaarActies(sleutel: string, acties: unknown[] | null): Promise<void> {
  const d = await db;
  if (acties) await d.put('spel', { acties, gewijzigd: new Date().toISOString() }, sleutel);
  else await d.delete('spel', sleutel);
}

export const leesSpelActies = () => leesActies('huidig') as Promise<Actie[] | null>;
export const bewaarSpelActies = (acties: Actie[] | null) => bewaarActies('huidig', acties);

/** Het lopende Tournee-spel (sleutel "tournee"), los van het gewone spel. */
export const leesTourneeActies = () => leesActies('tournee') as Promise<TourneeActie[] | null>;
export const bewaarTourneeActies = (acties: TourneeActie[] | null) => bewaarActies('tournee', acties);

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
 * Wist alles wat Mike Drop op dit toestel bewaart: de database en de eigen
 * localStorage-sleutels. Andere apps op hetzelfde adres (github.io) blijven ongemoeid.
 */
export async function wisAlleGegevens(): Promise<void> {
  (await db).close();
  await new Promise<void>((ok, fout) => {
    const verzoek = indexedDB.deleteDatabase('mikester');
    verzoek.onsuccess = () => ok();
    verzoek.onerror = () => fout(new Error('Wissen van de database is mislukt.'));
    verzoek.onblocked = () => fout(new Error('De database is nog in gebruik. Sluit andere Mike Drop-vensters en probeer opnieuw.'));
  });
  for (const sleutel of Object.keys(localStorage)) {
    if (sleutel.startsWith('mikester.')) localStorage.removeItem(sleutel);
  }
}
