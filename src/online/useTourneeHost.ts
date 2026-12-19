// Tournee online bij de host (Mike): de stand gaat (zonder spoilers) naar
// Firebase en de zetten van de gasten komen terug. Het speelscherm voert ze uit.
import { useMemo } from 'react';
import { HINTS } from '../spel/hints';
import type { Instellingen } from '../spel/spelOpslag';
import type { Toestand } from '../tournee/motor';
import type { MinigameId } from '../tournee/minigames';
import { koppelGasten } from './protocol';
import { leesTourVerzoeken, publiekeTour, tourOpen, type TourExtra, type TourStaat, type TourVerzoek } from './tourneeProtocol';
import { KAMER_TOURNEE, stopKamer, useKamer, useVerstuur, type KamerOpslag } from './useKamer';

/**
 * Wat er per minigame van de telefoons binnenkwam. Blijft bij de host: de anderen
 * zien alleen wie er geantwoord heeft.
 */
type Binnen = { sleutel: string; antwoorden: Record<string, number>; gebuzzd: string | null };
type Opslag = KamerOpslag & { binnen: Binnen };

const LEEG: { binnen: Binnen } = { binnen: { sleutel: '', antwoorden: {}, gebuzzd: null } };

/** Haalt de online tour weg (bij een nieuwe tour of stoppen). */
export const stopTourOnline = () => stopKamer(KAMER_TOURNEE);

export type TourLive = Pick<TourExtra, 'tekst' | 'nieuws' | 'volgende' | 'speelt' | 'bezig' | 'opening' | 'rolt' | 'tempo' | 'decennia' | 'keuzes' | 'fragment'>;

export type OpenTourVerzoek = TourVerzoek & { spelerId: string };

export function useTourneeHost(t: Toestand | null, instellingen: Instellingen, live: TourLive) {
  const kamer = useKamer<Opslag>(KAMER_TOURNEE, LEEG);
  const { host, code, gasten, wijzig } = kamer;

  const koppelingen = useMemo(() => (t ? koppelGasten(t, gasten) : {}), [t, gasten]);

  // Antwoorden horen bij één minigame (dezelfde ronde en dezelfde nummers).
  const sleutel =
    t?.fase.soort === 'minigame' && t.fase.kaarten.length
      ? `${t.ronde}-${t.aanBeurt}-${t.fase.kaarten.map((k) => k.sleutel).join()}`
      : '';
  const binnen = host && sleutel && host.binnen.sleutel === sleutel ? host.binnen : LEEG.binnen;

  const { tekst, nieuws, volgende, speelt, bezig, opening, rolt, tempo, decennia, keuzes, fragment } = live;
  // De lijsten als tekst vergelijken: het scherm maakt ze bij elke tekening opnieuw.
  const lijsten = JSON.stringify([nieuws, decennia, keuzes]);
  const publiek: TourStaat | null = useMemo(() => {
    if (!t || !host) return null;
    const [nieuwsNu, decenniaNu, keuzesNu] = JSON.parse(lijsten) as [string[], number[], MinigameId[]];
    const hintKeuze = HINTS.filter((h) => !instellingen.hintsUit.includes(h.id)).map(({ id, naam, beschrijving }) => ({
      id,
      naam,
      beschrijving,
    }));
    return publiekeTour(t, {
      koppelingen,
      afgehandeld: host.afgehandeld,
      hintOpties: instellingen.hintOpties,
      hintsUit: instellingen.hintsUit,
      hintKeuze,
      tekst,
      nieuws: nieuwsNu,
      volgende,
      speelt,
      bezig,
      opening,
      rolt,
      tempo,
      decennia: decenniaNu,
      keuzes: keuzesNu,
      fragment,
      geantwoord: Object.keys(binnen.antwoorden),
      gebuzzd: binnen.gebuzzd,
    });
  }, [t, host, instellingen, koppelingen, tekst, volgende, speelt, bezig, opening, rolt, tempo, lijsten, fragment, binnen]);

  const verstuurd = useVerstuur(code, publiek);
  const verzoeken = useMemo(() => leesTourVerzoeken(kamer.verzoeken), [kamer.verzoeken]);
  const open: OpenTourVerzoek[] = publiek && host ? tourOpen(publiek, verzoeken, koppelingen, host.afgehandeld) : [];

  const handelAf = (v: TourVerzoek) => wijzig((h) => ({ ...h, afgehandeld: { ...h.afgehandeld, [v.uid]: v.id } }));

  /** Een antwoord of buzz bewaren bij de huidige minigame. */
  const bewaarBinnen = (v: OpenTourVerzoek, f: (b: Binnen) => Binnen) =>
    wijzig((h) => ({
      ...h,
      afgehandeld: { ...h.afgehandeld, [v.uid]: v.id },
      binnen: f(h.binnen.sleutel === sleutel ? h.binnen : { ...LEEG.binnen, sleutel }),
    }));

  async function start() {
    if (!t) return;
    // Een eerste stand, zodat gasten meteen iets zien; de volledige volgt vanzelf.
    await kamer.start(
      publiekeTour(t, {
        koppelingen: {},
        afgehandeld: {},
        hintOpties: instellingen.hintOpties,
        hintsUit: instellingen.hintsUit,
        hintKeuze: [],
        ...live,
        geantwoord: [],
        gebuzzd: null,
      }),
    );
  }

  return {
    beschikbaar: kamer.beschikbaar,
    code,
    verbinding: kamer.verbinding,
    verstuurd,
    fout: kamer.fout,
    bezig: kamer.bezig,
    gasten,
    koppelingen,
    /** Gasten die niet bij een speler horen kunnen in een tour niet meedoen. */
    nieuw: [] as never[],
    publiek,
    open,
    telefoonAntwoorden: binnen.antwoorden,
    gebuzzd: binnen.gebuzzd,
    start,
    stop: kamer.stop,
    handelAf,
    bewaarAntwoord: (v: OpenTourVerzoek, antwoord: number) =>
      bewaarBinnen(v, (b) => ({ ...b, antwoorden: { ...b.antwoorden, [v.spelerId]: antwoord } })),
    bewaarBuzz: (v: OpenTourVerzoek) => bewaarBinnen(v, (b) => ({ ...b, gebuzzd: b.gebuzzd ?? v.spelerId })),
    wijsAf: (uid: string) => wijzig((h) => ({ ...h, afgewezen: [...h.afgewezen, uid] })),
  };
}
