// Spelen zonder kaarten: de stapel samenstellen uit gekozen sets en willekeurig trekken.
// Pure functies, zodat ze makkelijk te testen zijn.
import type { Kaart, KaartSet } from '../data/model';
import { nummerSleutel } from '../data/opschonen';
import type { KaartInfo } from './motor';

export type SpelKaart = { setId: string; setNaam: string; kaart: Kaart };

/** Unieke sleutel van een kaart binnen alle sets, bijv. "nlvolk:042". */
export const kaartSleutel = (k: SpelKaart) => `${k.setId}:${k.kaart.id}`;

export type Stapel = {
  kaarten: SpelKaart[];
  /** Overgeslagen omdat hetzelfde nummer al in een andere gekozen set zit. */
  dubbel: number;
  /** Overgeslagen omdat het jaartal onbekend is. */
  zonderJaar: number;
};

/**
 * Alle kaarten uit de gekozen sets. Komt een nummer in meerdere sets voor,
 * dan telt het maar één keer: zelfde track-ID óf zelfde (schone) artiest + titel.
 */
export function maakStapel(sets: KaartSet[], gekozenIds: Iterable<string>): Stapel {
  const gekozen = new Set(gekozenIds);
  const tracks = new Set<string>();
  const nummers = new Set<string>();
  const kaarten: SpelKaart[] = [];
  let dubbel = 0;
  let zonderJaar = 0;

  for (const set of sets) {
    if (!gekozen.has(set.id)) continue;
    for (const kaart of set.kaarten) {
      if (!(kaart.jaar > 0)) {
        zonderJaar++;
        continue;
      }
      const nummer = nummerSleutel(kaart.schoneArtiest, kaart.schoneTitel);
      if (tracks.has(kaart.trackId) || nummers.has(nummer)) {
        dubbel++;
        continue;
      }
      tracks.add(kaart.trackId);
      nummers.add(nummer);
      kaarten.push({ setId: set.id, setNaam: set.naam, kaart });
    }
  }
  return { kaarten, dubbel, zonderJaar };
}

/** Trekt een willekeurige kaart die in dit spel nog niet gespeeld is (null = stapel leeg). */
export function trekKaart(
  stapel: SpelKaart[],
  gespeeld: Iterable<string>,
  willekeurig: () => number = Math.random,
): SpelKaart | null {
  const al = new Set(gespeeld);
  const over = stapel.filter((k) => !al.has(kaartSleutel(k)));
  if (!over.length) return null;
  return over[Math.min(over.length - 1, Math.floor(willekeurig() * over.length))];
}

/** De gegevens van een kaart die de spelmotor bewaart. */
export function naarKaartInfo(k: SpelKaart): KaartInfo {
  return {
    sleutel: kaartSleutel(k),
    jaar: k.kaart.jaar,
    titel: k.kaart.schoneTitel,
    artiest: k.kaart.schoneArtiest || k.kaart.artiest,
  };
}

/** Trekt `aantal` verschillende kaarten (bijv. de startkaarten). Null als er te weinig zijn. */
export function trekKaarten(
  stapel: SpelKaart[],
  gespeeld: Iterable<string>,
  aantal: number,
  willekeurig: () => number = Math.random,
): SpelKaart[] | null {
  const al = [...gespeeld];
  const getrokken: SpelKaart[] = [];
  for (let i = 0; i < aantal; i++) {
    const k = trekKaart(stapel, al, willekeurig);
    if (!k) return null;
    getrokken.push(k);
    al.push(kaartSleutel(k));
  }
  return getrokken;
}

/** Willekeurig startpunt in milliseconden (standaard tussen 30 en 60 seconden). */
export function willekeurigStart(van = 30, tot = 60, willekeurig: () => number = Math.random): number {
  return Math.round((van + willekeurig() * (tot - van)) * 1000);
}
